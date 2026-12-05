import { useCallback, useEffect, useState } from 'react';
import { getUgcAutomationOverview, getUgcFinancialSummary, postUgcAutomationAction, putUgcAutomationAccount, putUgcAutomationSettings } from '../../../utils/adminApi';
import { formatNumber, formatTimestamp } from '../analytics/format';
import {
  OpsAlert,
  OpsEmpty,
  OpsLoading,
  OpsPageHeader,
  OpsRows,
  OpsSurface,
  OpsTechnicalDetails,
} from './operationsUi';
import './syncCenter.css';
import './operationsCenter.css';

const STOP_LABELS = {
  emergency_disabled: 'Stopped by the environment emergency pause',
  emergency_stop: 'Emergency stop is on',
  automation_paused: 'Automation is paused',
  automatic_sync_disabled: 'The automatic sync switch is off',
  automatic_classification_disabled: 'The automatic classification switch is off',
};

const HISTORICAL_LABELS = {
  pending: 'Queued',
  running: 'Collecting',
  waiting: 'Waiting for the next batch',
  paused: 'Paused',
  completed: 'Completed',
  failed: 'Failed',
  cancelled: 'Cancelled',
  stopped: 'Stopped',
};

const AUDIT_LABELS = {
  settings_changed: 'Settings changed',
  paused: 'Automation paused',
  resumed: 'Automation resumed',
  emergency_stop: 'Emergency stop turned on',
  emergency_resume: 'Emergency stop turned off',
  account_sync_changed: 'Influencer collection changed',
};

function usd(value) {
  const number = Number(value);
  return Number.isFinite(number) ? `$${number.toFixed(number >= 0.01 ? 4 : 6)}` : 'Unavailable';
}

function words(value) {
  return String(value || '').replace(/_/g, ' ');
}

function time(value, fallback = 'None yet') {
  return value ? formatTimestamp(value) : fallback;
}

function counts(map) {
  const rows = Object.entries(map || {});
  return rows.length ? rows.map(([key, value]) => `${words(key)}: ${formatNumber(value)}`).join(', ') : 'None';
}

function accountState(row) {
  const sync = row.automaticSync || {};
  if (!row.verified) return { text: 'Not verified', tone: 'warning', action: null };
  if (sync.paused) return { text: 'Paused', tone: 'warning', action: { label: 'Resume', body: { paused: false } } };
  if (sync.enabled) return { text: 'On', tone: 'ok', action: { label: 'Pause', body: { paused: true } } };
  return { text: 'Off', tone: 'muted', action: { label: 'Turn on', body: { enabled: true, paused: false } } };
}

function messageFor(result, fallback) {
  if (result && result.message) return result.message;
  if (result && result.data && result.data.code) return words(result.data.code);
  return fallback;
}

export default function AutomationSettingsPage() {
  const [overview, setOverview] = useState(null);
  const [financial, setFinancial] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [reason, setReason] = useState('');
  const [confirming, setConfirming] = useState('');

  const [revision, setRevision] = useState(0);
  const load = useCallback(async () => setRevision((value) => value + 1), []);

  useEffect(() => {
    const controller = new AbortController();
    Promise.all([
      getUgcAutomationOverview(undefined, { signal: controller.signal }),
      getUgcFinancialSummary(undefined, { signal: controller.signal }),
    ]).then(([overviewResult, financialResult]) => {
      if (overviewResult.aborted) return;
      if (!overviewResult.success) {
        setError(overviewResult.message || 'Automation status could not be loaded.');
        return;
      }
      setError('');
      setOverview(overviewResult.data);
      setFinancial(financialResult.success ? { status: 'visible', data: financialResult.data } : { status: financialResult.status === 403 ? 'withheld' : 'unavailable' });
    });
    return () => controller.abort();
  }, [revision]);

  async function run(call, success) {
    setBusy(true);
    setNotice('');
    const result = await call();
    setBusy(false);
    setConfirming('');
    if (!result || !result.success) {
      setNotice(messageFor(result, 'The change was not saved.'));
      return;
    }
    setNotice(success);
    await load();
  }

  if (error && !overview) return <div className="ops"><OpsAlert message={error} /></div>;
  if (!overview) return <div className="ops"><OpsLoading label="Loading automation settings" /></div>;

  const settings = overview.settings || {};
  const effective = overview.effective || {};
  const environment = overview.environment || {};
  const sync = overview.sync || {};
  const schedule = sync.schedule || {};
  const queue = overview.classification?.queue || {};
  const pipeline = overview.classification?.pipeline || {};
  const historical = overview.historical || { active: [], recent: [] };
  const accounts = overview.accounts || { rows: [] };
  const providers = overview.providers || {};
  const paused = settings.paused?.active === true;
  const stopped = settings.emergencyStop?.active === true;
  const stateText = (decision, running) => (decision && decision.ok ? running : (STOP_LABELS[decision && decision.code] || 'Stopped'));

  return (
    <div className="ops">
      <OpsPageHeader
        eyebrow="Operations"
        title="Automation settings"
        description="Instagram posts are collected at 6:00 AM and 4:00 PM IST and classified automatically. Nothing here sets a spending limit."
      />

      <OpsAlert message={error} />
      {notice ? <p className="sync-status is-pending" role="status">{notice}</p> : null}

      <div className="ops-grid-equal">
        <OpsSurface title="Automation status" meta={paused || stopped ? 'Stopped' : 'Running'}>
          <OpsRows rows={[
            { label: 'Automatic sync', value: stateText(effective.sync, 'Running'), tone: effective.sync?.ok ? 'ok' : 'warning' },
            { label: 'Automatic classification', value: stateText(effective.classification, 'Running'), tone: effective.classification?.ok ? 'ok' : 'warning' },
            { label: 'Environment emergency pause', value: environment.emergencyPause ? 'On' : 'Off', tone: environment.emergencyPause ? 'danger' : 'muted' },
            { label: 'AI comparison', value: 'Manual. Runs only when you request it', tone: 'muted' },
          ]}
          />
        </OpsSurface>

        <OpsSurface title="Controls" meta="Needs the manage schedules permission">
          <div className="sync-actions" style={{ marginTop: 0 }}>
            <button
              type="button"
              disabled={busy}
              aria-pressed={settings.automaticSyncEnabled !== false}
              onClick={() => run(() => putUgcAutomationSettings({ automaticSyncEnabled: settings.automaticSyncEnabled === false, reason }), 'Automatic sync setting saved.')}
            >{settings.automaticSyncEnabled === false ? 'Turn automatic sync on' : 'Turn automatic sync off'}</button>
            <button
              type="button"
              disabled={busy}
              aria-pressed={settings.automaticClassificationEnabled !== false}
              onClick={() => run(() => putUgcAutomationSettings({ automaticClassificationEnabled: settings.automaticClassificationEnabled === false, reason }), 'Automatic classification setting saved.')}
            >{settings.automaticClassificationEnabled === false ? 'Turn automatic classification on' : 'Turn automatic classification off'}</button>
            <button
              type="button"
              disabled={busy}
              onClick={() => run(() => postUgcAutomationAction(paused ? 'resume' : 'pause', { reason }), paused ? 'Automation resumed.' : 'Automation paused. New work does not start.')}
            >{paused ? 'Resume automation' : 'Pause automation'}</button>
          </div>
          <label className="sync-field" style={{ display: 'block', marginTop: 12 }}>
            <span>Reason (optional, kept in the audit log)</span>
            <input
              type="text"
              maxLength={200}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              style={{ display: 'block', width: '100%', marginTop: 4 }}
            />
          </label>
          <div className="sync-manual">
            <h3>Emergency stop</h3>
            <p>{stopped
              ? `Emergency stop has been on since ${time(settings.emergencyStop?.at, 'an unknown time')}. Nothing starts until it is turned off.`
              : 'Stops all automatic sync, classification and historical collection until you turn it off.'}</p>
            <div className="sync-actions">
              {stopped ? (
                <button type="button" disabled={busy} onClick={() => run(() => postUgcAutomationAction('emergency-resume', { reason }), 'Emergency stop turned off.')}>Turn emergency stop off</button>
              ) : confirming === 'emergency' ? (
                <>
                  <button type="button" disabled={busy} onClick={() => setConfirming('')}>Cancel</button>
                  <button type="button" disabled={busy} onClick={() => run(() => postUgcAutomationAction('emergency-stop', { reason }), 'Emergency stop is on. All automation has stopped.')}>Confirm emergency stop</button>
                </>
              ) : (
                <button type="button" disabled={busy} onClick={() => setConfirming('emergency')}>Emergency stop</button>
              )}
            </div>
          </div>
        </OpsSurface>
      </div>

      <div className="ops-grid-equal">
        <OpsSurface title="Instagram sync" meta="Latest 5 posts per influencer">
          <OpsRows rows={[
            { label: 'Schedule', value: (schedule.windows || []).length ? schedule.windows.map((w) => `${String(w.hour).padStart(2, '0')}:${String(w.minute || 0).padStart(2, '0')}`).join(' and ') + ' IST' : '06:00 and 16:00 IST', tone: 'muted' },
            { label: 'Window open now', value: schedule.windowOpen ? `${words(schedule.windowOpen.name)}, closes ${time(schedule.windowOpen.closesAt)}` : 'No', tone: schedule.windowOpen ? 'ok' : 'muted' },
            { label: 'Next sync', value: schedule.nextWindowAt ? `${time(schedule.nextWindowAt)} (${words(schedule.nextWindowName)})` : 'Not scheduled', tone: 'muted' },
            { label: 'Last run', value: time(sync.lastRunAt), tone: 'muted' },
            { label: 'Last success', value: time(sync.lastSuccessAt), tone: sync.lastSuccessAt ? 'ok' : 'muted' },
            { label: 'Last occurrence', value: sync.lastOccurrence ? `${words(sync.lastOccurrence.status)}${sync.lastOccurrence.window ? ` · ${words(sync.lastOccurrence.window)}` : ''}${sync.lastOccurrence.errorCode ? ` · ${words(sync.lastOccurrence.errorCode)}` : ''}` : 'None yet', tone: 'muted' },
            { label: 'Failures, last 7 days', value: counts(sync.failureReasons7d), tone: Object.keys(sync.failureReasons7d || {}).length ? 'warning' : 'muted' },
          ]}
          />
        </OpsSurface>

        <OpsSurface title="Classification queue" meta="Every eligible new post">
          <OpsRows rows={[
            { label: 'Queued', value: formatNumber(queue.queued || 0), tone: queue.queued ? 'warning' : 'muted' },
            { label: 'By source', value: counts(queue.bySource), tone: 'muted' },
            { label: 'Next retry', value: time(queue.nextRetryAt, 'None scheduled'), tone: 'muted' },
            { label: 'Waiting for the provider rate limit', value: formatNumber(queue.waitingForProviderRateLimit || 0), tone: queue.waitingForProviderRateLimit ? 'warning' : 'muted' },
            { label: 'Classified', value: formatNumber(pipeline.successful || 0), tone: 'ok' },
            { label: 'Failed', value: formatNumber(pipeline.failed || 0), tone: pipeline.failed ? 'danger' : 'muted' },
            { label: 'Failures, last 7 days', value: counts(queue.failureReasons7d), tone: Object.keys(queue.failureReasons7d || {}).length ? 'warning' : 'muted' },
          ]}
          />
          {(queue.dispatchers || []).length ? (
            <OpsTechnicalDetails summary="Workers">
              <ul>
                {queue.dispatchers.map((row) => (
                  <li key={row.key}>{words(row.key)}: last run {time(row.lastRunAt)}{row.lastCode ? ` · ${words(row.lastCode)}` : ''}{` · processed ${formatNumber(row.queueProcessed || 0)}`}</li>
                ))}
              </ul>
            </OpsTechnicalDetails>
          ) : null}
        </OpsSurface>
      </div>

      <OpsSurface title="Influencers" meta={`${formatNumber(accounts.syncing || 0)} syncing · ${formatNumber(accounts.paused || 0)} paused · ${formatNumber(accounts.total || 0)} total`}>
        {(accounts.rows || []).length ? (
          <div className="ops-table-wrap">
            <table className="ops-table">
              <thead>
                <tr>
                  <th>Influencer</th>
                  <th>Automatic collection</th>
                  <th>Last success</th>
                  <th>Next</th>
                  <th>Failures in a row</th>
                  <th><span className="sync-sr">Action</span></th>
                </tr>
              </thead>
              <tbody>
                {accounts.rows.map((row) => {
                  const state = accountState(row);
                  const sync = row.automaticSync || {};
                  return (
                    <tr key={row.accountId}>
                      <th scope="row">{row.creatorName || row.handle || row.accountId}{row.handle ? <><br /><span style={{ fontWeight: 400 }}>@{String(row.handle).replace(/^@/, '')}</span></> : null}</th>
                      <td><span className={`ops-status is-${state.tone}`}>{state.text}</span>{sync.pauseReason ? <><br />{words(sync.pauseReason)}</> : null}</td>
                      <td>{time(sync.lastSucceededAt, 'None yet')}</td>
                      <td>{sync.enabled && !sync.paused ? time(sync.nextEligibleAt, 'Next window') : 'Not scheduled'}</td>
                      <td>{formatNumber(sync.consecutiveFailures || 0)}</td>
                      <td>
                        {state.action ? (
                          <button
                            type="button"
                            className="ops-btn is-ghost"
                            disabled={busy}
                            aria-label={`${state.action.label} ${row.handle || row.creatorName || 'influencer'}`}
                            onClick={() => run(() => putUgcAutomationAccount(row.accountId, state.action.body), `${row.handle || row.creatorName || 'Influencer'}: ${state.action.label.toLowerCase()} saved.`)}
                          >{state.action.label}</button>
                        ) : null}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : <OpsEmpty>No verified influencers are registered yet.</OpsEmpty>}
      </OpsSurface>

      <OpsSurface title="Historical collection" meta="Chosen when an influencer is added">
        {(historical.active || []).length || (historical.recent || []).length ? (
          <div className="ops-table-wrap">
            <table className="ops-table">
              <thead>
                <tr>
                  <th>Status</th>
                  <th>Posts collected</th>
                  <th>Batches</th>
                  <th>Classification</th>
                  <th>Detail</th>
                </tr>
              </thead>
              <tbody>
                {[...(historical.active || []), ...(historical.recent || [])].map((row) => (
                  <tr key={row.id}>
                    <th scope="row">{HISTORICAL_LABELS[row.status] || words(row.status)}{row.cancelRequested ? ' (stopping)' : ''}</th>
                    <td>{formatNumber(row.retrieved || 0)} found · {formatNumber(row.newlyStored || 0)} new</td>
                    <td>{formatNumber(row.batchesCompleted || 0)} done{row.batchesFailed ? ` · ${formatNumber(row.batchesFailed)} failed` : ''}</td>
                    <td>{row.classifyAfterCollection ? 'Posts are classified' : 'Not requested'}</td>
                    <td>{row.errorCode ? words(row.errorCode) : (row.stopReason ? words(row.stopReason) : (row.nextRunAt ? `Next batch ${time(row.nextRunAt)}` : (row.completedAt ? `Finished ${time(row.completedAt)}` : '')))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <OpsEmpty>No historical collection has been started.</OpsEmpty>}
      </OpsSurface>

      <div className="ops-grid-equal">
        <OpsSurface title="Providers">
          <OpsRows rows={[
            { label: 'Apify (Instagram collection)', value: providers.apify?.configured ? 'Configured' : 'Not configured', tone: providers.apify?.configured ? 'ok' : 'warning' },
            { label: 'OpenAI (classification)', value: providers.openai?.configured ? 'Configured' : 'Not configured', tone: providers.openai?.configured ? 'ok' : 'warning' },
            { label: 'Video tools', value: providers.media?.ffmpegAvailable && providers.media?.ffprobeAvailable ? 'Available' : 'Unavailable', tone: providers.media?.ffmpegAvailable && providers.media?.ffprobeAvailable ? 'ok' : 'warning' },
            { label: 'Provider rate limits', value: queue.waitingForProviderRateLimit ? `${formatNumber(queue.waitingForProviderRateLimit)} waiting to retry` : 'None waiting', tone: queue.waitingForProviderRateLimit ? 'warning' : 'muted' },
            { label: 'Scheduler', value: environment.schedulerEnabled ? 'On' : 'Off', tone: environment.schedulerEnabled ? 'ok' : 'warning' },
            { label: 'Dispatcher', value: environment.dispatcherEnabled ? 'On' : 'Off', tone: environment.dispatcherEnabled ? 'ok' : 'warning' },
          ]}
          />
        </OpsSurface>

        <OpsSurface title="Financial monitoring" meta="For information only. Never blocks work">
          {financial && financial.status === 'visible' ? (
            <>
              <OpsRows rows={[
                { label: 'Apify this month', value: `${usd(financial.data.apify?.month?.totalUsd)} · ${formatNumber(financial.data.apify?.month?.requests || 0)} requests`, tone: 'muted' },
                { label: 'Apify today', value: `${usd(financial.data.apify?.today?.totalUsd)} · ${formatNumber(financial.data.apify?.today?.requests || 0)} requests`, tone: 'muted' },
                { label: 'Apify balance', value: financial.data.apify?.credit?.status === 'available' && financial.data.apify.credit.remainingUsd != null ? `${usd(financial.data.apify.credit.remainingUsd)} remaining` : 'Unavailable', tone: 'muted' },
                { label: 'OpenAI this month', value: usd(financial.data.openai?.month?.totalUsd), tone: 'muted' },
                { label: 'OpenAI today', value: usd(financial.data.openai?.today?.totalUsd), tone: 'muted' },
                { label: 'Cost per post (OpenAI)', value: usd(financial.data.openai?.costPerContentUsd), tone: 'muted' },
                { label: 'Unresolved charges', value: usd(financial.data.unresolvedExposure?.totalUsd), tone: financial.data.unresolvedExposure?.totalUsd ? 'warning' : 'muted' },
              ]}
              />
              <OpsTechnicalDetails summary="Estimated and confirmed">
                <ul>
                  <li>Apify confirmed {usd(financial.data.estimatedVersusActual?.apifyConfirmedUsd)}, estimated {usd(financial.data.estimatedVersusActual?.apifyEstimatedUsd)}</li>
                  <li>OpenAI confirmed {usd(financial.data.estimatedVersusActual?.openaiConfirmedUsd)}, estimated {usd(financial.data.estimatedVersusActual?.openaiEstimatedUsd)}</li>
                  <li>{financial.data.unresolvedExposure?.note}</li>
                </ul>
              </OpsTechnicalDetails>
            </>
          ) : (
            <OpsEmpty>{financial && financial.status === 'withheld' ? 'Amounts need the financial access permission.' : 'The financial summary could not be loaded.'}</OpsEmpty>
          )}
        </OpsSurface>
      </div>

      <OpsSurface title="Change history" meta="Latest 20">
        {(overview.audit || []).length ? (
          <OpsRows rows={overview.audit.map((entry, index) => ({
            label: `${time(entry.at)} · ${index + 1}`,
            value: `${AUDIT_LABELS[entry.action] || words(entry.action)}${entry.note ? ` · ${entry.note}` : ''}`,
            tone: 'muted',
          }))}
          />
        ) : <OpsEmpty>No changes have been recorded.</OpsEmpty>}
      </OpsSurface>
    </div>
  );
}
