import { Link } from 'react-router-dom';
import { LuArrowRight, LuArrowUpRight, LuPause, LuPlay, LuRefreshCw, LuSettings } from 'react-icons/lu';
import { formatNumber } from '../analytics/format';
import {
  COLLECTION_LABELS,
  collectionTone,
  HISTORICAL_LABELS,
  historicalProgressLine,
  identityLabel,
  identityTone,
  shortWhen,
  TRACKING_LABELS,
} from './constants';
import { PlatformGlyph } from './sharedUi';
import { percent } from './workspaceModel';

function automationBannerState(automation) {
  if (!automation) return null;
  const settings = automation.settings || {};
  const effective = automation.effective || {};
  const paused = settings.paused?.active === true;
  const stopped = settings.emergencyStop?.active === true;
  if (stopped) return { tone: 'danger', label: 'Emergency stop active', detail: 'All automatic synchronization, classification and historical batches are stopped.' };
  if (paused) return { tone: 'warning', label: 'Global automation paused', detail: 'Scheduled sync is paused globally until resumed in Automation settings.' };
  if (effective.sync?.ok === false) return { tone: 'warning', label: 'Automatic sync disabled', detail: 'Automatic synchronization is turned off in Automation settings.' };
  return { tone: 'ok', label: 'Automatic sync running', detail: 'Eligible verified Instagram accounts synchronize twice daily at 6:00 AM and 4:00 PM IST.' };
}

export default function TrackingView({
  accounts,
  automation,
  busyId,
  onPauseTracking,
  onResumeTracking,
  onSyncNow,
  onConfigureSchedule,
}) {
  const banner = automationBannerState(automation);
  const nextWindow = automation?.sync?.schedule?.nextWindowAt;

  return (
    <div className="ugc-tracking-stack">
      {banner ? (
        <div className={`ugc-tracking-banner is-${banner.tone}`} role="status">
          <div>
            <strong>{banner.label}</strong>
            <p>
              {banner.detail}
              {nextWindow ? ` Next window: ${shortWhen(nextWindow)}.` : ''}
            </p>
          </div>
          <div className="ugc-tracking-banner-links">
            <Link className="ugc-btn" to="/ugc/admin/sync">
              <LuRefreshCw size={14} aria-hidden="true" /> Sync history
            </Link>
            <Link className="ugc-btn" to="/ugc/admin/automation">
              <LuSettings size={14} aria-hidden="true" /> Automation settings
            </Link>
          </div>
        </div>
      ) : (
        <div className="ugc-tracking-banner is-muted">
          <div>
            <strong>Operational tracking</strong>
            <p>Review per-account sync status, historical collection checkpoints, and recent failures.</p>
          </div>
          <div className="ugc-tracking-banner-links">
            <Link className="ugc-btn" to="/ugc/admin/sync">
              Sync history <LuArrowUpRight size={14} aria-hidden="true" />
            </Link>
            <Link className="ugc-btn" to="/ugc/admin/automation">
              Automation settings <LuArrowUpRight size={14} aria-hidden="true" />
            </Link>
          </div>
        </div>
      )}

      <div className="ugc-table-wrap">
        <table className="ugc-table ugc-inf-table ugc-unified-table">
          <thead>
            <tr>
              <th>Account</th>
              <th>Verification</th>
              <th>Automatic sync</th>
              <th>Last &amp; next sync</th>
              <th>Collection &amp; historical</th>
              <th>Failures</th>
              <th>Controls</th>
            </tr>
          </thead>
          <tbody>
            {accounts.map((row) => {
              const isYouTube = row.platform === 'youtube';
              const tracking = row.status === 'archived' ? 'archived' : row.automaticSynchronization;
              const isBusy = busyId === row.id;
              const latestFailed = row.latestAttempt && row.latestAttempt.status === 'failed';
              const failureCode = latestFailed ? (row.latestAttempt.error?.code || 'failed') : '';
              const hist = row.historicalCollection;
              const histPct = hist ? percent(hist.stored, hist.reported) : null;

              return (
                <tr key={row.id} className={row.status === 'archived' ? 'is-archived' : undefined}>
                  <td data-label="Account">
                    <div className="ugc-inf-id-block">
                      <Link className="ugc-inf-name-link" to={`/ugc/admin/creators/${row.creatorId}`}>
                        <strong>{row.creatorName || row.displayName || 'Unnamed'}</strong>
                      </Link>
                      <span className={`ugc-inf-acct-pill is-${row.platform}`}>
                        <PlatformGlyph platform={row.platform} size={13} />
                        <span>@{row.username || 'unknown'} · {row.platform}</span>
                      </span>
                    </div>
                  </td>
                  <td data-label="Verification">
                    <span className={`ugc-inf-identity is-${identityTone(row.identityStatus)}`}>
                      <i aria-hidden="true" />
                      {identityLabel(row.identityStatus)}
                    </span>
                  </td>
                  <td data-label="Automatic sync">
                    <div className="ugc-inf-monitor">
                      <span className={`ugc-inf-auto is-${tracking}`}>
                        {row.status === 'archived' ? 'Archived' : (TRACKING_LABELS[tracking] || tracking)}
                      </span>
                      {row.pauseReason ? <span className="ugc-inf-last">{String(row.pauseReason).replaceAll('_', ' ')}</span> : null}
                    </div>
                  </td>
                  <td data-label="Last & next sync">
                    <div className="ugc-inf-monitor">
                      <span className="ugc-inf-last">
                        Last: {row.lastSuccessfulSynchronization ? shortWhen(row.lastSuccessfulSynchronization) : 'None yet'}
                      </span>
                      <span className="ugc-inf-next">
                        {isYouTube
                          ? 'Restricted'
                          : (row.nextEligibleSynchronization && row.status !== 'archived'
                            ? `Next: ${shortWhen(row.nextEligibleSynchronization)}`
                            : 'Not scheduled')}
                      </span>
                    </div>
                  </td>
                  <td data-label="Collection & historical">
                    <div className="ugc-inf-monitor">
                      <strong className={`ugc-inf-state is-${collectionTone(row)}`}>
                        {isYouTube ? 'Manual / restricted' : (COLLECTION_LABELS[row.latestCollectionStatus] || row.latestCollectionStatus || 'Not started')}
                      </strong>
                      {hist ? (
                        <div className="ugc-inf-hist" data-historical-status={hist.status}>
                          <strong>{HISTORICAL_LABELS[hist.status] || 'Historical collection'}</strong>
                          <span>{historicalProgressLine(hist)}</span>
                          {histPct != null ? (
                            <span className="ugc-inf-hbar" aria-hidden="true">
                              <i style={{ width: `${histPct}%` }} />
                            </span>
                          ) : null}
                          <Link to={`/ugc/admin/creators/${row.creatorId}?section=collection`}>
                            Collection monitor<LuArrowRight size={12} aria-hidden="true" />
                          </Link>
                        </div>
                      ) : (
                        !isYouTube && row.identityStatus === 'verified' ? (
                          <Link className="ugc-inf-inline-link" to={`/ugc/admin/creators/${row.creatorId}?section=collection`}>
                            Historical collection
                          </Link>
                        ) : null
                      )}
                    </div>
                  </td>
                  <td data-label="Failures">
                    <div className="ugc-inf-monitor">
                      <span className={row.consecutiveFailures > 0 || latestFailed ? 'ugc-inf-fail-badge' : 'ugc-inf-last'}>
                        {row.consecutiveFailures > 0
                          ? `${formatNumber(row.consecutiveFailures)} consecutive`
                          : (latestFailed ? 'Latest failed' : 'None')}
                      </span>
                      {failureCode ? <span className="ugc-inf-last">{String(failureCode).replaceAll('_', ' ')}</span> : null}
                    </div>
                  </td>
                  <td data-label="Controls">
                    <div className="ugc-inf-tracking-actions">
                      {!isYouTube && row.status === 'active' && row.automaticSynchronization === 'enabled' ? (
                        <button
                          type="button"
                          className="ugc-action"
                          disabled={isBusy}
                          aria-label={`Pause tracking for @${row.username || row.creatorName}`}
                          onClick={() => onPauseTracking(row)}
                        >
                          <LuPause size={13} aria-hidden="true" /> Pause
                        </button>
                      ) : null}
                      {!isYouTube && row.status === 'active' && row.automaticSynchronization === 'paused' ? (
                        <button
                          type="button"
                          className="ugc-action"
                          disabled={isBusy}
                          aria-label={`Resume tracking for @${row.username || row.creatorName}`}
                          onClick={() => onResumeTracking(row)}
                        >
                          <LuPlay size={13} aria-hidden="true" /> Resume
                        </button>
                      ) : null}
                      {!isYouTube && row.status === 'active' && row.automaticSynchronization === 'disabled' && row.identityStatus === 'verified' ? (
                        <button
                          type="button"
                          className="ugc-action"
                          disabled={isBusy}
                          onClick={() => onConfigureSchedule(row)}
                        >
                          Enable auto sync
                        </button>
                      ) : null}
                      {!isYouTube && row.status === 'active' ? (
                        <button
                          type="button"
                          className="ugc-action"
                          disabled={isBusy}
                          onClick={() => onSyncNow(row)}
                        >
                          Sync now
                        </button>
                      ) : null}
                      <Link className="ugc-action" to={`/ugc/admin/sync?accountId=${row.id}`}>History</Link>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
