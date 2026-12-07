import { Link } from 'react-router-dom';
import { LuArrowUpRight, LuPause, LuPlay, LuRefreshCw, LuSettings } from 'react-icons/lu';
import { formatNumber } from '../analytics/format';
import { InstagramLogo, YouTubeLogo } from '../workspace/platformLogos';
import {
  COLLECTION_LABELS,
  collectionTone,
  HISTORICAL_RUNNING,
  HISTORICAL_SHORT_LABELS,
  identityLabel,
  identityTone,
  nextSyncDisplay,
  shortWhen,
  TRACKING_LABELS,
} from './constants';

function PlatformIcon({ platform, size = 13 }) {
  if (platform === 'youtube') return <YouTubeLogo size={size} />;
  if (platform === 'instagram') return <InstagramLogo size={size} />;
  return null;
}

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
  onInspect,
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
        <table className="ugc-table ugc-inf-track-table">
          <colgroup>
            <col className="col-track-account" />
            <col className="col-track-verify" />
            <col className="col-track-auto" />
            <col className="col-track-when" />
            <col className="col-track-collect" />
            <col className="col-track-fail" />
            <col className="col-track-controls" />
          </colgroup>
          <thead>
            <tr>
              <th scope="col">Account</th>
              <th scope="col">Verification</th>
              <th scope="col">Automatic sync</th>
              <th scope="col">Last &amp; next sync</th>
              <th scope="col">Collection</th>
              <th scope="col">Failures</th>
              <th scope="col" className="is-actions">Controls</th>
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
              const histRunning = Boolean(hist && HISTORICAL_RUNNING.has(hist.status));
              const nextSync = nextSyncDisplay(row);

              return (
                <tr key={row.id} className={row.status === 'archived' ? 'is-archived' : undefined}>
                  <td data-label="Account">
                    <div className="ugc-id-text">
                      <Link className="ugc-id-name" to={`/ugc/admin/creators/${row.creatorId}`}>
                        {row.creatorName || row.displayName || 'Unnamed'}
                      </Link>
                      <span className="ugc-id-account-line">
                        <PlatformIcon platform={row.platform} size={13} />
                        <Link to={`/ugc/admin/accounts/${row.id}`}>@{row.username || 'unknown'}</Link>
                      </span>
                    </div>
                  </td>
                  <td data-label="Verification">
                    <span className={`ugc-verify-inline is-${identityTone(row.identityStatus)}`}>
                      <i aria-hidden="true" />
                      {identityLabel(row.identityStatus)}
                    </span>
                  </td>
                  <td data-label="Automatic sync">
                    <div className="ugc-mon-cell">
                      <span className={`ugc-mon-track is-${tracking}`}>
                        {row.status === 'archived' ? 'Archived' : (TRACKING_LABELS[tracking] || tracking)}
                      </span>
                      {row.pauseReason ? <span className="ugc-id-sub">{String(row.pauseReason).replaceAll('_', ' ')}</span> : null}
                    </div>
                  </td>
                  <td data-label="Last & next sync">
                    <div className="ugc-mon-cell">
                      <span className={`ugc-next-sync is-${nextSync.tone}`} title={nextSync.title}>
                        {nextSync.text}
                      </span>
                      <span className="ugc-id-sub">
                        Last: {row.lastSuccessfulSynchronization ? shortWhen(row.lastSuccessfulSynchronization) : 'None yet'}
                      </span>
                    </div>
                  </td>
                  <td data-label="Collection">
                    <div className="ugc-mon-cell">
                      <span className={`ugc-mon-status is-${collectionTone(row)}`}>
                        <i aria-hidden="true" />
                        {isYouTube ? 'Manual / restricted' : (COLLECTION_LABELS[row.latestCollectionStatus] || row.latestCollectionStatus || 'Not started')}
                      </span>
                      {hist ? (
                        <button
                          type="button"
                          className={`ugc-hist-chip${histRunning ? ' is-running' : ''}`}
                          data-historical-status={hist.status}
                          onClick={() => onInspect?.(row)}
                        >
                          {histRunning ? <span className="ugc-mini-spinner" aria-hidden="true" /> : null}
                          <span>{HISTORICAL_SHORT_LABELS[hist.status] || 'Historical details'}</span>
                        </button>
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
