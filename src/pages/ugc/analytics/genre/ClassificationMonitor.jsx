import { useMemo, useState } from 'react';
import { contentIdentity, stateLabel } from './constants';
import {
  OUTCOME_BRANCHES,
  branchKey,
  executionGraph,
  executionId,
  failureReport,
  filterExecutions,
  progressOf,
  summarizeLoadedAttempts,
} from './executionMonitor';
import { creatorLine, previewFrames } from './originalContent';

const PAGE_SIZE = 8;

const PHASE_LABEL = {
  loading: 'Refreshing status',
  live: 'Actively processing',
  idle: 'Execution idle',
  reconnecting: 'Reconnecting',
  unavailable: 'Status unavailable',
};

const TABS = [
  ['', 'All'],
  ['queued', 'Queued'],
  ['processing', 'Processing'],
  ['failed', 'Failed'],
];

const METRICS = [
  ['classified', 'Classified', 'success'],
  ['processing', 'Processing', 'active'],
  ['queued', 'Queued', 'neutral'],
  ['waiting', 'Queued again', 'warning'],
  ['review', 'Needs review', 'warning'],
  ['failed', 'Failed', 'failure'],
  ['unclassified', 'Unclassified', 'neutral'],
];

const RESULT_BRANCHES = OUTCOME_BRANCHES.filter((branch) => branch.key !== 'waiting');

/*
 * Fixed graph geometry. Nodes are HTML buttons placed at these coordinates and
 * the SVG connectors are drawn from the same numbers, so endpoints always meet
 * the node edges. The wide layout reads left to right. Below the container
 * breakpoint the graph switches to a vertical timeline that uses its own
 * coordinates instead of shrinking the wide one.
 */
const NODE_H = 54;
const ARROW_GAP = 5;

function wideLayout() {
  const w = 156;
  const gap = 40;
  const pitch = 68;
  const height = NODE_H + pitch * 3;
  const mid = height / 2;
  const col = [0, w + gap, (w + gap) * 2];
  const nodes = {
    queued: { x: col[0], y: mid - NODE_H / 2, w },
    classification: { x: col[1], y: mid - NODE_H / 2, w },
    waiting: { x: w + gap / 2 - w / 2, y: 0, w },
  };
  RESULT_BRANCHES.forEach((branch, index) => {
    nodes[branch.key] = { x: col[2], y: index * pitch, w };
  });
  return {
    width: col[2] + w,
    height,
    nodes,
    links: {
      main: `M${w} ${mid} H${col[1] - ARROW_GAP}`,
      waiting: `M${w + gap / 2} ${mid} V${NODE_H + ARROW_GAP}`,
      outcome: (key) => `M${col[1] + w} ${mid} H${col[1] + w + gap / 2} V${nodes[key].y + NODE_H / 2} H${col[2] - ARROW_GAP}`,
    },
  };
}

function stackedLayout() {
  const pitch = 70;
  const spine = 14;
  const x = 36;
  const w = 240;
  const outX = 68;
  const outW = 208;
  const nodes = {
    queued: { x, y: 0, w },
    waiting: { x, y: pitch, w },
    classification: { x, y: pitch * 2, w },
  };
  RESULT_BRANCHES.forEach((branch, index) => {
    nodes[branch.key] = { x: outX, y: pitch * (3 + index), w: outW };
  });
  const mid = (key) => nodes[key].y + NODE_H / 2;
  return {
    width: x + w,
    height: pitch * (3 + RESULT_BRANCHES.length) - 16,
    nodes,
    links: {
      main: `M${x} ${mid('queued')} H${spine} V${mid('classification')} H${x - ARROW_GAP}`,
      waiting: `M${spine} ${mid('waiting')} H${x - ARROW_GAP}`,
      outcome: (key) => `M${x + 14} ${nodes.classification.y + NODE_H} V${mid(key)} H${outX - ARROW_GAP}`,
    },
  };
}

const WIDE = wideLayout();
const STACKED = stackedLayout();

function executionLabel(state) {
  if (state === 'provider_failed' || state === 'provider_unavailable' || state === 'failed') return 'Failed';
  return stateLabel(state);
}

function stamp(value) {
  if (!value) return 'Not stored';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Not stored';
  return `${date.toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })} IST`;
}

function clock(value) {
  if (!value) return 'Not stored';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Not stored';
  return date.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit', timeZone: 'Asia/Kolkata' });
}

function statusTone(state) {
  if (state === 'processing') return 'active';
  if (state === 'classified' || state === 'human_verified') return 'success';
  if (state === 'review_required' || state === 'budget_blocked') return 'warning';
  if (state === 'failed' || state === 'provider_failed' || state === 'provider_unavailable' || state === 'submission_unknown') return 'failure';
  return 'neutral';
}

function MonitorThumb({ item }) {
  const frame = previewFrames(item)[0] || '';
  if (!frame) return <span className="ugc-ops-thumb" aria-hidden="true" />;
  return <span className="ugc-ops-thumb has-preview" style={{ backgroundImage: `url("${frame.replace(/"/g, '')}")` }} aria-hidden="true" />;
}

/* The tone describes only what is stored for this attempt. Anything else is "not-recorded" or "possible". */
function mainTone(key, state) {
  if (key === 'queued') return state === 'queued' ? 'queued' : 'not-recorded';
  if (key === 'classification') return state === 'processing' ? 'active' : 'not-recorded';
  return 'not-recorded';
}

function outcomeTone(branch, state) {
  if (branchKey({ state }) !== branch.key || branch.key === 'waiting') return 'possible';
  if (branch.key === 'classified') return 'done';
  if (branch.key === 'review') return 'review';
  if (branch.key === 'failed') return 'failed';
  return 'recorded';
}

const TONE_DETAIL = {
  active: 'Processing',
  queued: 'Waiting in queue',
  blocked: 'Restriction',
  done: 'Stored outcome',
  review: 'Stored outcome',
  failed: 'Stored failure',
  recorded: 'Stored outcome',
  possible: 'Possible',
  'not-recorded': 'Not recorded',
};

function NodeMark({ tone }) {
  if (tone === 'active') return <span className="ugc-ops-spin" aria-hidden="true" />;
  if (tone === 'done') {
    return (
      <svg className="ugc-ops-mark" viewBox="0 0 16 16" aria-hidden="true">
        <path d="M3.5 8.2 6.4 11l6.1-6.2" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  if (tone === 'failed') {
    return (
      <svg className="ugc-ops-mark" viewBox="0 0 16 16" aria-hidden="true">
        <path d="M4.5 4.5 11.5 11.5M11.5 4.5 4.5 11.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    );
  }
  if (tone === 'blocked' || tone === 'review') {
    return (
      <svg className="ugc-ops-mark" viewBox="0 0 16 16" aria-hidden="true">
        <path d="M8 3.2v5.4M8 11.6v.1" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
      </svg>
    );
  }
  return <span className={`ugc-ops-dot is-${tone}`} aria-hidden="true" />;
}

function WorkflowNode({ slot, tone, picked, label, onSelect }) {
  const wide = WIDE.nodes[slot];
  const stacked = STACKED.nodes[slot];
  return (
    <li
      className="ugc-ops-slot"
      data-slot={slot}
      style={{
        '--x': `${wide.x}px`,
        '--y': `${wide.y}px`,
        '--w': `${wide.w}px`,
        '--sx': `${stacked.x}px`,
        '--sy': `${stacked.y}px`,
        '--sw': `${stacked.w}px`,
      }}
    >
      <button
        type="button"
        className={`ugc-ops-node is-${tone}${picked ? ' is-picked' : ''}`}
        aria-pressed={picked}
        onClick={onSelect}
      >
        <NodeMark tone={tone} />
        <strong>{label}</strong>
        <em>{TONE_DETAIL[tone]}</em>
      </button>
    </li>
  );
}

const LINK_TONE = {
  active: 'active',
  done: 'done',
  review: 'review',
  failed: 'failed',
  recorded: 'recorded',
};

function GraphLinks({ layout, className, state, outcomeTones }) {
  const mainTone = state === 'processing' ? 'active' : 'neutral';
  const waitingTone = state === 'budget_blocked' ? 'blocked' : 'neutral';
  const confirmed = RESULT_BRANCHES.find((branch) => outcomeTones[branch.key] !== 'possible');
  const confirmedTone = confirmed ? (LINK_TONE[outcomeTones[confirmed.key]] || 'neutral') : 'neutral';
  const outcomeLinks = RESULT_BRANCHES.filter((branch) => !confirmed || branch.key !== confirmed.key);
  return (
    <svg className={`ugc-ops-links ${className}`} width={layout.width} height={layout.height} viewBox={`0 0 ${layout.width} ${layout.height}`} aria-hidden="true" focusable="false">
      <defs>
        {['neutral', 'active', 'done', 'review', 'failed', 'recorded', 'blocked'].map((name) => (
          <marker key={name} id={`ugc-ops-head-${className}-${name}`} viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="9" markerHeight="9" markerUnits="userSpaceOnUse" orient="auto">
            <path d="M1.5 1.5 8.5 5 1.5 8.5" className={`ugc-ops-arrow is-${name}`} />
          </marker>
        ))}
      </defs>
      <path className={`ugc-ops-link is-${mainTone}`} d={layout.links.main} markerEnd={`url(#ugc-ops-head-${className}-${mainTone})`} />
      <path className={`ugc-ops-link is-${waitingTone}`} d={layout.links.waiting} markerEnd={`url(#ugc-ops-head-${className}-${waitingTone})`} />
      {outcomeLinks.map((branch) => (
        <path key={branch.key} className="ugc-ops-link is-neutral" d={layout.links.outcome(branch.key)} markerEnd={`url(#ugc-ops-head-${className}-neutral)`} />
      ))}
      {confirmed ? (
        <path className={`ugc-ops-link is-${confirmedTone}`} d={layout.links.outcome(confirmed.key)} markerEnd={`url(#ugc-ops-head-${className}-${confirmedTone})`} />
      ) : null}
    </svg>
  );
}

function nodeNote(key, state) {
  if (key === 'queued') return state === 'queued' ? 'This attempt is stored as queued.' : 'Queue admission time was not recorded for this attempt.';
  if (key === 'classification') return state === 'processing' ? 'This attempt is stored as processing.' : 'Model execution timing was not recorded for this attempt.';
  if (key === 'waiting') return state === 'budget_blocked' ? 'This attempt was held by an earlier restriction and is queued to run automatically.' : 'A possible branch for attempts held by an earlier restriction. It is not recorded for this attempt.';
  const branch = RESULT_BRANCHES.find((entry) => entry.key === key);
  if (!branch) return '';
  return branchKey({ state }) === key ? `Stored outcome: ${branch.label}.` : 'A possible outcome. This attempt has not recorded it.';
}

function contextLine(state) {
  if (state === 'queued') return { title: 'Current state: Waiting in queue', note: 'No active model execution.' };
  if (state === 'processing') return { title: 'Current state: Classifying', note: 'The stored status shows a model execution in progress.' };
  if (state === 'budget_blocked') return { title: 'Current state: Queued', note: 'Not classified yet. The attempt runs automatically and is not an outcome.' };
  return { title: `Recorded outcome: ${executionLabel(state)}`, note: '' };
}

export default function ClassificationMonitor({ items = [], monitor, sample, onRefresh }) {
  const summary = useMemo(() => summarizeLoadedAttempts(items), [items]);
  const progress = progressOf(summary);
  const [bucket, setBucket] = useState('');
  const [query, setQuery] = useState('');
  const [creator, setCreator] = useState('');
  const [page, setPage] = useState(0);
  const [pickedId, setPickedId] = useState('');
  const [tab, setTab] = useState('workflow');
  const [stageKey, setStageKey] = useState('');
  const phase = monitor?.phase || 'loading';
  const stale = (phase === 'reconnecting' || phase === 'unavailable') && Boolean(monitor?.updatedAt);
  const creators = useMemo(() => {
    const names = new Set();
    items.forEach((item) => {
      (item?.creators || []).forEach((row) => {
        if (row?.displayName) names.add(row.displayName);
      });
      (item?.influencers || []).forEach((name) => {
        if (name) names.add(name);
      });
    });
    return [...names].sort();
  }, [items]);
  const filtered = useMemo(
    () => filterExecutions(items, { query, bucket, creator }),
    [items, query, bucket, creator],
  );
  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, pageCount - 1);
  const rows = filtered.slice(safePage * PAGE_SIZE, safePage * PAGE_SIZE + PAGE_SIZE);
  const processing = useMemo(() => items.filter((item) => item?.state === 'processing'), [items]);
  const visibleSelected = filtered.some((item) => executionId(item) === pickedId)
    ? filtered.find((item) => executionId(item) === pickedId)
    : (filtered[0] || null);
  const selected = visibleSelected
    || items.find((item) => executionId(item) === pickedId)
    || null;
  const graph = selected ? executionGraph(selected) : null;
  const report = selected ? failureReport(selected) : null;
  const priorFailure = (selected?.attemptHistory || []).some((entry) => entry?.status && /fail|unknown|unavailable/i.test(entry.status));
  const state = selected?.state || '';
  const outcomeTones = Object.fromEntries(RESULT_BRANCHES.map((branch) => [branch.key, outcomeTone(branch, state)]));
  const context = selected ? contextLine(state) : null;

  function chooseBucket(next) {
    setBucket(next);
    setPage(0);
  }

  function selectExecution(id, nextTab) {
    setPickedId(id);
    if (nextTab) setTab(nextTab);
    setStageKey('');
  }

  return (
    <section className="ugc-ops" aria-label="Processing control center">
      <header className="ugc-ops-head">
        <div>
          <p className="ugc-ops-kicker">Classification operations</p>
          <h2>Processing control center</h2>
          <p>Monitor classification progress, individual execution stages and processing outcomes.</p>
        </div>
        <div className="ugc-ops-status">
          <p className={`ugc-ops-phase is-${phase}`} role="status">
            <span className="ugc-ops-pulse" aria-hidden="true" />
            <span>{PHASE_LABEL[phase] || PHASE_LABEL.idle}</span>
            {monitor?.refreshing && phase !== 'loading' ? <span>Refreshing status</span> : null}
            {monitor?.updatedAt ? <span>Last updated {stamp(monitor.updatedAt)}</span> : null}
            {stale ? <span>Showing the last confirmed status.</span> : null}
          </p>
          <button type="button" className="ugc-ops-refresh" onClick={onRefresh} disabled={!onRefresh || monitor?.refreshing || phase === 'loading'}>
            Refresh status
          </button>
        </div>
      </header>
      {monitor?.message ? <p className="ugc-ops-note">{monitor.message}</p> : null}
      {phase === 'idle' && summary.queued > 0 ? (
        <p className="ugc-ops-note">Queued attempts are waiting. They are not processing.</p>
      ) : null}
      {processing.length > 1 ? (
        <p className="ugc-ops-note">{processing.length} posts are processing.</p>
      ) : null}

      {phase === 'loading' ? (
        <div className="ugc-ops-skeleton" aria-hidden="true"><span /><span /><span /><span /></div>
      ) : (
        <div className="ugc-ops-summary">
          <div className="ugc-ops-progress" role="img" aria-label={progress.label}>
            <p className="ugc-ops-progress-label">Terminal outcomes</p>
            <p className="ugc-ops-progress-main">
              <strong>{summary.terminal}</strong>
              <span>of {summary.loaded} loaded attempts</span>
              <b>{progress.known ? `${progress.percent}%` : '—'}</b>
            </p>
            <div className="ugc-ops-bar" aria-hidden="true">
              <i style={{ width: progress.known ? `${Math.min(progress.percent, 100)}%` : '0%' }} />
            </div>
            <p className="ugc-ops-progress-note">Share of the loaded classification attempts that have a terminal outcome.</p>
          </div>
          <div className="ugc-ops-metrics" role="group" aria-label="Loaded attempt counts">
            {METRICS.map(([id, label, tone]) => (
              <button
                key={id}
                type="button"
                className={bucket === id ? 'is-selected' : ''}
                aria-pressed={bucket === id}
                aria-label={`Filter by ${label}`}
                onClick={() => chooseBucket(bucket === id ? '' : id)}
              >
                <strong>{summary[id === 'review' ? 'needsReview' : id === 'waiting' ? 'waiting' : id]}</strong>
                <span><i className={`is-${tone}`} aria-hidden="true" />{label}</span>
              </button>
            ))}
          </div>
        </div>
      )}
      {sample && Number.isFinite(sample.content) ? (
        <p className="ugc-ops-note">
          Collected sample: {sample.classified ?? 0} classified of {sample.content}. This sample is not added to the loaded-attempt percentage.
        </p>
      ) : null}

      <div className="ugc-ops-workspace">
        <section className="ugc-ops-explorer" aria-label="Execution explorer">
          <div className="ugc-ops-explorer-inner">
            <div className="ugc-ops-explorer-head">
              <div className="ugc-ops-explorer-title">
                <h3>Execution explorer</h3>
                <span>{filtered.length} loaded</span>
              </div>
              <label>
                <span className="ugc-sr">Search loaded executions</span>
                <input aria-label="Search loaded executions" placeholder="Search loaded posts" value={query} onChange={(event) => { setQuery(event.target.value); setPage(0); }} />
              </label>
              <div className="ugc-ops-tabs" role="tablist" aria-label="Execution status">
                {TABS.map(([id, label]) => (
                  <button key={label} type="button" role="tab" aria-selected={bucket === id} className={bucket === id ? 'is-selected' : ''} onClick={() => chooseBucket(id)}>
                    {label}
                  </button>
                ))}
              </div>
              <details className="ugc-ops-filter">
                <summary>Filters</summary>
                <div className="ugc-ops-filter-body">
                  <label>
                    Creator
                    <select aria-label="Creator filter" value={creator} onChange={(event) => { setCreator(event.target.value); setPage(0); }}>
                      <option value="">All creators</option>
                      {creators.map((name) => <option key={name} value={name}>{name}</option>)}
                    </select>
                  </label>
                  {bucket ? <button type="button" onClick={() => chooseBucket('')}>Clear filter</button> : <p>Filters apply to the loaded attempts only.</p>}
                </div>
              </details>
            </div>
            {rows.length === 0 ? <p className="ugc-ops-empty">No loaded attempts match this filter.</p> : (
              <ul className="ugc-ops-list">
                {rows.map((item) => {
                  const id = executionId(item);
                  const active = selected && executionId(selected) === id;
                  return (
                    <li key={id || contentIdentity(item)}>
                      <button type="button" className={active ? 'is-selected' : ''} aria-current={active ? 'true' : undefined} aria-label={`Select loaded execution ${id}`} onClick={() => selectExecution(id)}>
                        <MonitorThumb item={item} />
                        <span className="ugc-ops-row-copy">
                          <strong>{contentIdentity(item)}</strong>
                          <span className="ugc-ops-row-meta">
                            <em>{[creatorLine(item), item.platform].filter(Boolean).join(' · ') || 'Creator not stored'}</em>
                            <span className={`ugc-ops-row-status is-${statusTone(item.state)}`}>{executionLabel(item.state)}</span>
                          </span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
            <div className="ugc-ops-pager">
              <span>Showing {rows.length} of {filtered.length} loaded matches</span>
              <div>
                <button type="button" onClick={() => setPage((value) => Math.max(0, value - 1))} disabled={safePage === 0}>Previous page</button>
                <button type="button" onClick={() => setPage((value) => Math.min(pageCount - 1, value + 1))} disabled={safePage >= pageCount - 1}>Next page</button>
              </div>
            </div>
          </div>
        </section>

        <section className="ugc-ops-inspector" aria-label="Execution inspector">
          {selected && graph ? (
            <>
              <header className="ugc-ops-identity">
                <MonitorThumb item={selected} />
                <div className="ugc-ops-identity-copy">
                  <strong>{contentIdentity(selected)}</strong>
                  <span>{[creatorLine(selected) || 'Creator not stored', selected.platform, selected.contentType].filter(Boolean).join(' · ')}</span>
                </div>
                <span className={`ugc-ops-row-status is-${statusTone(state)}`}>{executionLabel(state)}</span>
                {processing.length > 1 ? (
                  <label className="ugc-ops-active-pick">
                    Active execution
                    <select
                      aria-label="Active execution"
                      value={processing.some((item) => executionId(item) === executionId(selected)) ? executionId(selected) : executionId(processing[0])}
                      onChange={(event) => selectExecution(event.target.value, 'workflow')}
                    >
                      {processing.map((item) => (
                        <option key={executionId(item)} value={executionId(item)}>{contentIdentity(item)}</option>
                      ))}
                    </select>
                  </label>
                ) : null}
              </header>
              <div className="ugc-ops-tabs ugc-ops-detail-tabs" role="tablist" aria-label="Execution detail">
                {[['workflow', 'Workflow'], ['history', 'Event history'], ['diagnostics', 'Diagnostics']].map(([id, label]) => (
                  <button key={id} type="button" role="tab" id={`ops-tab-${id}`} aria-selected={tab === id} className={tab === id ? 'is-selected' : ''} onClick={() => setTab(id)}>
                    {label}
                  </button>
                ))}
              </div>

              {tab === 'workflow' ? (
                <div role="tabpanel" aria-labelledby="ops-tab-workflow" className="ugc-ops-panel">
                  <div className={`ugc-ops-canvas${state === 'processing' ? ' is-live' : ''}`}>
                    <div
                      className="ugc-ops-graph"
                      style={{
                        '--gw': `${WIDE.width}px`,
                        '--gh': `${WIDE.height}px`,
                        '--sgw': `${STACKED.width}px`,
                        '--sgh': `${STACKED.height}px`,
                      }}
                    >
                      <GraphLinks layout={WIDE} className="is-wide" state={state} outcomeTones={outcomeTones} />
                      <GraphLinks layout={STACKED} className="is-stacked" state={state} outcomeTones={outcomeTones} />
                      <ol className="ugc-ops-nodes" aria-label="Processing stage graph">
                        <WorkflowNode slot="queued" tone={mainTone('queued', state)} picked={stageKey === 'queued'} label="Queued" onSelect={() => setStageKey('queued')} />
                        <WorkflowNode slot="waiting" tone={state === 'budget_blocked' ? 'blocked' : 'possible'} picked={stageKey === 'waiting'} label="Queued again" onSelect={() => setStageKey('waiting')} />
                        <WorkflowNode slot="classification" tone={mainTone('classification', state)} picked={stageKey === 'classification'} label="Classification" onSelect={() => setStageKey('classification')} />
                        {RESULT_BRANCHES.map((branch) => (
                          <WorkflowNode
                            key={branch.key}
                            slot={branch.key}
                            tone={outcomeTones[branch.key]}
                            picked={stageKey === branch.key}
                            label={branch.label}
                            onSelect={() => setStageKey(branch.key)}
                          />
                        ))}
                      </ol>
                    </div>
                  </div>
                  <div className="ugc-ops-stage">
                    <div>
                      <strong>{context.title}</strong>
                      {context.note ? <p>{context.note}</p> : null}
                      <p>Internal processing history is unavailable.</p>
                      {selected.updatedAt ? <p>Latest recorded update: {stamp(selected.updatedAt)}</p> : null}
                      {stageKey ? <p className="ugc-ops-node-note" aria-live="polite">{nodeNote(stageKey, state)}</p> : null}
                    </div>
                    <button type="button" onClick={() => setTab('diagnostics')}>View diagnostics</button>
                  </div>
                </div>
              ) : null}

              {tab === 'history' ? (
                <div role="tabpanel" aria-labelledby="ops-tab-history" className="ugc-ops-panel">
                  {graph.history.length === 0 ? (
                    <p className="ugc-ops-note">Only the latest stored outcome is available. Earlier stage events were not recorded.</p>
                  ) : (
                    <ol className="ugc-ops-events">
                      {graph.history.map((event, index) => (
                        <li key={`${event.status}-${event.at || index}`}>
                          <time>{clock(event.at)}</time>
                          <strong>Prior attempt snapshot</strong>
                          <span>{executionLabel(event.status)}</span>
                        </li>
                      ))}
                    </ol>
                  )}
                </div>
              ) : null}

              {tab === 'diagnostics' ? (
                <div role="tabpanel" aria-labelledby="ops-tab-diagnostics" className="ugc-ops-panel">
                  <div className="ugc-ops-diag">
                    <section>
                      <h4>Identity</h4>
                      <dl>
                        <div><dt>Execution identity</dt><dd>{report?.attemptId || 'Not stored'}</dd></div>
                        <div><dt>Content identity</dt><dd>{report?.contentId || selected.contentId || 'Not stored'}</dd></div>
                        <div><dt>Attempt</dt><dd>{report?.attemptCount || 'Not stored'}</dd></div>
                      </dl>
                    </section>
                    <section>
                      <h4>Status</h4>
                      <dl>
                        <div><dt>Current status</dt><dd>{executionLabel(state)}</dd></div>
                        <div><dt>Record created</dt><dd>{stamp(selected.createdAt)}</dd></div>
                        <div><dt>Latest update</dt><dd>{stamp(selected.updatedAt)}</dd></div>
                      </dl>
                    </section>
                    <section>
                      <h4>Failure and retry</h4>
                      <dl>
                        <div><dt>Failed stage</dt><dd>{report?.failed ? 'Not stored' : 'No failure is stored for the current attempt.'}</dd></div>
                        <div><dt>Error category</dt><dd>{report?.category || 'Not stored'}</dd></div>
                        <div><dt>Recorded code</dt><dd>{report?.code || 'Not stored'}</dd></div>
                        <div><dt>Message</dt><dd>{report?.message || 'Not stored'}</dd></div>
                        <div><dt>Retry eligibility</dt><dd>{report?.retryable ? 'The stored error is marked retryable. This page cannot start a retry.' : 'Not marked retryable.'}</dd></div>
                        <div><dt>Queue tries</dt><dd>{report?.queueTries || 'None recorded'}</dd></div>
                        <div><dt>Next retry</dt><dd>{report?.nextRetryAt ? stamp(report.nextRetryAt) : 'Not scheduled'}</dd></div>
                      </dl>
                    </section>
                    <section>
                      <h4>Telemetry</h4>
                      <dl>
                        <div><dt>Model</dt><dd>Not stored</dd></div>
                        <div><dt>Stages not recorded</dt><dd>{graph.unavailable.join(', ')}.</dd></div>
                      </dl>
                    </section>
                  </div>
                  {report?.insufficientEvidence ? <p className="ugc-ops-note">Insufficient evidence is a stored classification outcome. It is not an execution failure.</p> : null}
                  {report?.queued ? <p className="ugc-ops-note">This attempt is queued. It is not an active execution.</p> : null}
                  {state === 'budget_blocked' ? <p className="ugc-ops-note">This attempt is queued and runs automatically. Queued is not a stored classification outcome.</p> : null}
                  {priorFailure && !report?.failed ? (
                    <p className="ugc-ops-note">An earlier snapshot recorded a failure. The current stored outcome is {executionLabel(state)}.</p>
                  ) : null}
                </div>
              ) : null}
            </>
          ) : <p className="ugc-ops-empty">No loaded execution is selected.</p>}
        </section>
      </div>
    </section>
  );
}
