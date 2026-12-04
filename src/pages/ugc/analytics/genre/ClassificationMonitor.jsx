import { useMemo, useState } from 'react';
import { contentIdentity, stateLabel } from './constants';
import {
  executionGraph,
  executionId,
  filterExecutions,
  progressOf,
  summarizeLoadedAttempts,
} from './executionMonitor';
import { creatorLine, previewFrames } from './originalContent';

const PAGE_SIZE = 8;

const PHASE_LABEL = {
  loading: 'Refreshing status',
  live: 'Live monitoring',
  idle: 'Execution idle',
  reconnecting: 'Reconnecting',
  unavailable: 'Monitoring unavailable',
};

function stamp(value) {
  if (!value) return 'Not stored';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Not stored';
  return `${date.toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })} IST`;
}

function MonitorThumb({ item }) {
  const frame = previewFrames(item)[0] || '';
  if (!frame) return <span className="ugc-exec-thumb" aria-hidden="true" />;
  return <span className="ugc-exec-thumb has-preview" style={{ backgroundImage: `url("${frame.replace(/"/g, '')}")` }} aria-hidden="true" />;
}

export default function ClassificationMonitor({ items = [], monitor, sample }) {
  const summary = useMemo(() => summarizeLoadedAttempts(items), [items]);
  const progress = progressOf(summary);
  const [bucket, setBucket] = useState('');
  const [query, setQuery] = useState('');
  const [creator, setCreator] = useState('');
  const [page, setPage] = useState(0);
  const [pickedId, setPickedId] = useState('');
  const [failureId, setFailureId] = useState('');
  const phase = monitor?.phase || 'loading';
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
  const activeId = items.some((item) => executionId(item) === pickedId)
    ? pickedId
    : executionId(processing[0] || items[0] || {});
  const selected = items.find((item) => executionId(item) === activeId) || null;
  const graph = selected ? executionGraph(selected) : null;
  const failure = items.find((item) => executionId(item) === failureId) || null;

  function chooseBucket(next) {
    setBucket(next);
    setPage(0);
    setFailureId('');
  }

  const metrics = [
    ['', 'Loaded', summary.loaded],
    ['classified', 'Classified', summary.classified],
    ['processing', 'Processing', summary.processing],
    ['queued', 'Queued', summary.queued],
    ['waiting', 'Waiting for cap', summary.waiting],
    ['review', 'Needs review', summary.needsReview],
    ['failed', 'Failed', summary.failed],
    ['unclassified', 'Unclassified', summary.unclassified],
  ];

  return (
    <section className="ugc-exec" aria-label="Live classification monitor">
      <header className="ugc-exec-head">
        <div>
          <h2>Live classification monitor</h2>
          <p>Track genre classification progress, processing stages, and execution outcomes.</p>
        </div>
        <p className={`ugc-exec-phase is-${phase}`} role="status">
          <span>{PHASE_LABEL[phase] || PHASE_LABEL.idle}</span>
          {monitor?.refreshing && phase !== 'loading' ? <span>Refreshing status</span> : null}
          {monitor?.updatedAt ? <span>Last updated {stamp(monitor.updatedAt)}</span> : null}
        </p>
      </header>
      {monitor?.message ? <p className="ugc-exec-note">{monitor.message}</p> : null}
      {phase === 'idle' && summary.queued > 0 ? (
        <p className="ugc-exec-note">Queued attempts are waiting. They are not processing.</p>
      ) : null}
      {phase === 'loading' ? (
        <div className="ugc-exec-skeleton" aria-hidden="true">
          <span /><span /><span /><span />
        </div>
      ) : (
        <>
          <div className="ugc-exec-metrics" role="group" aria-label="Loaded attempt counts">
            {metrics.map(([id, label, value]) => (
              <button
                key={label}
                type="button"
                className={bucket === id ? 'is-selected' : ''}
                aria-pressed={bucket === id}
                onClick={() => chooseBucket(id)}
              >
                <strong>{value}</strong>
                <span>{label}</span>
              </button>
            ))}
          </div>
          <p className="ugc-exec-progress">
            {progress.known ? `${progress.label}. ${progress.percent}% of loaded attempts.` : progress.label}
          </p>
          <div className={progress.known ? 'ugc-exec-bar' : 'ugc-exec-bar is-unknown'} role="img" aria-label={progress.label}>
            <i style={progress.known ? { width: `${Math.min(progress.percent, 100)}%` } : undefined} />
          </div>
          {sample && Number.isFinite(sample.content) ? (
            <p className="ugc-exec-note">
              Collected sample: {sample.classified ?? 0} classified of {sample.content}. This sample is not added to the loaded-attempt percentage.
            </p>
          ) : null}
        </>
      )}

      <div className="ugc-exec-current">
        <div>
          <p className="ugc-exec-kicker">{processing.length > 1 ? 'Active executions' : 'Selected execution'}</p>
          {selected ? (
            <div className="ugc-exec-identity">
              <MonitorThumb item={selected} />
              <div>
                <strong>{contentIdentity(selected)}</strong>
                <span>{[creatorLine(selected), selected.platform].filter(Boolean).join(' · ') || 'Creator not stored'}</span>
                <span>Attempt {Number(selected.attemptCount || 0) || 'not stored'} · {stateLabel(selected.state)}</span>
              </div>
            </div>
          ) : <p>No loaded execution is selected.</p>}
        </div>
        {processing.length > 1 ? (
          <label>
            Active execution
            <select
              aria-label="Active execution"
              value={processing.some((item) => executionId(item) === activeId) ? activeId : executionId(processing[0])}
              onChange={(event) => setPickedId(event.target.value)}
            >
              {processing.map((item) => (
                <option key={executionId(item)} value={executionId(item)}>{contentIdentity(item)}</option>
              ))}
            </select>
          </label>
        ) : null}
      </div>

      {graph ? (
        <div className="ugc-exec-graph" aria-label="Processing stage graph">
          <ol>
            {graph.nodes.map((entry, index) => (
              <li key={entry.key} className={`is-${entry.status}`} data-stage={entry.status}>
                {index > 0 ? <span className="ugc-exec-line" aria-hidden="true" /> : null}
                <strong>{entry.name}</strong>
                <em>{entry.status === 'current' ? 'Current stored status' : 'Not recorded'}</em>
              </li>
            ))}
          </ol>
          <dl>
            <div><dt>Record created</dt><dd>{stamp(graph.createdAt)}</dd></div>
            <div><dt>Latest status write</dt><dd>{stamp(graph.updatedAt)}</dd></div>
          </dl>
          <p>Not stored: {graph.unavailable.join(', ')}. These stages have no persisted timestamps.</p>
          {graph.history.length ? (
            <ul className="ugc-exec-history" aria-label="Stored attempt snapshots">
              {graph.history.map((entry, index) => (
                <li key={`${entry.status}-${entry.at || index}`}>
                  <time>{stamp(entry.at)}</time>
                  <span>{stateLabel(entry.status)}</span>
                </li>
              ))}
            </ul>
          ) : <p className="ugc-exec-note">No earlier attempt snapshots are stored. The current status was not expanded into a history.</p>}
        </div>
      ) : null}

      <div className="ugc-exec-list">
        <div className="ugc-exec-list-head">
          <h3>Individual post executions</h3>
          <p>Filters apply to the loaded attempts only.</p>
        </div>
        <div className="ugc-exec-filters">
          <label>
            <span className="ugc-sr">Search loaded executions</span>
            <input aria-label="Search loaded executions" placeholder="Search loaded posts" value={query} onChange={(event) => { setQuery(event.target.value); setPage(0); }} />
          </label>
          <label>
            Creator
            <select aria-label="Creator filter" value={creator} onChange={(event) => { setCreator(event.target.value); setPage(0); }}>
              <option value="">All creators</option>
              {creators.map((name) => <option key={name} value={name}>{name}</option>)}
            </select>
          </label>
        </div>
        {rows.length === 0 ? <p className="ugc-exec-note">No loaded attempts match this filter.</p> : (
          <ul>
            {rows.map((item) => {
              const id = executionId(item);
              return (
                <li key={id || contentIdentity(item)}>
                  <MonitorThumb item={item} />
                  <span>
                    <strong>{contentIdentity(item)}</strong>
                    <em>{[creatorLine(item), item.platform].filter(Boolean).join(' · ')}</em>
                  </span>
                  <span>{stateLabel(item.state)}</span>
                  <span>Attempt {Number(item.attemptCount || 0) || '—'}</span>
                  <time>{stamp(item.updatedAt)}</time>
                  <button type="button" onClick={() => { setPickedId(id); setFailureId(id); }}>Inspect</button>
                </li>
              );
            })}
          </ul>
        )}
        <div className="ugc-exec-pager">
          <span>Showing {rows.length} of {filtered.length} loaded matches</span>
          <button type="button" onClick={() => setPage((value) => Math.max(0, value - 1))} disabled={safePage === 0}>Previous page</button>
          <button type="button" onClick={() => setPage((value) => Math.min(pageCount - 1, value + 1))} disabled={safePage >= pageCount - 1}>Next page</button>
        </div>
      </div>

      {failure ? (
        <aside className="ugc-exec-drawer" role="dialog" aria-label="Execution details">
          <header>
            <h3>{contentIdentity(failure)}</h3>
            <button type="button" onClick={() => setFailureId('')}>Close</button>
          </header>
          <dl>
            <div><dt>Stored status</dt><dd>{stateLabel(failure.state)}</dd></div>
            <div><dt>Attempt</dt><dd>{Number(failure.attemptCount || 0) || 'Not stored'}</dd></div>
            <div><dt>Latest status write</dt><dd>{stamp(failure.updatedAt)}</dd></div>
            <div><dt>Error category</dt><dd>{failure.error?.code || failure.failureReason || 'Not stored'}</dd></div>
            <div><dt>Message</dt><dd>{failure.error?.message || failure.reviewReason || 'Not stored'}</dd></div>
          </dl>
          {failure.state === 'insufficient_evidence' || failure.state === 'human_unclassified' ? (
            <p>Insufficient evidence is not an execution failure.</p>
          ) : null}
          {failure.error?.retryable ? <p>The stored error is marked retryable. This screen does not start a retry.</p> : <p>No retry is offered from this screen.</p>}
        </aside>
      ) : null}
    </section>
  );
}
