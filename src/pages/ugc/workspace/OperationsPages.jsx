import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { LuInstagram, LuYoutube } from 'react-icons/lu';
import { getUgcAnalyticsAccount, getUgcOperationsHistory, getUgcOperationsOverview, getUgcOperationProgress, getUgcProviderReadiness, postUgcOperation, putUgcAutomationAccount } from '../../../utils/adminApi';
import { formatNumber, formatTimestamp } from '../analytics/format';
import { ErrorState } from '../analytics/ui';
import { useUgcWorkspace } from './ugcWorkspaceContext';
import ClassificationPanel from './ClassificationPanel';
import {
  LockIcon,
  OpsAlert,
  OpsLoading,
  OpsPageHeader,
  OpsRows,
  OpsSurface,
  OpsTechnicalDetails,
  SparkIcon,
} from './operationsUi';
import './syncCenter.css';
import './operationsCenter.css';

const STATE_LABELS = {
  awaiting_verification: 'Awaiting verification',
  awaiting_collection: 'Awaiting collection',
  collecting: 'Collecting',
  analytics_available: 'Analytics available',
  partial_collection: 'Partial collection',
  refresh_failed: 'Refresh failed',
  archived: 'Archived',
  verification_failed: 'Verification failed',
  registered: 'Registered',
};

const OPERATIONS = [
  ['verify', 'Verify account', 'verify'],
  ['initial_collection', 'Initial collection', 'collect'],
  ['refresh_profile', 'Refresh Data', 'refresh-profile'],
  ['refresh_content', 'Refresh content', 'refresh-content'],
  ['full_synchronization', 'Full synchronization', 'synchronize'],
];

function actionState(account, key, active) {
  if (active) return { available: false, reason: 'A synchronization is already active for this account.' };
  const action = account && account.actions && account.actions[key];
  if (action && action.available === true) return action;
  const reason = (action && action.reason)
    || account?.manualSynchronization?.reason
    || (account?.authorization?.code && account.authorization.code !== 'not_required' ? account.authorization.reason : '')
    || 'This action is not available right now.';
  return { available: false, reason };
}

function sourceText(source) {
  if (source === 'stored_observation_without_sync_history') return 'Stored observation. Not a synchronization run.';
  if (source === 'operational_synchronization') return 'Operational synchronization';
  return 'No observation';
}

const SCOPE_LABELS = {
  full: 'Full synchronization',
  profile: 'Profile refresh',
  content: 'Content refresh',
  verify: 'Verification',
};

const ACTIVE_SYNC = new Set(['pending', 'processing', 'awaiting_provider', 'awaiting_ingestion']);
const TERMINAL_SYNC = new Set(['completed', 'failed', 'cancelled', 'partially_completed', 'skipped']);
const STATUS_LABELS = {
  accepted: 'Accepted',
  pending: 'Pending',
  processing: 'Running',
  awaiting_provider: 'Running',
  awaiting_ingestion: 'Running',
  running: 'Running',
  completed: 'Completed',
  failed: 'Failed',
  cancelled: 'Cancelled',
  partially_completed: 'Partially completed',
  skipped: 'Skipped',
};

function statusLabel(status) {
  if (!status) return 'Recorded';
  return STATUS_LABELS[status] || status;
}

function sameAccount(row, account) {
  if (!account || !row || !row.accountId) return true;
  return row.accountId === account.accountId;
}

function lastSuccessfulAt(account, history) {
  const times = [];
  if (account?.policy?.lastSucceededAt) times.push(account.policy.lastSucceededAt);
  if (account?.synchronization?.status === 'completed' && account.synchronization.completedAt) {
    times.push(account.synchronization.completedAt);
  }
  for (const row of history || []) {
    if (!sameAccount(row, account)) continue;
    if (row.status === 'completed' && row.completedAt) times.push(row.completedAt);
  }
  const stamps = times.map((value) => new Date(value).getTime()).filter(Number.isFinite);
  if (stamps.length === 0) return null;
  return new Date(Math.max(...stamps)).toISOString();
}

function latestAttempt(account, history) {
  const fromHistory = (history || []).find((row) => sameAccount(row, account));
  if (fromHistory) return fromHistory;
  return account?.synchronization || null;
}

function scheduleView(account) {
  const schedule = account && account.schedule;
  if (!schedule) {
    return {
      state: 'Off',
      detail: 'Automatic collection is off for this account.',
      items: '5',
      next: 'Not scheduled',
      attempted: 'No attempt',
      success: 'No scheduled success recorded',
      reason: '',
      pauseLabel: 'Turn on automatic collection',
      pauseDisabled: true,
    };
  }
  const automatic = schedule.automatic;
  const state = automatic === 'enabled' ? 'On' : automatic === 'paused' ? 'Paused' : 'Off';
  return {
    state,
    detail: automatic === 'enabled'
      ? 'The five latest posts are collected at 6:00 AM and 4:00 PM IST and their metrics are updated.'
      : (automatic === 'paused' ? 'Automatic collection is paused for this account.' : 'Automatic collection is off for this account.'),
    items: Number.isFinite(schedule.maxContentItems) ? String(schedule.maxContentItems) : '5',
    next: schedule.nextEligibleAt ? formatTimestamp(schedule.nextEligibleAt) : 'Not scheduled',
    attempted: schedule.lastAttemptedAt ? formatTimestamp(schedule.lastAttemptedAt) : 'No attempt',
    success: schedule.lastSucceededAt ? formatTimestamp(schedule.lastSucceededAt) : 'No scheduled success recorded',
    reason: automatic === 'paused'
      ? 'Automatic collection is paused. An already submitted run can still be settled.'
      : (schedule.executionAvailable === false && automatic === 'enabled' ? schedule.executionAvailabilityReason || '' : ''),
    pauseLabel: automatic === 'paused' ? 'Resume automatic collection' : (automatic === 'enabled' ? 'Pause automatic collection' : 'Turn on automatic collection'),
    pauseDisabled: schedule.manageable !== true,
  };
}

function operationQuery(params) {
  return {
    platform: params.get('platform') || undefined,
    creatorId: params.get('creatorId') || undefined,
    accountId: params.get('accountId') || undefined,
    status: params.get('status') || undefined,
    from: params.get('from') || undefined,
    to: params.get('to') || undefined,
  };
}

const POLICY_ROWS = [
  ['apiConnectivity', 'API connectivity', { verified: ['Verified', 'ok'], not_recorded: ['Not recorded', 'muted'] }],
  ['liveIngestion', 'Live ingestion', { pending: ['Pending', 'pending'] }],
  ['derivedAnalytics', 'Derived analytics', { approval_pending: ['Approval pending', 'pending'], approved: ['Approved', 'ok'] }],
  ['extendedRetention', 'Extended historical retention', { approval_pending: ['Approval pending', 'pending'], approved: ['Approved', 'ok'] }],
  ['liveSynchronization', 'Live synchronization', { disabled: ['Disabled', 'muted'] }],
  ['rawMetrics', 'Standard retention', { subject_to_standard_retention: ['30-day rule', 'muted'] }],
  ['expiredData', 'Expired API data', { suppressed: ['Suppressed', 'muted'] }],
];

function PlatformMark({ platform }) {
  const Icon = platform === 'youtube' ? LuYoutube : LuInstagram;
  return <span className={`sync-mark is-${platform === 'youtube' ? 'youtube' : 'instagram'}`} aria-hidden="true"><Icon size={16} /></span>;
}

function policyRow(policy, key, labels) {
  const value = policy ? policy[key] : null;
  const mapped = value && labels[value];
  if (!mapped) return { text: 'Not recorded', tone: 'muted' };
  return { text: mapped[0], tone: mapped[1] };
}

function audienceFact(account) {
  if (!account) return { label: 'Stored audience', value: 'Not stored' };
  if (account.followers != null) return { label: 'Stored followers', value: formatNumber(account.followers) };
  if (account.subscribers != null) return { label: 'Stored subscribers', value: formatNumber(account.subscribers) };
  return { label: 'Stored audience', value: 'Not stored' };
}

const ACCESS_LABELS = {
  local_execution_inactive: 'Local execution inactive',
  synchronization_permission_missing: 'Synchronization permission missing',
  youtube_restricted: 'YouTube execution restricted',
  identity_verified: 'Identity already verified',
};

function collectionFact(account) {
  if (!account || account.collectedCount == null) return 'No collection count is stored.';
  if (account.providerReportedContentCount != null) {
    return `${formatNumber(account.collectedCount)} of ${formatNumber(account.providerReportedContentCount)} reported`;
  }
  return `${formatNumber(account.collectedCount)} collected`;
}

export function SyncCenterPage() {
  const workspace = useUgcWorkspace();
  const [params, setParams] = useSearchParams();
  const [draft, setDraft] = useState({
    platform: params.get('platform') || '',
    creatorId: params.get('creatorId') || '',
    accountId: params.get('accountId') || '',
    status: params.get('status') || '',
    from: params.get('from') || '',
    to: params.get('to') || '',
  });
  const [overview, setOverview] = useState(null);
  const [history, setHistory] = useState([]);
  const [historyError, setHistoryError] = useState('');
  const [policy, setPolicy] = useState(null);
  const [pending, setPending] = useState(null);
  const [progress, setProgress] = useState(null);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [loadedKey, setLoadedKey] = useState(null);
  const [selectedId, setSelectedId] = useState('');
  const queryKey = params.toString();
  const loading = loadedKey !== queryKey;
  const [expandedId, setExpandedId] = useState('');
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const query = {
      platform: params.get('platform') || undefined,
      creatorId: params.get('creatorId') || undefined,
      accountId: params.get('accountId') || undefined,
      status: params.get('status') || undefined,
      from: params.get('from') || undefined,
      to: params.get('to') || undefined,
    };
    Promise.all([
      getUgcOperationsOverview(query, undefined, { signal: controller.signal }),
      getUgcOperationsHistory(query, undefined, { signal: controller.signal }),
      getUgcProviderReadiness(undefined, { signal: controller.signal }),
    ]).then(([accounts, runs, readiness]) => {
      if (controller.signal.aborted || accounts.aborted) return;
      setLoadedKey(queryKey);
      if (!accounts.success) {
        setError(accounts.message || 'Synchronization status could not be loaded.');
        setOverview(null);
        return;
      }
      setError('');
      setOverview(accounts.data);
      setHistory(runs.success ? runs.data.history || [] : []);
      setHistoryError(runs.success ? '' : (runs.message || 'Synchronization history could not be loaded.'));
      setPolicy(readiness && readiness.success ? readiness.data.youtube?.policy || null : null);
    });
    return () => controller.abort();
  }, [params, queryKey, revision]);

  function apply(event) {
    event.preventDefault();
    const next = new URLSearchParams();
    Object.entries(draft).forEach(([key, value]) => { if (value) next.set(key, value); });
    setParams(next);
  }

  const accounts = overview?.accounts || [];
  const operationAccount = accounts.find((account) => account.accountId === selectedId)
    || accounts.find((account) => account.accountId === params.get('accountId'))
    || accounts.find((account) => account.platform === 'instagram')
    || accounts[0]
    || null;
  const localReady = overview?.localExecution?.available === true;
  const unavailableReason = overview?.localExecution?.reason
    || (overview
      ? 'The operations response did not include an execution status. Refresh and synchronization stay unavailable.'
      : 'Synchronization status has not loaded.');
  const statusMessage = error
    ? 'The synchronization service did not return an operational status. The controls below stay unavailable until that response succeeds.'
    : (loading && !overview ? 'Loading synchronization status.' : unavailableReason);
  // The account's access block names a real restriction (inactive execution, a missing permission). When nothing
  // restricts it the server reports that no authorization is needed, which is not a reason to show.
  const accessBlocked = Boolean(operationAccount?.authorization?.code)
    && !['available', 'not_required'].includes(operationAccount.authorization.code);
  const accessCode = accessBlocked ? operationAccount.authorization.code : (overview?.localExecution?.code || overview?.access?.code || '');
  const accessReason = accessBlocked ? operationAccount.authorization.reason : (overview?.localExecution?.reason || statusMessage);

  async function confirmOperation() {
    if (!pending) return;
    const path = OPERATIONS.find((item) => item[0] === pending.key);
    const requestKey = `ui-${pending.account.accountId}-${pending.key}-${Date.now()}`;
    const result = await postUgcOperation(pending.account.accountId, path[2], { requestKey });
    setPending(null);
    if (!result || !result.success) {
      setNotice(result && result.message ? result.message : 'The operation was not accepted.');
      return;
    }
    setNotice('Accepted. The request returned before provider collection finished.');
    setProgress({ ...result.data, requestKey: result.data.requestKey || requestKey });
  }

  const automatic = scheduleView(operationAccount);
  const audience = audienceFact(operationAccount);
  const serverSync = operationAccount?.synchronization || null;
  const serverActive = Boolean(serverSync && ACTIVE_SYNC.has(serverSync.status));
  const progressActive = Boolean(progress && !progress.completedAt && !TERMINAL_SYNC.has(progress.status));
  const progressMatchesServer = Boolean(progress?.synchronizationId && serverSync?.id === progress.synchronizationId);
  const operationActive = serverActive || (progressActive && !(progressMatchesServer && TERMINAL_SYNC.has(serverSync?.status)));
  const successAt = lastSuccessfulAt(operationAccount, history);
  const attempt = latestAttempt(operationAccount, history);
  const blockingReason = accessBlocked
    ? operationAccount.authorization.reason
    : (attempt && attempt.error && attempt.error.code && attempt.status !== 'completed' ? `${statusLabel(attempt.status)}: ${attempt.error.code}` : '');
  const liveOperation = serverActive
    ? { active: true, text: `${statusLabel(serverSync.status)}. Waiting for the dispatcher.` }
    : (progressActive && !progressMatchesServer
      ? { active: true, text: `${statusLabel(progress.status || 'accepted')}. Waiting for the dispatcher.` }
      : (progress && serverSync && TERMINAL_SYNC.has(serverSync.status)
        ? { active: false, text: `${statusLabel(serverSync.status)}${serverSync.completedAt ? ` ${formatTimestamp(serverSync.completedAt)}.` : '.'}${attempt?.error?.code && serverSync.status !== 'completed' ? ` ${attempt.error.code}.` : ''}` }
        : (serverActive ? { active: true, text: `${statusLabel(serverSync.status)}. Waiting for the dispatcher.` } : null)));
  const syncKey = serverSync ? `${serverSync.id}:${serverSync.status}` : '';
  const previousSync = useRef('');
  useEffect(() => {
    const previous = previousSync.current;
    previousSync.current = syncKey;
    if (!previous || !serverSync) return undefined;
    const previousStatus = previous.slice(previous.indexOf(':') + 1);
    if (!ACTIVE_SYNC.has(previousStatus) || !TERMINAL_SYNC.has(serverSync.status)) return undefined;
    let cancelled = false;
    getUgcOperationsHistory(operationQuery(params)).then((runs) => {
      if (cancelled || !runs || !runs.success) return;
      setHistory(runs.data.history || []);
      setHistoryError('');
    });
    if (serverSync.status === 'completed' && operationAccount?.accountId && typeof getUgcAnalyticsAccount === 'function') {
      getUgcAnalyticsAccount(operationAccount.accountId, {});
    }
    return () => { cancelled = true; };
  }, [syncKey, serverSync, operationAccount?.accountId, params]);
  useEffect(() => {
    if (!operationActive) return undefined;
    let attempts = 0;
    const timer = setInterval(() => {
      attempts += 1;
      if (attempts > 20) {
        clearInterval(timer);
        return;
      }
      const query = operationQuery(params);
      const jobs = [getUgcOperationsOverview(query), getUgcOperationsHistory(query)];
      if (progress?.requestKey) jobs.push(getUgcOperationProgress(progress.requestKey));
      Promise.all(jobs).then((results) => {
        const [accounts, runs, progressed] = results;
        if (accounts && accounts.success) setOverview(accounts.data);
        if (runs && runs.success) {
          setHistory(runs.data.history || []);
          setHistoryError('');
        }
        if (progressed && progressed.success) {
          setProgress((current) => ({ ...(current || {}), ...progressed.data, requestKey: current?.requestKey || progressed.data.requestKey }));
        }
      });
    }, 5000);
    return () => clearInterval(timer);
  }, [operationActive, progress?.requestKey, params]);
  const anyAvailable = OPERATIONS.some(([key]) => actionState(operationAccount, key, operationActive).available);
  const executionLabel = operationActive
    ? statusLabel(serverActive ? serverSync.status : (progress?.status || 'pending'))
    : (error || (loading && !overview)
      ? 'Status unavailable'
      : (anyAvailable ? 'Local execution available' : (ACCESS_LABELS[accessCode] || (localReady ? 'Account execution restricted' : 'Execution disabled'))));
  const disabledOperations = OPERATIONS
    .map(([key, label]) => ({ key, label, state: actionState(operationAccount, key, operationActive) }))
    .filter((item) => !item.state.available);

  const setOperatorAccess = workspace ? workspace.setOperatorAccess : null;
  useEffect(() => {
    if (!setOperatorAccess) return undefined;
    setOperatorAccess(overview ? {
      ...(overview.access || {}),
      accountCode: accessBlocked ? operationAccount.authorization.code : (operationAccount ? 'available' : null),
      accountReason: accessBlocked ? operationAccount.authorization.reason : null,
    } : null);
    return () => setOperatorAccess(null);
  }, [setOperatorAccess, overview, operationAccount, accessBlocked]);

  return (
    <div className="sync">
      <header className="sync-header">
        <div>
          <p className="sync-eyebrow">Operations / Control center</p>
          <h1>Synchronization<span className="sync-period">.</span></h1>
          <p>Monitor provider connections, account collection and execution history.</p>
        </div>
        <p className={`sync-status is-${error ? 'error' : (operationActive || (localReady && anyAvailable) ? 'pending' : 'muted')}`}>
          <span />
          {executionLabel}
        </p>
      </header>
      {loading && !overview ? <p className="sync-loading" role="status">Loading synchronization status</p> : null}
      {error ? <ErrorState message={error} /> : null}
      {overview ? (
        <section className="sync-metrics" aria-label="Synchronization totals">
          {[
            ['Tracked accounts', overview.totals.trackedAccounts],
            ['Awaiting verification', overview.totals.awaitingVerification],
            ['Analytics available', overview.totals.analyticsAvailable],
            ['Sync records', overview.totals.synchronizationRows],
          ].map(([label, value]) => (
            <article key={label}>
              <h2>{label}</h2>
              <p>{formatNumber(value)}</p>
            </article>
          ))}
        </section>
      ) : null}
      <div className="sync-operations-grid">
        <section className="sync-panel" aria-label="Account control">
          <header className="sync-panel-head">
            <h2>Account control</h2>
            {accounts.length > 1 ? (
              <label>
                <span className="sync-sr">Selected account</span>
                <select value={operationAccount?.accountId || ''} onChange={(event) => setSelectedId(event.target.value)}>
                  {accounts.map((account) => (
                    <option key={account.accountId} value={account.accountId}>{account.handle || account.creatorName || account.accountId}</option>
                  ))}
                </select>
              </label>
            ) : null}
          </header>
          {operationAccount ? (
            <>
              <div className="sync-identity">
                <PlatformMark platform={operationAccount.platform} />
                <div>
                  <p className="sync-name">{operationAccount.creatorName || 'Tracked account'}</p>
                  <p className="sync-handle">{operationAccount.handle || 'No username is stored'}</p>
                  <p>{operationAccount.verified ? 'GuideXpert identity verified' : 'GuideXpert identity is not verified'}</p>
                </div>
              </div>
              <dl className="sync-facts">
                <div><dt>{audience.label}</dt><dd>{audience.value}</dd></div>
                <div><dt>Collected content</dt><dd>{collectionFact(operationAccount)}</dd></div>
                <div><dt>Last synchronization</dt><dd>{successAt ? formatTimestamp(successAt) : 'No completed synchronization'}</dd></div>
              </dl>
              <p className="sync-meta">Last observation {formatTimestamp(operationAccount.latestObservedAt)}. This time is separate from the synchronization record.</p>
              <div className="sync-manual" aria-label="Automatic collection">
                <h3>Automatic collection</h3>
                {operationAccount.handle && operationAccount.handle.startsWith('fixture') ? <p>Fixture schedule observation. This is not live production execution.</p> : null}
                <p>{automatic.detail}</p>
                <dl className="sync-facts">
                  <div><dt>State</dt><dd>{automatic.state}</dd></div>
                  <div><dt>Schedule</dt><dd>6:00 AM and 4:00 PM IST</dd></div>
                  <div><dt>Latest posts per run</dt><dd>{automatic.items}</dd></div>
                  <div><dt>Next scheduled</dt><dd>{automatic.next}</dd></div>
                  <div><dt>Last attempted</dt><dd>{automatic.attempted}</dd></div>
                  <div><dt>Last successful</dt><dd>{automatic.success}</dd></div>
                </dl>
                <p className="sync-meta">{automatic.reason}</p>
                <div className="sync-actions">
                  <button
                    type="button"
                    disabled={automatic.pauseDisabled}
                    onClick={() => {
                      if (automatic.pauseDisabled || !operationAccount.schedule) return;
                      const current = operationAccount.schedule.automatic;
                      putUgcAutomationAccount(
                        operationAccount.accountId,
                        current === 'disabled' ? { enabled: true, paused: false } : { paused: current !== 'paused' },
                      ).then(() => setRevision((value) => value + 1));
                    }}
                  >{automatic.pauseLabel}</button>
                </div>
              </div>
              {attempt && attempt.status && attempt.status !== 'completed' ? (
                <p className="sync-meta">Latest attempt {statusLabel(attempt.status)}{attempt.completedAt ? ` ${formatTimestamp(attempt.completedAt)}` : ''}.</p>
              ) : null}
              {blockingReason ? <p className="sync-meta">{blockingReason}</p> : null}
            </>
          ) : (
            <p>{overview ? 'No tracked account matches these filters.' : 'Account details appear after the operations response loads.'}</p>
          )}
          <div className="sync-manual">
            <h3>Manual operations</h3>
            <p id="sync-disabled-reason">{operationActive
              ? 'A synchronization is already active for this account.'
              : (anyAvailable
                ? 'Confirm an operation before it is sent.'
                : (blockingReason || accessReason))}</p>
            {operationAccount?.financialDetails === 'withheld' ? (
              <p className="sync-meta">Financial amounts stay withheld for this administrator. That does not disable any operation.</p>
            ) : null}
            <div className="sync-actions">
              {OPERATIONS.map(([key, label]) => {
                const state = actionState(operationAccount, key, operationActive);
                return (
                  <button
                    key={key}
                    type="button"
                    disabled={!state.available}
                    aria-describedby="sync-disabled-reason"
                    onClick={() => { if (state.available) setPending({ key, label, account: operationAccount }); }}
                  >{label}</button>
                );
              })}
            </div>
            {disabledOperations.length ? (
              <details className="sync-disclosure">
                <summary>Operation availability details</summary>
                <ul>
                  {disabledOperations.map((item) => <li key={item.key}><strong>{item.label}.</strong> {item.state.reason}</li>)}
                </ul>
              </details>
            ) : null}
            {notice ? <p>{notice}</p> : null}
            {liveOperation ? (
              <p className={liveOperation.active ? 'sync-running' : undefined} role="status">{liveOperation.text}</p>
            ) : null}
          </div>
        </section>
        <section className="sync-panel" aria-label="YouTube data policy">
          <header className="sync-panel-head">
            <PlatformMark platform="youtube" />
            <h2>YouTube data policy</h2>
          </header>
          {policy ? (
            <>
              <dl className="sync-policy">
                {POLICY_ROWS.map(([key, label, labels]) => {
                  const row = policyRow(policy, key, labels);
                  return (
                    <div key={key}>
                      <dt>{label}</dt>
                      <dd className={`is-${row.tone}`}><span />{row.text}</dd>
                    </div>
                  );
                })}
              </dl>
              <p className="sync-meta">Remaining project quota is not confirmed. This notice does not add a new observation, and it is not a compliance certification.</p>
            </>
          ) : <p>{loading ? 'Loading provider policy.' : 'YouTube policy was not returned.'}</p>}
        </section>
      </div>
      {pending ? (
        <div className="sync-dialog" role="dialog" aria-modal="true" aria-labelledby="operation-confirm-title">
          <div>
            <h2 id="operation-confirm-title">Confirm {pending.label}</h2>
            <p>This sends one request for {pending.account.handle || pending.account.creatorName || 'the selected account'}. It does not repeat automatically and it does not approve a later synchronization.</p>
            <div className="sync-actions">
              <button type="button" onClick={() => setPending(null)}>Cancel</button>
              <button type="button" onClick={confirmOperation}>Confirm operation</button>
            </div>
          </div>
        </div>
      ) : null}
      {overview ? (
        <section className="sync-panel" aria-label="Tracked accounts">
          <header className="sync-panel-head">
            <h2>Tracked accounts</h2>
            <p>{formatNumber(accounts.length)} shown</p>
          </header>
          <form className="sync-filters" onSubmit={apply}>
            <label>Platform
              <select value={draft.platform} onChange={(event) => setDraft({ ...draft, platform: event.target.value })}>
                <option value="">All</option>
                <option value="instagram">Instagram</option>
                <option value="youtube">YouTube</option>
              </select>
            </label>
            <label>Creator id
              <input value={draft.creatorId} onChange={(event) => setDraft({ ...draft, creatorId: event.target.value })} placeholder="Creator id" />
            </label>
            <label>Account id
              <input value={draft.accountId} onChange={(event) => setDraft({ ...draft, accountId: event.target.value })} placeholder="Account id" />
            </label>
            <label>Status
              <select value={draft.status} onChange={(event) => setDraft({ ...draft, status: event.target.value })}>
                <option value="">Any</option>
                {Object.entries(STATE_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            </label>
            <fieldset className="sync-range">
              <legend>Observation range</legend>
              <label>From
                <input type="date" value={draft.from.slice(0, 10)} onChange={(event) => setDraft({ ...draft, from: event.target.value ? `${event.target.value}T00:00:00.000Z` : '' })} />
              </label>
              <label>To
                <input type="date" value={draft.to.slice(0, 10)} onChange={(event) => setDraft({ ...draft, to: event.target.value ? `${event.target.value}T23:59:59.999Z` : '' })} />
              </label>
            </fieldset>
            <button type="submit">Apply filters</button>
          </form>
          {accounts.length === 0 ? <p>No accounts match these filters.</p> : (
            <div className="sync-table-wrap">
              <table className="sync-table">
                <thead>
                  <tr>
                    <th>Account</th><th>Collection</th><th>Identity</th><th>Last observation</th><th>Execution</th><th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {accounts.map((account) => {
                    const open = expandedId === account.accountId;
                    return (
                      <tr key={account.accountId} className={open ? 'is-open' : undefined}>
                        <th scope="row" data-label="Account">
                          <span className="sync-account">
                            <PlatformMark platform={account.platform} />
                            <span>
                              <strong>{account.creatorName || account.creatorId}</strong>
                              <em>{account.handle || 'No username'}</em>
                            </span>
                          </span>
                        </th>
                        <td data-label="Collection">
                          <strong>{STATE_LABELS[account.state] || account.state}</strong>
                          <em>{collectionFact(account)}</em>
                        </td>
                        <td data-label="Identity">{account.verified ? 'GuideXpert verified' : 'Awaiting verification'}</td>
                        <td data-label="Last observation">{formatTimestamp(account.latestObservedAt)}</td>
                        <td data-label="Execution">
                          <strong>{account.synchronization ? statusLabel(account.synchronization.status) : 'No execution'}</strong>
                          <em>{account.synchronization?.scope ? (SCOPE_LABELS[account.synchronization.scope] || account.synchronization.scope) : sourceText(account.observationSource)}</em>
                        </td>
                        <td data-label="Action">
                          <button type="button" aria-expanded={open} onClick={() => setExpandedId(open ? '' : account.accountId)}>Details</button>
                          {open ? (
                            <dl className="sync-expand">
                              <div><dt>Source</dt><dd>{sourceText(account.observationSource)}</dd></div>
                              <div><dt>Policy</dt><dd>{account.policy ? (account.policy.enabled ? 'Policy enabled' : 'Policy disabled') : 'No policy'}</dd></div>
                              <div><dt>Next refresh</dt><dd>{account.policy && account.policy.nextEligibleAt ? formatTimestamp(account.policy.nextEligibleAt) : 'Not scheduled'}</dd></div>
                              <div><dt>Manual sync</dt><dd>{account.manualSynchronization?.available ? 'Confirmation required' : `Unavailable. ${account.manualSynchronization?.reason || 'This account is not eligible.'}`}</dd></div>
                              <div><dt>Financial</dt><dd>{account.financialDetails === 'visible' ? 'Financial access granted' : 'Financial details withheld'}</dd></div>
                              <div><dt>Blockers</dt><dd>{(account.blockers || []).join(' ') || 'None reported'}</dd></div>
                              <div><dt>Account id</dt><dd>{account.accountId}</dd></div>
                            </dl>
                          ) : null}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      ) : null}
      <section className="sync-panel" aria-label="Execution history">
        <header className="sync-panel-head"><h2>Execution history</h2></header>
        {historyError ? <p role="alert">{historyError}</p> : null}
        {!historyError && history.length === 0 ? <p>No operational synchronization history is stored.</p> : null}
        {overview?.historyNote && overview.historyNote !== 'No operational synchronization history is stored.' ? <p className="sync-meta">{overview.historyNote}</p> : null}
        {history.length > 0 ? (
          <ol className="sync-history">
            {history.map((row) => (
              <li key={row.id}>
                <div>
                  <strong>{SCOPE_LABELS[row.scope] || row.scope || 'Synchronization'}</strong>
                  <span>{row.platform || 'Unknown platform'}{row.handle ? ` · ${row.handle}` : ''}{row.source ? ` · ${sourceText(row.source)}` : ''}</span>
                </div>
                  <p><b data-status={row.status || 'recorded'}>{statusLabel(row.status)}</b>{row.error && row.error.code ? <small>{row.error.code}</small> : null}<time>{row.completedAt ? formatTimestamp(row.completedAt) : 'Time not stored'}</time></p>
              </li>
            ))}
          </ol>
        ) : null}
      </section>
    </div>
  );
}

export default function UgcOperationsPage() {
  const location = useLocation();
  return location.pathname.endsWith('/settings') ? <ProviderSettingsPage /> : <SyncCenterPage />;
}

export function ProviderSettingsPage() {
  const [readiness, setReadiness] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    getUgcProviderReadiness(undefined, { signal: controller.signal }).then((result) => {
      if (result.aborted) return;
      if (!result.success) {
        setError(result.message || 'Provider readiness could not be loaded.');
        return;
      }
      setReadiness(result.data);
    });
    return () => controller.abort();
  }, []);

  const liveAvailable = readiness?.liveExecution?.available === true;
  const balanceStatus = readiness?.gates?.freeCredit?.status || 'unavailable';
  const youtubeQuotaStatus = readiness?.gates?.youtubeQuota?.status || 'blocked';
  const youtubePolicy = readiness?.youtube?.policy || {};
  const geminiEnabled = readiness?.gemini?.classificationEnabled === true;
  const geminiRetry = readiness?.gemini?.retryAvailable === true;

  return (
    <div className="ops">
      <OpsPageHeader
        eyebrow="System configuration"
        title="Provider control center"
        description="Monitor integration readiness and what is running. Spend is shown for information and never blocks work."
        meta={<p className="ops-chip is-muted">Read-only</p>}
      />

      <OpsAlert message={error} />
      {!readiness && !error ? <OpsLoading label="Loading provider readiness" /> : null}

      {readiness ? (
        <>
          <section className="ops-execution" aria-label="Live execution status">
            <div className="ops-execution-lead">
              <div className="ops-execution-mark" aria-hidden="true"><LockIcon size={16} /></div>
              <div>
                <h2>{liveAvailable ? 'Live execution enabled' : 'Live execution disabled'}</h2>
                <p>{readiness.liveExecution?.reason || 'Provider execution depends on the server activation flags.'}</p>
              </div>
            </div>
            <p className="ops-execution-meta">Read-only</p>
          </section>

          <ClassificationPanel />

          <section aria-label="Integrations">
            <div className="ops-surface-head" style={{ marginBottom: 10 }}>
              <h2>Integrations</h2>
              <p>Credentials and what is running on this server</p>
            </div>
            <div className="ops-providers">
              <article className="ops-provider">
                <div className="ops-provider-head">
                  <div className="ops-provider-id">
                    <div className="ops-provider-mark is-instagram" aria-hidden="true"><LuInstagram size={16} /></div>
                    <h3>Instagram</h3>
                  </div>
                  <span className={`ops-badge ${readiness.instagram?.configured ? 'is-configured' : 'is-disabled'}`}>
                    {readiness.instagram?.configured ? 'Configured' : 'Not configured'}
                  </span>
                </div>
                <OpsRows rows={[
                  {
                    label: 'Execution',
                    value: readiness.instagram?.executionAvailable ? 'Available' : 'Unavailable',
                    tone: readiness.instagram?.executionAvailable ? 'ok' : 'muted',
                  },
                  {
                    label: 'Provider balance',
                    value: readiness.instagram?.freeCreditVerified ? 'Read from the provider' : 'Unavailable',
                    tone: 'muted',
                  },
                  {
                    label: 'Unresolved charges',
                    value: readiness.instagram?.unknownChargeCount
                      ? `${formatNumber(readiness.instagram.unknownChargeCount)} listed for reconciliation. They do not block work.`
                      : 'None recorded',
                    tone: 'muted',
                  },
                ]}
                />
                <div className="ops-provider-limit">
                  <strong>Collection</strong>
                  {readiness.instagram?.executionAvailable
                    ? 'Collection runs automatically. No spending limit applies.'
                    : 'Execution is unavailable on this runtime. See the activation status above.'}
                </div>
                <OpsTechnicalDetails>
                  <ul>
                    <li>Provider: {readiness.instagram?.provider || 'instagram'}</li>
                    <li>Unresolved charge count: {formatNumber(readiness.instagram?.unknownChargeCount || 0)}</li>
                    <li>Spend is recorded for information. It never limits collection.</li>
                  </ul>
                </OpsTechnicalDetails>
              </article>

              <article className="ops-provider">
                <div className="ops-provider-head">
                  <div className="ops-provider-id">
                    <div className="ops-provider-mark is-youtube" aria-hidden="true"><LuYoutube size={16} /></div>
                    <h3>YouTube</h3>
                  </div>
                  <span className={`ops-badge ${readiness.youtube?.configured ? 'is-configured' : 'is-disabled'}`}>
                    {readiness.youtube?.configured ? 'Configured' : 'Not configured'}
                  </span>
                </div>
                <OpsRows rows={[
                  {
                    label: 'Execution',
                    value: readiness.youtube?.executionAvailable ? 'Available' : 'Unavailable',
                    tone: readiness.youtube?.executionAvailable ? 'ok' : 'muted',
                  },
                  {
                    label: 'API connectivity',
                    value: youtubePolicy.apiConnectivity === 'verified'
                      ? 'Verified'
                      : 'Not recorded',
                    tone: youtubePolicy.apiConnectivity === 'verified' ? 'ok' : 'muted',
                  },
                  {
                    label: 'Live ingestion',
                    value: youtubePolicy.liveIngestion === 'pending' ? 'Pending' : (youtubePolicy.liveIngestion || 'Unavailable'),
                    tone: 'warning',
                  },
                  {
                    label: 'Derived analytics',
                    value: youtubePolicy.derivedAnalytics === 'approved' ? 'Approved' : 'Approval pending',
                    tone: youtubePolicy.derivedAnalytics === 'approved' ? 'ok' : 'warning',
                  },
                  {
                    label: 'Extended retention',
                    value: youtubePolicy.extendedRetention === 'approved' ? 'Approved' : 'Approval pending',
                    tone: youtubePolicy.extendedRetention === 'approved' ? 'ok' : 'warning',
                  },
                  {
                    label: 'Project quota',
                    value: readiness.youtube?.quotaVerified || youtubePolicy.remainingQuota === 'verified'
                      ? 'Confirmed'
                      : 'Not confirmed',
                    tone: 'muted',
                  },
                ]}
                />
                <div className="ops-provider-limit">
                  <strong>Primary restriction</strong>
                  Execution unavailable. Production synchronization stays disabled.
                </div>
                <OpsTechnicalDetails>
                  <ul>
                    <li>Provider: {readiness.youtube?.provider || 'youtube-data-api-v3'}</li>
                    <li>
                      {youtubePolicy.apiConnectivity === 'verified'
                        ? 'API connectivity verified for the completed one-shot check.'
                        : 'API connectivity is not recorded.'}
                    </li>
                    <li>Live ingestion is pending. No new observation was stored.</li>
                    <li>Remaining project quota is not confirmed.</li>
                  </ul>
                </OpsTechnicalDetails>
              </article>

              <article className="ops-provider">
                <div className="ops-provider-head">
                  <div className="ops-provider-id">
                    <div className="ops-provider-mark is-gemini" aria-hidden="true"><SparkIcon size={16} /></div>
                    <h3>Gemini</h3>
                  </div>
                  <span className={`ops-badge ${geminiEnabled ? 'is-ok' : 'is-disabled'}`}>
                    {geminiEnabled ? 'Enabled' : 'Disabled'}
                  </span>
                </div>
                <OpsRows rows={[
                  {
                    label: 'Classification',
                    value: geminiEnabled ? 'Enabled' : 'Classification disabled',
                    tone: geminiEnabled ? 'ok' : 'muted',
                  },
                  {
                    label: 'Live classification',
                    value: readiness.gemini?.previousHttpStatus === 503
                      ? 'The previous text check returned HTTP 503.'
                      : 'No successful live classification is recorded.',
                    tone: readiness.gemini?.previousHttpStatus === 503 ? 'warning' : 'muted',
                  },
                  {
                    label: 'Retry',
                    value: geminiRetry ? 'Available' : 'No retry is available.',
                    tone: geminiRetry ? 'ok' : 'muted',
                  },
                ]}
                />
                <div className="ops-provider-limit">
                  <strong>Primary restriction</strong>
                  {geminiEnabled
                    ? 'Classification remains subject to YouTube derived-use approval.'
                    : 'Classification disabled for this workspace.'}
                </div>
                <OpsTechnicalDetails>
                  <ul>
                    <li>Lock status: {readiness.gemini?.lockStatus || 'unavailable'}</li>
                    {readiness.gemini?.previousHttpStatus != null ? (
                      <li>Previous HTTP status: {readiness.gemini.previousHttpStatus}</li>
                    ) : null}
                    <li>This page does not run model requests.</li>
                  </ul>
                </OpsTechnicalDetails>
              </article>
            </div>
          </section>

          <div className="ops-grid-equal">
            <OpsSurface title="Execution status">
              <OpsRows rows={[
                {
                  label: 'Production execution',
                  value: liveAvailable ? 'Enabled' : 'Disabled',
                  tone: liveAvailable ? 'ok' : 'muted',
                },
                {
                  label: 'Provider balance',
                  value: balanceStatus === 'verified' ? 'Read' : 'Unavailable',
                  tone: 'muted',
                },
                {
                  label: 'YouTube quota gate',
                  value: youtubeQuotaStatus === 'blocked' ? 'Blocked' : youtubeQuotaStatus,
                  tone: youtubeQuotaStatus === 'blocked' ? 'warning' : 'ok',
                },
                {
                  label: 'Automatic collection',
                  value: 'Daily at 6:00 AM and 4:00 PM IST',
                  tone: 'muted',
                },
                {
                  label: 'Classification worker',
                  value: 'Every 5 minutes',
                  tone: 'muted',
                },
              ]}
              />
              <p style={{ marginTop: 12 }}>Switches, pause and emergency stop are in <Link to="/ugc/admin/automation">Automation settings</Link>.</p>
              <OpsTechnicalDetails summary="Notes">
                <ul>
                  <li>Provider balance: {readiness.gates?.freeCredit?.reason || 'Status unavailable.'}</li>
                  <li>YouTube quota gate: {readiness.gates?.youtubeQuota?.reason || 'Status unavailable.'}</li>
                  <li>Watcher handover and environment activation remain server-controlled.</li>
                </ul>
              </OpsTechnicalDetails>
            </OpsSurface>

            <OpsSurface title="Collection options" meta="Chosen per influencer">
              <OpsRows rows={[
                { label: 'Latest 5 posts', value: 'Automatic, twice a day', tone: 'ok' },
                { label: 'All historical posts', value: 'You confirm the scope. Batches with checkpoints.', tone: 'muted' },
                { label: 'Register only', value: 'No collection', tone: 'muted' },
                { label: 'Genre classification', value: 'New posts automatically. Historical posts when chosen.', tone: 'muted' },
              ]}
              />
            </OpsSurface>
          </div>

          <OpsSurface title="Financial monitoring">
            <div className="ops-method">
              <p>
                Provider spend, request counts, cost per post and unresolved charges are shown for information. They never limit, delay or block collection or classification.
              </p>
              <p>
                Financial details: {readiness.financialDetails === 'withheld' ? 'withheld on this page' : readiness.financialDetails}.
                Amounts appear in <Link to="/ugc/admin/automation">Automation settings</Link> for administrators with financial access.
              </p>
            </div>
            <OpsTechnicalDetails summary="Notes">
              <ul>
                <li>Unresolved charges are provider requests whose outcome was not confirmed. They are listed so they can be reconciled with the invoice.</li>
                <li>This page does not edit secrets or start a provider.</li>
              </ul>
            </OpsTechnicalDetails>
          </OpsSurface>
        </>
      ) : null}
    </div>
  );
}
