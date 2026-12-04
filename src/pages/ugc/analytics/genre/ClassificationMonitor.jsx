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
  ['classified', 'Classified'],
  ['processing', 'Processing'],
  ['queued', 'Queued'],
  ['waiting', 'Waiting for cap'],
  ['review', 'Needs review'],
  ['failed', 'Failed'],
  ['unclassified', 'Unclassified'],
];

const RESULT_BRANCHES = OUTCOME_BRANCHES.filter((branch) => branch.key !== 'waiting');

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

function MonitorThumb({ item }) {
  const frame = previewFrames(item)[0] || '';
  if (!frame) return <span className="ugc-ops-thumb" aria-hidden="true" />;
  return <span className="ugc-ops-thumb has-preview" style={{ backgroundImage: `url("${frame.replace(/"/g, '')}")` }} aria-hidden="true" />;
}

function nodeTone(entry, item) {
  if (entry.status !== 'current') return 'not-recorded';
  const state = item?.state;
  if (state === 'processing') return 'active';
  if (state === 'queued') return 'queued';
  if (state === 'budget_blocked') return 'blocked';
  if (state === 'review_required') return 'review';
  if (state === 'classified' || state === 'human_verified') return 'done';
  if (state === 'failed' || state === 'provider_failed' || state === 'provider_unavailable' || state === 'submission_unknown') return 'failed';
  return 'recorded';
}

function toneLabel(tone) {
  if (tone === 'active') return 'Actively processing';
  if (tone === 'queued') return 'Queued';
  if (tone === 'blocked') return 'Waiting for cap';
  if (tone === 'review') return 'Needs review';
  if (tone === 'done') return 'Stored outcome';
  if (tone === 'failed') return 'Failed';
  if (tone === 'recorded') return 'Stored outcome';
  if (tone === 'possible') return 'Possible outcome, not recorded for this attempt';
  return 'Not recorded';
}

function NodeMark({ tone }) {
  if (tone === 'active') return <span className="ugc-ops-spin" aria-hidden="true" />;
  if (tone === 'done') {
    return (
      <svg className="ugc-ops-mark" viewBox="0 0 16 16" aria-hidden="true">
        <path d="M3.5 8.2 6.4 11l6.1-6.2" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
    );
  }
  if (tone === 'failed') {
    return (
      <svg className="ugc-ops-mark" viewBox="0 0 16 16" aria-hidden="true">
        <path d="M4.5 4.5 11.5 11.5M11.5 4.5 4.5 11.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
    );
  }
  return <span className={`ugc-ops-dot is-${tone}`} aria-hidden="true" />;
}

function ProgressRing({ percent, known }) {
  const size = 80;
  const stroke = 7;
  const radius = (size - stroke) / 2;
  const center = size / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = known ? circumference - (circumference * Math.min(percent, 100)) / 100 : circumference;
  return (
    <svg className="ugc-ops-ring-svg" viewBox={`0 0 ${size} ${size}`} width={size} height={size} aria-hidden="true">
      <circle cx={center} cy={center} r={radius} className="ugc-ops-ring-track" strokeWidth={stroke} />
      <circle
        cx={center}
        cy={center}
        r={radius}
        className="ugc-ops-ring-value"
        strokeWidth={stroke}
        strokeDasharray={circumference}
        strokeDashoffset={offset}
        transform={`rotate(-90 ${center} ${center})`}
      />
      <text x={center} y={center} className="ugc-ops-ring-pct" textAnchor="middle" dominantBaseline="central">
        {known ? `${percent}%` : '—'}
      </text>
    </svg>
  );
}

function FlowArrow({ direction = 'right' }) {
  const vertical = direction === 'down';
  return (
    <svg className={`ugc-ops-arrow${vertical ? ' is-down' : ''}`} width={vertical ? 16 : 36} height={vertical ? 28 : 16} viewBox={vertical ? '0 0 16 28' : '0 0 36 16'} aria-hidden="true">
      {vertical ? (
        <>
          <line x1="8" y1="1" x2="8" y2="18" />
          <path d="M3.5 16.5 8 24 12.5 16.5" />
        </>
      ) : (
        <>
          <line x1="1" y1="8" x2="26" y2="8" />
          <path d="M24 3.5 33 8 24 12.5" />
        </>
      )}
    </svg>
  );
}

function WorkflowNode({ tone, picked, label, detail, onSelect }) {
  return (
    <button
      type="button"
      className={`ugc-ops-node is-${tone}${picked ? ' is-picked' : ''}`}
      aria-pressed={picked}
      onClick={onSelect}
    >
      <NodeMark tone={tone} />
      <strong>{label}</strong>
      <em>{detail}</em>
    </button>
  );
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
  const activeStage = stageKey || graph?.currentKey || '';
  const report = selected ? failureReport(selected) : null;
  const priorFailure = (selected?.attemptHistory || []).some((entry) => entry?.status && /fail|unknown|unavailable/i.test(entry.status));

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
            <span>{PHASE_LABEL[phase] || PHASE_LABEL.idle}</span>
            {monitor?.refreshing && phase !== 'loading' ? <span>Refreshing status</span> : null}
            {monitor?.updatedAt ? <span>Last updated {stamp(monitor.updatedAt)}</span> : null}
          </p>
          <button type="button" onClick={onRefresh} disabled={!onRefresh || monitor?.refreshing || phase === 'loading'}>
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
          <div className="ugc-ops-ring" role="img" aria-label={progress.label}>
            <ProgressRing percent={progress.percent} known={progress.known} />
            <div>
              <strong>{summary.terminal}</strong>
              <span>of {summary.loaded} loaded attempts</span>
              <span>Terminal outcomes among loaded attempts.</span>
            </div>
          </div>
          <div className="ugc-ops-metrics" role="group" aria-label="Loaded attempt counts">
            {METRICS.map(([id, label]) => (
              <button
                key={id}
                type="button"
                className={bucket === id ? 'is-selected' : ''}
                aria-pressed={bucket === id}
                aria-label={`Filter by ${label}`}
                onClick={() => chooseBucket(bucket === id ? '' : id)}
              >
                <strong>{summary[id === 'review' ? 'needsReview' : id === 'waiting' ? 'waiting' : id]}</strong>
                <span>{label}</span>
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

      <div className="ugc-ops-split">
        <section className="ugc-ops-explorer" aria-label="Execution explorer">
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
              <label>
                Creator
                <select aria-label="Creator filter" value={creator} onChange={(event) => { setCreator(event.target.value); setPage(0); }}>
                  <option value="">All creators</option>
                  {creators.map((name) => <option key={name} value={name}>{name}</option>)}
                </select>
              </label>
              {bucket ? <button type="button" onClick={() => chooseBucket('')}>Clear filter</button> : <p>Filters apply to the loaded attempts only.</p>}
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
                      <span>
                        <strong>{contentIdentity(item)}</strong>
                        <em>{[creatorLine(item), item.platform].filter(Boolean).join(' · ') || 'Creator not stored'}</em>
                      </span>
                      <span className="ugc-ops-row-status">{executionLabel(item.state)}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
          <div className="ugc-ops-pager">
            <span>Showing {rows.length} of {filtered.length} loaded matches</span>
            <button type="button" onClick={() => setPage((value) => Math.max(0, value - 1))} disabled={safePage === 0}>Previous page</button>
            <button type="button" onClick={() => setPage((value) => Math.min(pageCount - 1, value + 1))} disabled={safePage >= pageCount - 1}>Next page</button>
          </div>
        </section>

        <section className="ugc-ops-inspector" aria-label="Execution inspector">
          {selected && graph ? (
            <>
              <header className="ugc-ops-identity">
                <MonitorThumb item={selected} />
                <div>
                  <strong>{contentIdentity(selected)}</strong>
                  <span>{[creatorLine(selected) || 'Creator not stored', selected.platform, selected.contentType].filter(Boolean).join(' · ')}</span>
                  <span>{executionLabel(selected.state)}</span>
                </div>
                {processing.length > 1 ? (
                  <label>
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
              <div className="ugc-ops-tabs" role="tablist" aria-label="Execution detail">
                {[['workflow', 'Workflow'], ['history', 'Event history'], ['diagnostics', 'Diagnostics']].map(([id, label]) => (
                  <button key={id} type="button" role="tab" id={`ops-tab-${id}`} aria-selected={tab === id} className={tab === id ? 'is-selected' : ''} onClick={() => setTab(id)}>
                    {label}
                  </button>
                ))}
              </div>
              {tab === 'workflow' ? (
                <div role="tabpanel" aria-labelledby="ops-tab-workflow" className="ugc-ops-panel">
                  <div className={`ugc-ops-canvas${selected.state === 'processing' ? ' is-live' : ''}`}>
                    <ol className="ugc-ops-flow" aria-label="Processing stage graph">
                      {graph.nodes.map((entry, index) => {
                        const tone = nodeTone(entry, selected);
                        const waitingTone = selected.state === 'budget_blocked' ? 'blocked' : 'possible';
                        return (
                          <li key={entry.key} className={entry.key === 'outcome' ? 'is-outcome' : ''}>
                            {index > 0 ? <FlowArrow /> : null}
                            <div className="ugc-ops-column">
                              <WorkflowNode
                                tone={tone}
                                picked={activeStage === entry.key}
                                label={entry.key === 'outcome' ? 'Recorded outcome' : entry.name}
                                detail={tone === 'not-recorded' ? 'Not recorded' : toneLabel(tone)}
                                onSelect={() => setStageKey(entry.key)}
                              />
                              {entry.key === 'queued' ? (
                                <div className="ugc-ops-restriction">
                                  <FlowArrow direction="down" />
                                  <WorkflowNode
                                    tone={waitingTone}
                                    picked={activeStage === 'waiting'}
                                    label="Waiting for cap"
                                    detail={waitingTone === 'blocked' ? 'Recorded restriction' : 'Possible'}
                                    onSelect={() => setStageKey('waiting')}
                                  />
                                </div>
                              ) : null}
                              {entry.key === 'outcome' ? (
                                <div className="ugc-ops-branches" aria-label="Possible outcomes">
                                  {RESULT_BRANCHES.map((branch) => {
                                    const confirmed = branchKey(selected) === branch.key;
                                    const branchTone = confirmed ? nodeTone({ status: 'current' }, selected) : 'possible';
                                    return (
                                      <WorkflowNode
                                        key={branch.key}
                                        tone={branchTone}
                                        picked={activeStage === branch.key}
                                        label={branch.label}
                                        detail={branchTone === 'possible' ? 'Possible' : toneLabel(branchTone)}
                                        onSelect={() => setStageKey(branch.key)}
                                      />
                                    );
                                  })}
                                </div>
                              ) : null}
                            </div>
                          </li>
                        );
                      })}
                    </ol>
                  </div>
                  <div className="ugc-ops-stage">
                    <strong>
                      {selected.state === 'budget_blocked'
                        ? 'Restriction: Waiting for cap'
                        : graph.currentKey === 'outcome'
                          ? `Recorded outcome: ${executionLabel(selected.state)}`
                          : `Current state: ${executionLabel(selected.state)}`}
                    </strong>
                    <p>Internal processing history is unavailable.</p>
                    {selected.updatedAt ? <p>Latest recorded update: {stamp(selected.updatedAt)}</p> : null}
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
                  <dl className="ugc-ops-facts">
                    <div><dt>Execution identity</dt><dd>{report?.attemptId || 'Not stored'}</dd></div>
                    <div><dt>Content identity</dt><dd>{report?.contentId || selected.contentId || 'Not stored'}</dd></div>
                    <div><dt>Attempt</dt><dd>{report?.attemptCount || 'Not stored'}</dd></div>
                    <div><dt>Current status</dt><dd>{executionLabel(selected.state)}</dd></div>
                    <div><dt>Record created</dt><dd>{stamp(selected.createdAt)}</dd></div>
                    <div><dt>Latest update</dt><dd>{stamp(selected.updatedAt)}</dd></div>
                    <div><dt>Model</dt><dd>Not stored</dd></div>
                    <div><dt>Failed stage</dt><dd>{report?.failed ? 'Not stored' : 'No failure is stored for the current attempt.'}</dd></div>
                    <div><dt>Error category</dt><dd>{report?.category || 'Not stored'}</dd></div>
                    <div><dt>Recorded code</dt><dd>{report?.code || 'Not stored'}</dd></div>
                    <div><dt>Message</dt><dd>{report?.message || 'Not stored'}</dd></div>
                    <div><dt>Retry eligibility</dt><dd>{report?.retryable ? 'The stored error is marked retryable. This page cannot start a retry.' : 'Not marked retryable.'}</dd></div>
                    <div><dt>Next retry</dt><dd>Not stored</dd></div>
                    <div><dt>Telemetry</dt><dd>Internal stages are not recorded: {graph.unavailable.join(', ')}.</dd></div>
                  </dl>
                  {report?.insufficientEvidence ? <p className="ugc-ops-note">Insufficient evidence is a stored classification outcome. It is not an execution failure.</p> : null}
                  {report?.queued ? <p className="ugc-ops-note">This attempt is queued. It is not an active execution.</p> : null}
                  {selected.state === 'budget_blocked' ? <p className="ugc-ops-note">Waiting for cap is a recorded restriction. It is not a stored classification outcome.</p> : null}
                  {priorFailure && !report?.failed ? (
                    <p className="ugc-ops-note">An earlier snapshot recorded a failure. The current stored outcome is {executionLabel(selected.state)}.</p>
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
