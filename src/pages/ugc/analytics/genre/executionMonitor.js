import { isHumanReviewable } from './reviewSession.js';

const CLASSIFIED = new Set(['classified', 'human_verified']);
const FAILED = new Set(['failed', 'provider_failed', 'provider_unavailable', 'submission_unknown']);
const UNCLASSIFIED = new Set(['insufficient_evidence', 'human_unclassified', 'not_classified']);
const UNAVAILABLE_STAGES = [
  'Evidence preparation',
  'Request preparation',
  'Model response',
  'Result validation',
  'Persistence',
];

const OUTCOME_LABEL = {
  classified: 'Classified',
  human_verified: 'Classified',
  review_required: 'Needs review',
  insufficient_evidence: 'Insufficient evidence',
  human_unclassified: 'Insufficient evidence',
  failed: 'Failed',
  provider_failed: 'Failed',
  provider_unavailable: 'Failed',
  submission_unknown: 'Submission unknown',
  skipped: 'Skipped',
  budget_blocked: 'Waiting for spend cap',
  not_classified: 'Not classified',
};

export function isTerminalAttempt(item) {
  const state = item?.state;
  if (!state) return false;
  return state !== 'queued' && state !== 'processing' && state !== 'budget_blocked';
}

export function matchesBucket(item, bucket) {
  if (!bucket) return true;
  const state = item?.state || '';
  if (bucket === 'processing') return state === 'processing';
  if (bucket === 'queued') return state === 'queued';
  if (bucket === 'waiting') return state === 'budget_blocked';
  if (bucket === 'failed') return FAILED.has(state);
  if (bucket === 'classified') return CLASSIFIED.has(state);
  if (bucket === 'review') return state === 'review_required' || isHumanReviewable(item);
  if (bucket === 'unclassified') return UNCLASSIFIED.has(state);
  return false;
}

export function summarizeLoadedAttempts(items) {
  const list = items || [];
  const tally = (bucket) => list.filter((item) => matchesBucket(item, bucket)).length;
  return {
    loaded: list.length,
    classified: tally('classified'),
    processing: tally('processing'),
    queued: tally('queued'),
    waiting: tally('waiting'),
    needsReview: tally('review'),
    failed: tally('failed'),
    unclassified: tally('unclassified'),
    terminal: list.filter(isTerminalAttempt).length,
  };
}

export function progressOf(summary) {
  if (!summary || !summary.loaded) {
    return { known: false, percent: null, label: 'No loaded attempts. An account-wide total is not in this response.' };
  }
  const percent = Math.round((summary.terminal / summary.loaded) * 1000) / 10;
  return {
    known: true,
    percent,
    label: `${summary.terminal} / ${summary.loaded} loaded attempts have a terminal outcome`,
  };
}

function node(key, name, currentKey, outcomeName) {
  if (key !== currentKey) return { key, name, status: 'not_recorded' };
  return { key, name: key === 'outcome' ? outcomeName : name, status: 'current' };
}

export function executionGraph(item) {
  const state = item?.state || 'not_classified';
  const currentKey = state === 'queued' ? 'queued'
    : state === 'processing' ? 'processing'
      : state === 'budget_blocked' ? 'restriction'
        : 'outcome';
  const outcomeName = OUTCOME_LABEL[state] || 'Outcome';
  return {
    currentKey,
    nodes: [
      node('queued', 'Queued', currentKey, outcomeName),
      node('processing', 'Classifying', currentKey, outcomeName),
      node('outcome', 'Outcome', currentKey, outcomeName),
    ],
    unavailable: UNAVAILABLE_STAGES,
    createdAt: item?.createdAt || null,
    updatedAt: item?.updatedAt || null,
    history: Array.isArray(item?.attemptHistory) ? item.attemptHistory.filter((entry) => entry && entry.status) : [],
  };
}

export const OUTCOME_BRANCHES = [
  { key: 'classified', label: 'Classified', states: ['classified', 'human_verified'] },
  { key: 'review', label: 'Needs review', states: ['review_required'] },
  { key: 'unclassified', label: 'Unclassified', states: ['insufficient_evidence', 'human_unclassified', 'not_classified'] },
  { key: 'failed', label: 'Failed', states: ['failed', 'provider_failed', 'provider_unavailable', 'submission_unknown'] },
  { key: 'waiting', label: 'Waiting for cap', states: ['budget_blocked'] },
];

const ERROR_CATEGORY = {
  provider_timeout: 'Provider timeout',
  rate_limited: 'Rate limiting',
  budget_blocked: 'Financial restriction',
  invalid_model_response: 'Response validation failure',
  evidence_missing: 'Missing evidence',
  candidate_not_persisted: 'Persistence failure',
  ambiguous_submission: 'Submission unknown',
};

export function executionId(item) {
  return item?.attemptId || item?.contentId || item?.classificationId || '';
}

export function branchKey(item) {
  const state = item?.state || '';
  const match = OUTCOME_BRANCHES.find((branch) => branch.states.includes(state));
  return match ? match.key : '';
}

export function failureReport(item) {
  const state = item?.state || '';
  const code = item?.error?.code || item?.queue?.lastCode || item?.failureReason || null;
  return {
    failed: FAILED.has(state),
    insufficientEvidence: state === 'insufficient_evidence' || state === 'human_unclassified',
    queued: state === 'queued',
    category: code ? (ERROR_CATEGORY[code] || 'Recorded error') : null,
    code,
    message: item?.error?.message || null,
    retryable: item?.error?.retryable === true,
    attemptCount: Number(item?.attemptCount || 0) || null,
    queueTries: Number(item?.queue?.attempts || 0) || null,
    nextRetryAt: item?.queue?.nextAt || null,
    updatedAt: item?.updatedAt || null,
    attemptId: item?.attemptId || null,
    contentId: item?.contentId || null,
  };
}

/*
 * Reads the backend gate status for queued posts. Returns null when the pipeline is running or the status was
 * not sent, so the page shows a notice only when something is actually stopping the queue.
 */
export function pipelineNotice(pipeline) {
  if (!pipeline || pipeline.running === true || !pipeline.blocking) return null;
  const gates = Array.isArray(pipeline.gates) ? pipeline.gates : [];
  return {
    title: 'Queued posts are not being classified',
    message: pipeline.blocking.message || 'A processing gate is closed.',
    code: pipeline.blocking.code || null,
    blockedId: pipeline.blocking.id || null,
    gates: gates.map((gate) => ({
      id: gate.id,
      label: gate.label,
      open: gate.state === 'open',
      message: gate.state === 'open' ? null : gate.message || null,
    })),
  };
}

export function recordedEvents(item) {
  const events = [];
  if (item?.createdAt) events.push({ at: item.createdAt, label: 'Attempt record created', status: null });
  (Array.isArray(item?.attemptHistory) ? item.attemptHistory : []).forEach((entry) => {
    if (entry?.status) events.push({ at: entry.at || null, label: 'Prior attempt snapshot', status: entry.status });
  });
  if (item?.updatedAt) events.push({ at: item.updatedAt, label: 'Latest status write', status: item?.state || null });
  return events;
}

export function filterExecutions(items, { query = '', bucket = '', creator = '' } = {}) {
  const needle = String(query || '').trim().toLowerCase();
  return (items || []).filter((item) => {
    if (bucket && !matchesBucket(item, bucket)) return false;
    if (creator) {
      const names = [
        ...(item?.creators || []).map((row) => `${row?.displayName || ''} ${row?.username || ''}`),
        ...(item?.influencers || []),
      ].join(' ').toLowerCase();
      if (!names.includes(creator.toLowerCase())) return false;
    }
    if (!needle) return true;
    const haystack = [
      item?.contentTitle,
      item?.caption,
      item?.platform,
      item?.state,
      ...(item?.influencers || []),
    ].join(' ').toLowerCase();
    return haystack.includes(needle);
  });
}
