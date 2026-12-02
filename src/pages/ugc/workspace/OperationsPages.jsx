import { useEffect, useState } from 'react';
import { useLocation, useSearchParams } from 'react-router-dom';
import { getUgcOperationsHistory, getUgcOperationsOverview, getUgcOperationProgress, getUgcProviderReadiness, postUgcOperation } from '../../../utils/adminApi';
import { formatNumber, formatTimestamp } from '../analytics/format';
import { ErrorState } from '../analytics/ui';
import YouTubePolicyNotice from '../analytics/YouTubePolicyNotice';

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

function actionState(account, key) {
  const action = account && account.actions && account.actions[key];
  if (action && action.available === true) return action;
  const reason = (action && action.reason)
    || account?.manualSynchronization?.reason
    || account?.authorization?.reason
    || 'The operations response did not authorize this action.';
  return { available: false, reason };
}

function sourceText(source) {
  if (source === 'stored_observation_without_sync_history') return 'Stored observation. Not a synchronization run.';
  if (source === 'operational_synchronization') return 'Operational synchronization';
  return 'No observation';
}

export function SyncCenterPage() {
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
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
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
      setLoading(false);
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
  }, [params]);

  function apply(event) {
    event.preventDefault();
    const next = new URLSearchParams();
    Object.entries(draft).forEach(([key, value]) => { if (value) next.set(key, value); });
    setParams(next);
  }

  const accounts = overview && overview.accounts || [];
  const operationAccount = accounts.find((account) => account.platform === 'instagram')
    || accounts.find((account) => account.actions)
    || accounts[0]
    || null;
  const localReady = overview?.localExecution?.available === true;
  const statusMessage = error
    ? 'The synchronization service did not return an operational status. The controls below stay unavailable until that response succeeds.'
    : (loading && !overview
      ? 'Loading synchronization status.'
      : (localReady
        ? 'Local execution is available for an authorized account. Production synchronization stays disabled.'
        : (overview?.localExecution?.reason
          || (overview
            ? 'The operations response did not include an execution status. Refresh and synchronization stay unavailable.'
            : 'Synchronization status has not loaded.'))));

  useEffect(() => {
    if (!progress || !progress.requestKey || progress.polled || progress.status === 'completed' || progress.status === 'failed') return undefined;
    const timer = setTimeout(() => {
      getUgcOperationProgress(progress.requestKey).then((result) => {
        if (result && result.success) setProgress({ ...result.data, requestKey: progress.requestKey, polled: true });
        else setProgress({ ...progress, polled: true });
      });
    }, 50);
    return () => clearTimeout(timer);
  }, [progress]);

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

  return (
    <div className="ugc-page ugc-ops">
      <header>
        <p className="ugc-kicker">Operations</p>
        <h1>Synchronization</h1>
        <p>{statusMessage}</p>
        <p>YouTube live ingestion is still pending.</p>
      </header>
      {operationAccount ? (
        <section className="ugc-panel" aria-label="Selected account">
          <h2>{operationAccount.handle || operationAccount.creatorName || 'Tracked account'}</h2>
          <p>{operationAccount.platform} · {operationAccount.verified ? 'Verified identity' : 'Identity is not verified'}</p>
          <p>{operationAccount.followers == null ? 'No follower count is stored for this account.' : `${formatNumber(operationAccount.followers)} stored followers`}</p>
          <p>Last observation {formatTimestamp(operationAccount.latestObservedAt)}. {operationAccount.synchronization?.status === 'completed' ? `Last synchronization completed ${formatTimestamp(operationAccount.synchronization.completedAt)}.` : 'No completed synchronization is stored for this account.'}</p>
          <p>{operationAccount.authorization?.active ? 'An execution authorization is active for this account.' : `Authorization unavailable. ${operationAccount.authorization?.reason || operationAccount.manualSynchronization?.reason || 'This account is not eligible.'}`}</p>
        </section>
      ) : null}
      <section className="ugc-panel" aria-label="Manual synchronization">
        <h2>Manual operations</h2>
        <p id="sync-disabled-reason">{localReady ? 'Confirm an operation before it is sent. A browser value cannot change the financial limits.' : 'No operation can be sent until the server marks one available. A browser value cannot change that decision.'}</p>
        <div className="ugc-ops-actions">
          {OPERATIONS.map(([key, label]) => {
            const state = actionState(operationAccount, key);
            return (
              <button
                key={key}
                className="ugc-btn"
                type="button"
                disabled={!state.available}
                aria-describedby="sync-disabled-reason"
                onClick={() => { if (state.available) setPending({ key, label, account: operationAccount }); }}
              >{label}</button>
            );
          })}
        </div>
        <ul>
          {OPERATIONS.map(([key, label]) => {
            const state = actionState(operationAccount, key);
            if (state.available) return null;
            return <li key={key}>{label} is unavailable. {state.reason}</li>;
          })}
        </ul>
        {notice ? <p role="status">{notice}</p> : null}
        {progress ? (
          <p>Operation {progress.status || 'accepted'}. {progress.completedAt ? `Completed ${formatTimestamp(progress.completedAt)}.` : 'Waiting for the dispatcher.'}</p>
        ) : null}
      </section>
      {pending ? (
        <div role="dialog" aria-modal="true" aria-labelledby="operation-confirm-title">
          <h2 id="operation-confirm-title">Confirm {pending.label}</h2>
          <p>This sends one request for {pending.account.handle || pending.account.creatorName || 'the selected account'}. It does not repeat automatically and it does not approve a later synchronization.</p>
          <div className="ugc-ops-actions">
            <button type="button" onClick={() => setPending(null)}>Cancel</button>
            <button type="button" className="ugc-btn" onClick={confirmOperation}>Confirm operation</button>
          </div>
        </div>
      ) : null}
      <YouTubePolicyNotice policy={policy} />
      <form className="ugc-panel ugc-ops-filters" onSubmit={apply}>
        <label>Platform
          <select value={draft.platform} onChange={(event) => setDraft({ ...draft, platform: event.target.value })}>
            <option value="">All</option>
            <option value="instagram">Instagram</option>
            <option value="youtube">YouTube</option>
          </select>
        </label>
        <label>Creator id<input value={draft.creatorId} onChange={(event) => setDraft({ ...draft, creatorId: event.target.value })} /></label>
        <label>Account id<input value={draft.accountId} onChange={(event) => setDraft({ ...draft, accountId: event.target.value })} /></label>
        <label>Status
          <select value={draft.status} onChange={(event) => setDraft({ ...draft, status: event.target.value })}>
            <option value="">Any</option>
            {Object.entries(STATE_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
        <label>From<input type="date" value={draft.from.slice(0, 10)} onChange={(event) => setDraft({ ...draft, from: event.target.value ? `${event.target.value}T00:00:00.000Z` : '' })} /></label>
        <label>To<input type="date" value={draft.to.slice(0, 10)} onChange={(event) => setDraft({ ...draft, to: event.target.value ? `${event.target.value}T23:59:59.999Z` : '' })} /></label>
        <button className="ugc-btn" type="submit">Apply filters</button>
      </form>
      {loading ? <div className="ugc-panel" role="status">Loading synchronization status</div> : null}
      {error ? <ErrorState message={error} /> : null}
      {overview ? (
        <>
          <section className="ugc-ops-metrics" aria-label="Synchronization totals">
            <article className="ugc-panel"><h2>Tracked accounts</h2><p>{formatNumber(overview.totals.trackedAccounts)}</p></article>
            <article className="ugc-panel"><h2>Awaiting verification</h2><p>{formatNumber(overview.totals.awaitingVerification)}</p></article>
            <article className="ugc-panel"><h2>Analytics available</h2><p>{formatNumber(overview.totals.analyticsAvailable)}</p></article>
            <article className="ugc-panel"><h2>Synchronization rows</h2><p>{formatNumber(overview.totals.synchronizationRows)}</p></article>
          </section>
          <p className="ugc-ops-note">{overview.historyNote}</p>
          <section className="ugc-panel">
            <h2>Accounts</h2>
            {overview.accounts.length === 0 ? <p>No accounts match these filters.</p> : (
              <div className="ugc-compare-scroll">
                <table className="ugc-compare-table">
                  <thead>
                    <tr>
                      <th>Account</th><th>State</th><th>Identity</th><th>Latest observation</th><th>Source</th><th>Collected</th><th>Execution</th><th>Policy</th><th>Next refresh</th><th>Manual sync</th><th>Financial</th><th>Blockers</th>
                    </tr>
                  </thead>
                  <tbody>
                    {overview.accounts.map((account) => (
                      <tr key={account.accountId}>
                        <th scope="row">{account.creatorName || account.creatorId} · {account.platform}{account.handle ? ` · ${account.handle}` : ''}</th>
                        <td>{STATE_LABELS[account.state] || account.state}</td>
                        <td>{account.verified ? 'Verified' : 'Awaiting verification'}</td>
                        <td>{formatTimestamp(account.latestObservedAt)}</td>
                        <td>{sourceText(account.observationSource)}</td>
                        <td>{formatNumber(account.collectedCount)}{account.providerReportedContentCount != null ? ` of ${formatNumber(account.providerReportedContentCount)} reported` : ''}</td>
                        <td>{account.synchronization ? `${account.synchronization.status} · ${account.synchronization.scope}` : 'No execution'}</td>
                        <td>{account.policy ? (account.policy.enabled ? 'Policy enabled' : 'Policy disabled') : 'No policy'}</td>
                        <td>{account.policy && account.policy.nextEligibleAt ? formatTimestamp(account.policy.nextEligibleAt) : 'Not scheduled'}</td>
                        <td>{account.manualSynchronization?.available ? 'Confirmation required' : `Unavailable. ${account.manualSynchronization?.reason || 'This account is not eligible.'}`}</td>
                        <td>{account.financialDetails === 'visible' ? 'Financial access granted' : 'Financial details withheld'}</td>
                        <td>{(account.blockers || []).join(' ')}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
          <section className="ugc-panel">
            <h2>Synchronization history</h2>
            {historyError ? <p role="alert">{historyError}</p> : null}
            {!historyError && history.length === 0 ? <p>No operational synchronization history is stored.</p> : null}
            {history.length > 0 ? (
              <ul>{history.map((row) => <li key={row.id}>{row.platform} · {row.status} · {row.scope}{row.completedAt ? ` · ${formatTimestamp(row.completedAt)}` : ''}</li>)}</ul>
            ) : null}
          </section>
        </>
      ) : null}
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

  return (
    <div className="ugc-page ugc-ops">
      <header>
        <p className="ugc-kicker">Operations</p>
        <h1>Provider readiness</h1>
            <p>These values are read from the server. This page does not edit secrets or start a provider.</p>
            <p>Automatic synchronization is prepared and not activated.</p>
            <p>Server-side limits cover each operation, each account day, provider exposure, monthly included credit, concurrent runs, and a remaining-credit buffer. Balances stay withheld on this page.</p>
      </header>
      {error ? <ErrorState message={error} /> : null}
      {!readiness && !error ? <div className="ugc-panel" role="status">Loading provider readiness</div> : null}
      {readiness ? (
        <section className="ugc-ops-metrics">
          <article className="ugc-panel">
            <h2>Instagram</h2>
            <p>{readiness.instagram.configured ? 'Provider configured' : 'Provider not configured'}</p>
            <p>Execution unavailable.</p>
            <p>Free-credit eligibility has not been verified in this phase.</p>
            <p>{readiness.instagram.unknownChargeBlocked ? 'An unknown provider charge is blocking new execution.' : 'No unknown charge is recorded.'}</p>
          </article>
          <article className="ugc-panel">
            <h2>YouTube</h2>
            <p>{readiness.youtube.configured ? 'Provider configured' : 'Provider not configured'}</p>
            <p>Execution unavailable. Production synchronization stays disabled.</p>
            <p>{readiness.youtube.policy?.apiConnectivity === 'verified' ? 'API connectivity verified for the completed one-shot check.' : 'API connectivity is not recorded.'}</p>
            <p>Live ingestion is pending. No new observation was stored.</p>
            <p>Derived analytics approval is pending. Extended retention approval is pending.</p>
            <p>Remaining project quota is not confirmed.</p>
          </article>
          <article className="ugc-panel">
            <h2>Gemini</h2>
            <p>Classification is disabled.</p>
            <p>{readiness.gemini.previousHttpStatus === 503 ? 'The previous text check returned HTTP 503.' : 'No successful live classification is recorded.'}</p>
            <p>No retry is available.</p>
          </article>
          <article className="ugc-panel">
            <h2>Live execution</h2>
            <p>Disabled.</p>
            <p>{readiness.liveExecution?.reason}</p>
            <p>Free-credit gate: {readiness.gates?.freeCredit?.status || 'blocked'}.</p>
            <p>YouTube quota gate: {readiness.gates?.youtubeQuota?.status || 'blocked'}.</p>
          </article>
        </section>
      ) : null}
      {readiness?.collectionOptions ? (
        <section className="ugc-panel">
          <h2>Collection options</h2>
          <ul>
            {readiness.collectionOptions.map((option) => (
              <li key={option.items}>{option.items} items: {option.available ? 'available under the current cap' : 'unavailable'}. {option.reason || option.note || ''}</li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
