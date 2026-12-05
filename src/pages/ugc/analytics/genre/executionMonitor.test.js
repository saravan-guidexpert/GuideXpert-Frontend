import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { branchKey, executionGraph, failureReport, filterExecutions, pipelineNotice, progressOf, recordedEvents, summarizeLoadedAttempts } from './executionMonitor.js';

const items = [
  { attemptId: 'q', state: 'queued', contentTitle: 'Waiting', createdAt: '2026-12-04T14:00:00.000Z', updatedAt: '2026-12-04T14:00:00.000Z' },
  { attemptId: 'run', state: 'processing', contentTitle: 'Running', attemptCount: 2 },
  { attemptId: 'ok', classificationId: 'c1', state: 'classified', contentTitle: 'Done' },
  { attemptId: 'bad', state: 'provider_failed', contentTitle: 'Broken', error: { code: 'provider_timeout', message: 'The status request timed out.', retryable: false }, failureReason: 'provider_timeout' },
  { attemptId: 'again', classificationId: 'c2', state: 'classified', contentTitle: 'Retried', attemptHistory: [{ status: 'failed', at: '2026-12-04T13:00:00.000Z' }] },
];

describe('classification execution monitor', () => {
  it('counts a later classification instead of the earlier failed snapshot', () => {
    const summary = summarizeLoadedAttempts(items);
    assert.equal(summary.loaded, 5);
    assert.equal(summary.queued, 1);
    assert.equal(summary.processing, 1);
    assert.equal(summary.classified, 2);
    assert.equal(summary.failed, 1);
    assert.equal(summary.terminal, 3);
    const progress = progressOf(summary);
    assert.equal(progress.known, true);
    assert.match(progress.label, /3 \/ 5 loaded attempts/);
  });

  it('marks only the current stored status and keeps missing stages unrecorded', () => {
    const queued = executionGraph(items[0]);
    assert.equal(queued.nodes.find((node) => node.key === 'queued').status, 'current');
    assert.equal(queued.nodes.find((node) => node.key === 'processing').status, 'not_recorded');
    assert.equal(queued.nodes.find((node) => node.key === 'outcome').status, 'not_recorded');
    assert.ok(queued.unavailable.includes('Model response'));
    const failed = executionGraph(items[3]);
    assert.equal(failed.nodes.find((node) => node.key === 'outcome').name, 'Failed');
    assert.equal(failed.nodes.find((node) => node.key === 'queued').status, 'not_recorded');
    const retried = executionGraph(items[4]);
    assert.equal(retried.history.length, 1);
    assert.equal(retried.nodes.find((node) => node.key === 'outcome').name, 'Classified');
    const blocked = executionGraph({ state: 'budget_blocked' });
    assert.equal(blocked.nodes.every((node) => node.status === 'not_recorded'), true);
    assert.equal(branchKey({ state: 'budget_blocked' }), 'waiting');
  });

  it('filters the loaded attempts without treating the filter as account-wide', () => {
    assert.deepEqual(filterExecutions(items, { bucket: 'failed' }).map((item) => item.attemptId), ['bad']);
    assert.deepEqual(filterExecutions(items, { query: 'running' }).map((item) => item.attemptId), ['run']);
  });

  it('keeps outcome branches and failure details tied to stored fields', () => {
    assert.equal(branchKey(items[0]), '');
    assert.equal(branchKey(items[2]), 'classified');
    assert.equal(branchKey(items[3]), 'failed');
    const report = failureReport(items[3]);
    assert.equal(report.failed, true);
    assert.equal(report.category, 'Provider timeout');
    assert.equal(report.code, 'provider_timeout');
    assert.equal(report.retryable, false);
    const events = recordedEvents(items[0]);
    assert.deepEqual(events.map((event) => event.label), ['Attempt record created', 'Latest status write']);
    assert.equal(recordedEvents(items[4]).some((event) => event.label === 'Prior attempt snapshot'), true);
    assert.equal(recordedEvents(items[4]).some((event) => event.label === 'Evidence preparation completed'), false);
  });

  it('shows queue pacing details for a post that failed and is waiting for its next try', () => {
    const report = failureReport({
      state: 'queued',
      queue: { attempts: 2, lastCode: 'media_handoff_capture_failed', nextAt: '2026-12-05T05:00:00.000Z' },
    });
    assert.equal(report.queueTries, 2);
    assert.equal(report.nextRetryAt, '2026-12-05T05:00:00.000Z');
    assert.equal(report.code, 'media_handoff_capture_failed');
  });

  it('builds a blocker notice only when the backend reports a closed gate', () => {
    assert.equal(pipelineNotice(null), null);
    assert.equal(pipelineNotice({ running: true, blocking: null, gates: [] }), null);
    const notice = pipelineNotice({
      running: false,
      blocking: { id: 'flags', code: 'media_download_disabled', message: 'Video download is switched off.' },
      gates: [
        { id: 'dispatcher', label: 'Dispatcher', state: 'open', message: null },
        { id: 'flags', label: 'Switches', state: 'blocked', message: 'Video download is switched off.' },
      ],
    });
    assert.equal(notice.title, 'Queued posts are not being classified');
    assert.equal(notice.message, 'Video download is switched off.');
    assert.equal(notice.blockedId, 'flags');
    assert.equal(notice.gates[0].open, true);
    assert.equal(notice.gates[1].message, 'Video download is switched off.');
  });
});
