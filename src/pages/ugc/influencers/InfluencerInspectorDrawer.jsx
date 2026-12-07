import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { LuArrowRight, LuArrowUpRight, LuPause, LuPlay, LuPlus, LuRefreshCw, LuX } from 'react-icons/lu';
import { formatCompactNumber, formatNumber, formatTimestamp } from '../analytics/format';
import { InstagramLogo, YouTubeLogo } from '../workspace/platformLogos';
import {
  cadenceLabel,
  COLLECTION_LABELS,
  collectionTone,
  countText,
  disableReason,
  HISTORICAL_LABELS,
  HISTORICAL_RUNNING,
  historicalProgressLine,
  identityLabel,
  identityTone,
  nextSyncDisplay,
  TRACKING_LABELS,
  when,
} from './constants';
import { Portrait } from './sharedUi';
import { percent } from './workspaceModel';

function PlatformIcon({ platform, size = 14 }) {
  if (platform === 'youtube') return <YouTubeLogo size={size} />;
  if (platform === 'instagram') return <InstagramLogo size={size} />;
  return null;
}

export default function InfluencerInspectorDrawer({
  creator = null,
  account = null,
  busyId = '',
  onClose,
  onAddAccountForCreator,
  onRequestVerification,
  onRequestCollection,
  onSyncNow,
  onConfigureSchedule,
  onPauseTracking,
  onResumeTracking,
  onEditAccount,
}) {
  const drawerRef = useRef(null);
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  });

  useEffect(() => {
    const previous = document.activeElement;
    drawerRef.current?.querySelector('button, a')?.focus();
    function onKey(event) {
      if (event.key === 'Escape') {
        event.preventDefault();
        closeRef.current?.();
      }
    }
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      if (previous instanceof HTMLElement) previous.focus();
    };
  }, []);

  if (!creator && !account) return null;

  const accounts = creator?.accounts || (account ? [account] : []);
  const primary = account || creator?.primaryInstagram || accounts[0] || null;
  const ig = (account?.platform === 'instagram' ? account : null) || creator?.primaryInstagram || null;
  const displayName = creator?.displayName || primary?.displayName || primary?.username || 'Influencer';
  const creatorId = creator?.id || primary?.creatorId;
  const isArchived = (creator?.status === 'archived') || (primary?.status === 'archived');
  const anyVerified = accounts.some((a) => a.identityStatus === 'verified');
  const tags = creator?.tags || primary?.tags || [];
  const priority = creator?.priority || primary?.priority || 'normal';
  const organization = creator?.organizationName || primary?.organizationName || '';
  const notes = creator?.notes || primary?.managementNotes || '';
  const histAccount = accounts.find((a) => a.historicalCollection) || null;
  const hist = histAccount?.historicalCollection || null;
  const histRunning = Boolean(hist && HISTORICAL_RUNNING.has(hist.status));
  const histPct = hist ? percent(hist.stored, hist.reported) : null;
  const nextSync = nextSyncDisplay(primary);
  const blockers = primary?.blockers || [];

  const portalTarget = (typeof document !== 'undefined' && document.querySelector('.ugc-shell')) || (typeof document !== 'undefined' ? document.body : null);
  return createPortal(
    <div className="ugc-drawer-overlay" role="presentation">
      <button type="button" className="ugc-drawer-scrim" aria-label="Close details" tabIndex={-1} onClick={onClose} />
      <aside
        ref={drawerRef}
        className="ugc-inspector-drawer"
        role="dialog"
        aria-modal="true"
        aria-labelledby="ugc-inspector-title"
      >
        <header className="ugc-inspector-head">
          <div className="ugc-inspector-who">
            <Portrait
              src={creator?.profileImageRef || primary?.profileImageRef}
              name={displayName}
              seed={primary?.username || displayName}
              verified={anyVerified}
            />
            <div>
              <p className="ugc-inf-kicker">Influencer details</p>
              <h2 id="ugc-inspector-title">{displayName}</h2>
              {organization ? <p className="ugc-inspector-org">{organization}</p> : null}
            </div>
          </div>
          <button type="button" className="ugc-inf-icon-btn" aria-label="Close inspector" onClick={onClose}>
            <LuX size={16} aria-hidden="true" />
          </button>
        </header>

        <div className="ugc-inspector-body">
          <section className="ugc-inspector-sec" aria-label="Account identity">
            <h3>Account identity</h3>
            <div className="ugc-inspector-accounts">
              {accounts.length ? accounts.map((acc) => (
                <div key={acc.id} className="ugc-inspector-acct">
                  <div className="ugc-inspector-acct-id">
                    <PlatformIcon platform={acc.platform} size={14} />
                    <strong>@{acc.username || 'unknown'}</strong>
                    <span className="ugc-inspector-plat">{acc.platform}</span>
                  </div>
                  <span
                    className={`ugc-inf-identity is-${identityTone(acc.identityStatus)}`}
                    title="GuideXpert stored identity verification. Not an official platform verification badge."
                  >
                    <i aria-hidden="true" />
                    {identityLabel(acc.identityStatus)}
                  </span>
                </div>
              )) : <p className="ugc-inspector-muted">No social accounts linked yet.</p>}
            </div>
            <dl className="ugc-inspector-dl">
              <div><dt>Priority</dt><dd>{priority}</dd></div>
              <div><dt>Record status</dt><dd>{isArchived ? 'Archived' : 'Active'}</dd></div>
              <div><dt>Tags</dt><dd>{tags.length ? tags.map((t) => `#${t}`).join(', ') : 'None'}</dd></div>
              {creator?.genre ? <div><dt>Genre</dt><dd>{creator.genre.label}</dd></div> : null}
              {notes ? <div className="is-full"><dt>Notes</dt><dd>{notes}</dd></div> : null}
            </dl>
          </section>

          <section className="ugc-inspector-sec" aria-label="Audience and content">
            <h3>Audience &amp; content</h3>
            <dl className="ugc-inspector-dl">
              {accounts.map((acc) => (
                <div key={`aud-${acc.id}`}>
                  <dt>{acc.platform === 'youtube' ? 'Subscribers (YouTube)' : 'Followers (Instagram)'}</dt>
                  <dd>
                    {acc.platform === 'youtube'
                      ? (acc.subscribersAvailable && Number.isFinite(acc.subscribers) ? `${formatCompactNumber(acc.subscribers)} (${formatNumber(acc.subscribers)})` : 'Unavailable')
                      : (acc.followersAvailable && Number.isFinite(acc.followers) ? formatNumber(acc.followers) : 'Unavailable')}
                  </dd>
                </div>
              ))}
              <div>
                <dt>Collected content</dt>
                <dd>{countText(creator?.totalCollected ?? primary?.collectedContent, Number.isInteger(creator?.totalCollected ?? primary?.collectedContent))}</dd>
              </div>
              <div>
                <dt>Provider-reported</dt>
                <dd>
                  {primary?.providerReportedPostsAvailable && Number.isFinite(primary.providerReportedPosts)
                    ? formatNumber(primary.providerReportedPosts)
                    : 'Unavailable'}
                </dd>
              </div>
              <div>
                <dt>Latest observation</dt>
                <dd>{creator?.lastObservedAt || primary?.lastObservedAt ? formatTimestamp(creator?.lastObservedAt || primary?.lastObservedAt, 'Asia/Kolkata') : 'Not recorded'}</dd>
              </div>
            </dl>
          </section>

          <section className="ugc-inspector-sec" aria-label="Monitoring">
            <h3>Monitoring &amp; synchronization</h3>
            {primary ? (
              <>
                <div className="ugc-inspector-status-row">
                  <span className={`ugc-inf-state is-${collectionTone(primary)}`}>
                    {primary.platform === 'youtube'
                      ? (primary.collectedContent > 0 ? 'Stored observations' : 'Automation restricted')
                      : (COLLECTION_LABELS[primary.latestCollectionStatus] || primary.latestCollectionStatus || 'Not started')}
                  </span>
                  <span className={`ugc-inf-auto is-${primary.status === 'archived' ? 'disabled' : primary.automaticSynchronization}`}>
                    {primary.status === 'archived' ? 'Tracking unavailable' : (TRACKING_LABELS[primary.automaticSynchronization] || primary.automaticSynchronization)}
                  </span>
                </div>
                <dl className="ugc-inspector-dl">
                  <div><dt>Schedule</dt><dd>{primary.platform === 'youtube' ? 'Restricted' : cadenceLabel(primary.cadence)}</dd></div>
                  <div><dt>Last success</dt><dd>{when(primary.lastSuccessfulSynchronization)}</dd></div>
                  <div className="is-full"><dt>Next eligible</dt><dd title={nextSync.title}>{primary.platform === 'youtube' ? 'Restricted' : when(primary.nextEligibleSynchronization)}</dd></div>
                </dl>
                {blockers.length ? (
                  <ul className="ugc-inspector-blockers">
                    {blockers.map((reason) => <li key={reason}>{reason}</li>)}
                  </ul>
                ) : null}
              </>
            ) : <p className="ugc-inspector-muted">Link an account to configure synchronization.</p>}
          </section>

          <section className="ugc-inspector-sec" aria-label="Historical collection">
            <h3>Historical collection</h3>
            {hist ? (
              <div className="ugc-inspector-hist" data-historical-status={hist.status}>
                <div className="ugc-inspector-hist-head">
                  <strong>{HISTORICAL_LABELS[hist.status] || 'Historical collection'}</strong>
                  {histRunning ? <span className="ugc-mini-spinner" aria-label="Collection running" /> : null}
                </div>
                <p>{historicalProgressLine(hist)}</p>
                {histPct != null ? (
                  <span className="ugc-inf-hbar" role="img" aria-label={`${histPct}% stored of provider-reported posts`}>
                    <i style={{ width: `${histPct}%` }} />
                  </span>
                ) : null}
                <Link className="ugc-inf-inline-link" to={`/ugc/admin/creators/${creatorId}?section=collection`}>
                  View collection progress <LuArrowRight size={13} aria-hidden="true" />
                </Link>
              </div>
            ) : (
              <div className="ugc-inspector-hist-empty">
                <p>No historical collection request is recorded for this account.</p>
                {creatorId && ig ? (
                  <Link className="ugc-inf-inline-link" to={`/ugc/admin/creators/${creatorId}?section=collection`}>
                    Open collection monitor <LuArrowRight size={13} aria-hidden="true" />
                  </Link>
                ) : null}
              </div>
            )}
          </section>

          <section className="ugc-inspector-sec" aria-label="Authorized actions">
            <h3>Actions</h3>
            <div className="ugc-inspector-actions">
              {creatorId ? (
                <Link className="ugc-btn is-primary" to={`/ugc/admin/creators/${creatorId}`}>
                  Open influencer <LuArrowUpRight size={14} aria-hidden="true" />
                </Link>
              ) : null}
              {primary ? (
                <Link className="ugc-btn" to={`/ugc/admin/accounts/${primary.id}`}>
                  Open account
                </Link>
              ) : null}
              {primary ? (
                <Link className="ugc-btn" to={`/ugc/admin/sync?accountId=${primary.id}`}>
                  Inspect synchronization
                </Link>
              ) : null}
              {creator && creator.status === 'active' && onAddAccountForCreator ? (
                <button type="button" className="ugc-btn" onClick={() => { onClose?.(); onAddAccountForCreator(creator); }}>
                  <LuPlus size={14} aria-hidden="true" /> Link platform account
                </button>
              ) : null}
              {ig ? (
                <>
                  <button
                    type="button"
                    className="ugc-btn"
                    title={disableReason(ig, 'verify') || undefined}
                    disabled={ig.status === 'archived' || ig.identityStatus === 'verified' || busyId === ig.id}
                    onClick={() => onRequestVerification?.(ig)}
                  >
                    Verify account
                  </button>
                  <button
                    type="button"
                    className="ugc-btn"
                    title={disableReason(ig, 'collect') || undefined}
                    disabled={ig.status === 'archived' || ig.identityStatus !== 'verified' || busyId === ig.id}
                    onClick={() => onRequestCollection?.(ig)}
                  >
                    Initial collection
                  </button>
                  <button
                    type="button"
                    className="ugc-btn"
                    title={disableReason(ig, 'sync') || undefined}
                    disabled={ig.status === 'archived' || busyId === ig.id}
                    onClick={() => onSyncNow?.(ig)}
                  >
                    <LuRefreshCw size={13} aria-hidden="true" /> Sync now
                  </button>
                  {ig.automaticSynchronization === 'enabled' ? (
                    <button type="button" className="ugc-btn" disabled={busyId === ig.id} onClick={() => onPauseTracking?.(ig)}>
                      <LuPause size={13} aria-hidden="true" /> Pause tracking
                    </button>
                  ) : null}
                  {ig.automaticSynchronization === 'paused' ? (
                    <button type="button" className="ugc-btn" disabled={busyId === ig.id} onClick={() => onResumeTracking?.(ig)}>
                      <LuPlay size={13} aria-hidden="true" /> Resume tracking
                    </button>
                  ) : null}
                  <button
                    type="button"
                    className="ugc-btn"
                    disabled={ig.status === 'archived'}
                    onClick={() => { onClose?.(); onConfigureSchedule?.(ig); }}
                  >
                    Manage schedule
                  </button>
                  <button
                    type="button"
                    className="ugc-btn"
                    disabled={ig.status === 'archived'}
                    onClick={() => { onClose?.(); onEditAccount?.(ig); }}
                  >
                    Edit metadata
                  </button>
                </>
              ) : null}
            </div>
          </section>
        </div>
      </aside>
    </div>,
    portalTarget,
  );
}
