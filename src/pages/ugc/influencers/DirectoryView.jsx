import { Link } from 'react-router-dom';
import { LuArrowUpRight, LuPlus } from 'react-icons/lu';
import { formatCompactNumber, formatNumber } from '../analytics/format';
import { InstagramLogo, YouTubeLogo } from '../workspace/platformLogos';
import {
  COLLECTION_LABELS,
  collectionTone,
  countText,
  disableReason,
  HISTORICAL_RUNNING,
  HISTORICAL_SHORT_LABELS,
  nextSyncDisplay,
  TRACKING_LABELS,
} from './constants';
import { ActionMenu, Portrait } from './sharedUi';
import { percent } from './workspaceModel';

function PlatformIcon({ platform, size = 13 }) {
  if (platform === 'youtube') return <YouTubeLogo size={size} />;
  if (platform === 'instagram') return <InstagramLogo size={size} />;
  return null;
}

function AudienceCell({ creator }) {
  if (!creator.accounts.length) return <span className="ugc-aud-empty">Unavailable</span>;
  const rows = [];
  for (const account of creator.accounts) {
    if (account.platform === 'instagram') {
      const known = account.followersAvailable && Number.isFinite(account.followers);
      rows.push({
        id: account.id,
        known,
        value: known ? formatNumber(account.followers) : 'Unavailable',
        unit: known ? 'followers' : '',
        title: known ? `${formatNumber(account.followers)} Instagram followers (stored observation)` : 'Instagram followers unavailable',
      });
    } else if (account.platform === 'youtube') {
      const known = account.subscribersAvailable && Number.isFinite(account.subscribers);
      rows.push({
        id: account.id,
        known,
        value: known ? formatCompactNumber(account.subscribers) : 'Unavailable',
        unit: known ? 'subscribers' : '',
        title: known ? `${formatNumber(account.subscribers)} YouTube subscribers (stored observation)` : 'YouTube subscribers unavailable',
      });
    }
  }
  if (rows.every((r) => !r.known)) {
    return <span className="ugc-aud-empty">Unavailable</span>;
  }
  return (
    <div className="ugc-aud-stack">
      {rows.map((item) => (
        <div key={item.id} className={`ugc-aud-item${item.known ? '' : ' is-missing'}`} title={item.title}>
          <strong>{item.value}</strong>
          {item.unit ? <> <span>{item.unit}</span></> : null}
        </div>
      ))}
    </div>
  );
}

function CoverageCell({ creator }) {
  const collectedKnown = Number.isInteger(creator.totalCollected);
  const single = creator.accounts.length === 1 ? creator.accounts[0] : null;
  const reportedKnown = single && single.providerReportedPostsAvailable && Number.isFinite(single.providerReportedPosts);
  const comparable = collectedKnown && reportedKnown && single.providerReportedPosts > 0 && creator.totalCollected <= single.providerReportedPosts;
  const ratio = comparable ? percent(creator.totalCollected, single.providerReportedPosts) : null;
  const multiReported = !single
    ? creator.accounts.filter((a) => a.providerReportedPostsAvailable && Number.isFinite(a.providerReportedPosts))
    : [];

  return (
    <div
      className="ugc-cov-cell"
      title="Stored collected count compared to latest provider-reported lifetime count. Not a guarantee of complete account history."
    >
      <div className="ugc-cov-line">
        {collectedKnown ? (
          <strong>{formatNumber(creator.totalCollected)} collected</strong>
        ) : (
          <strong>Collected unavailable</strong>
        )}
        {single && reportedKnown ? <span> / {countText(single.providerReportedPosts, true)} reported</span> : null}
      </div>
      {single && !reportedKnown ? <span className="ugc-cov-sub">Reported unavailable</span> : null}
      {!single && multiReported.length ? (
        <span className="ugc-cov-sub">
          {multiReported.map((a) => `${countText(a.providerReportedPosts, true)} ${a.platform === 'youtube' ? 'YT' : 'IG'} reported`).join(' · ')}
        </span>
      ) : null}
      {!single && !multiReported.length ? <span className="ugc-cov-sub">Reported unavailable</span> : null}
      {ratio != null ? (
        <span className="ugc-cov-track" role="img" aria-label={`${ratio}% of provider-reported posts stored`}>
          <i style={{ width: `${ratio}%` }} />
        </span>
      ) : null}
    </div>
  );
}

function MonitoringCell({ creator, onInspect }) {
  const ig = creator.primaryInstagram;
  const primary = ig || creator.primaryAccount;
  const historical = creator.accounts.find((a) => a.historicalCollection)?.historicalCollection || null;

  if (!primary) {
    return (
      <div className="ugc-mon-cell">
        <span className="ugc-mon-status is-neutral"><i aria-hidden="true" />No accounts linked</span>
        <span className="ugc-mon-track">Link Instagram or YouTube</span>
      </div>
    );
  }

  const isArchived = creator.status === 'archived' || primary.status === 'archived';
  const collectionLabel = isArchived
    ? 'Archived'
    : (primary.platform === 'youtube'
      ? (primary.collectedContent > 0 ? 'Stored observations' : 'Automation restricted')
      : (COLLECTION_LABELS[primary.latestCollectionStatus] || primary.latestCollectionStatus || 'Not started'));

  const trackingLabel = isArchived
    ? 'Tracking unavailable'
    : (TRACKING_LABELS[primary.automaticSynchronization] || 'Tracking off');

  const histRunning = Boolean(historical && HISTORICAL_RUNNING.has(historical.status));

  return (
    <div className="ugc-mon-cell">
      <span className={`ugc-mon-status is-${collectionTone(primary)}`}>
        <i aria-hidden="true" />
        {collectionLabel}
      </span>
      <span className={`ugc-mon-track is-${isArchived ? 'disabled' : primary.automaticSynchronization}`}>
        {trackingLabel}
      </span>
      {historical ? (
        <button
          type="button"
          className={`ugc-hist-chip${histRunning ? ' is-running' : ''}`}
          data-historical-status={historical.status}
          onClick={() => onInspect(creator)}
          title="Open details to inspect historical collection progress"
        >
          {histRunning ? <span className="ugc-mini-spinner" aria-hidden="true" /> : null}
          <span>{HISTORICAL_SHORT_LABELS[historical.status] || 'Historical details'}</span>
        </button>
      ) : null}
    </div>
  );
}

export default function DirectoryView({
  creators,
  busyId,
  onInspect,
  onAddAccountForCreator,
  onRequestVerification,
  onRequestCollection,
  onSyncNow,
  onConfigureSchedule,
  onPauseTracking,
  onResumeTracking,
  onEditAccount,
  onConfirmArchiveAccount,
  onConfirmArchiveCreator,
  onConfirmRestoreCreator,
}) {
  return (
    <div className="ugc-table-wrap">
      <table className="ugc-table ugc-inf-dir-table">
        <colgroup>
          <col className="col-identity" />
          <col className="col-audience" />
          <col className="col-coverage" />
          <col className="col-monitoring" />
          <col className="col-next-sync" />
          <col className="col-actions" />
        </colgroup>
        <thead>
          <tr>
            <th scope="col">Influencer / Account</th>
            <th scope="col">Audience</th>
            <th scope="col">Content coverage</th>
            <th scope="col">Monitoring</th>
            <th scope="col">Next sync</th>
            <th scope="col" className="is-actions"><span className="ugc-sr">Actions</span></th>
          </tr>
        </thead>
        <tbody>
          {creators.map((creator) => {
            const ig = creator.primaryInstagram;
            const primary = ig || creator.primaryAccount;
            const anyVerified = creator.accounts.some((a) => a.identityStatus === 'verified');
            const isBusy = busyId === creator.id || creator.accounts.some((a) => a.id === busyId);
            const nextSync = nextSyncDisplay(primary);
            const visibleTags = creator.tags.slice(0, 1);
            const extraTags = Math.max(0, creator.tags.length - visibleTags.length);

            return (
              <tr key={creator.id} className={creator.status === 'archived' ? 'is-archived' : undefined}>
                <td data-label="Influencer">
                  <div className="ugc-id-cell">
                    <Portrait
                      src={creator.profileImageRef}
                      name={creator.displayName}
                      seed={ig?.username || creator.displayName}
                      verified={anyVerified}
                    />
                    <div className="ugc-id-text">
                      <div className="ugc-id-title-row">
                        <Link className="ugc-id-name" to={`/ugc/admin/creators/${creator.id}`} title={creator.displayName}>
                          {creator.displayName}
                        </Link>
                        {creator.priority !== 'normal' ? (
                          <span className={`ugc-inf-chip is-priority-${creator.priority}`}>{creator.priority}</span>
                        ) : null}
                        {creator.status === 'archived' ? <span className="ugc-inf-archived-tag">Archived</span> : null}
                      </div>

                      {creator.accounts.length ? (
                        <div className="ugc-id-accounts">
                          {creator.accounts.map((account) => (
                            <span key={account.id} className="ugc-id-account-line">
                              <PlatformIcon platform={account.platform} size={13} />
                              <Link to={`/ugc/admin/accounts/${account.id}`} title={`@${account.username || 'unknown'} · ${account.platform}`}>
                                @{account.username || 'unknown'} · {account.platform}
                              </Link>
                            </span>
                          ))}
                        </div>
                      ) : (
                        <span className="ugc-id-sub">No platform accounts</span>
                      )}

                      <div className="ugc-id-meta">
                        <span
                          className={`ugc-verify-inline is-${creator.verification.tone}`}
                          title="GuideXpert stored identity verification, distinct from official platform verification badges."
                        >
                          <i aria-hidden="true" />
                          {creator.verification.label}
                        </span>
                        {creator.organizationName ? (
                          <span className="ugc-id-org" title={creator.organizationName}>{creator.organizationName}</span>
                        ) : null}
                        {creator.genre?.label ? (
                          <span className="ugc-id-genre" title={creator.genre.label}>{creator.genre.label}</span>
                        ) : null}
                        {visibleTags.map((tag) => (
                          <span key={tag} className="ugc-inf-chip">#{tag}</span>
                        ))}
                        {extraTags > 0 ? (
                          <button type="button" className="ugc-inf-chip is-more" onClick={() => onInspect(creator)}>
                            +{extraTags}
                          </button>
                        ) : null}
                      </div>
                    </div>
                  </div>
                </td>

                <td data-label="Audience">
                  <AudienceCell creator={creator} />
                </td>

                <td data-label="Content coverage">
                  <CoverageCell creator={creator} />
                </td>

                <td data-label="Monitoring">
                  <MonitoringCell creator={creator} onInspect={onInspect} />
                </td>

                <td data-label="Next sync">
                  <span className={`ugc-next-sync is-${nextSync.tone}`} title={nextSync.title}>
                    {nextSync.text}
                  </span>
                </td>

                <td data-label="Actions" className="is-actions">
                  <div className="ugc-row-actions-end">
                    <Link className="ugc-open-link" to={`/ugc/admin/creators/${creator.id}`}>
                      Open <LuArrowUpRight size={13} aria-hidden="true" />
                    </Link>
                    <ActionMenu name={creator.displayName} busy={isBusy} meta={ig || creator.primaryAccount}>
                      {(close) => (
                        <>
                          <button type="button" role="menuitem" onClick={() => { close(); onInspect(creator); }}>Inspect details</button>
                          {primary ? (
                            <Link role="menuitem" to={`/ugc/admin/accounts/${primary.id}`} onClick={close}>Open account</Link>
                          ) : null}
                          <Link role="menuitem" to={`/ugc/admin/creators/${creator.id}`} onClick={close}>View analytics</Link>
                          <Link role="menuitem" to={`/ugc/admin/creators/${creator.id}?section=collection`} onClick={close}>View collection progress</Link>
                          {primary ? (
                            <Link role="menuitem" to={`/ugc/admin/sync?accountId=${primary.id}`} onClick={close}>Inspect synchronization</Link>
                          ) : null}
                          <Link role="menuitem" to={`/ugc/admin/creators/${creator.id}?section=accounts`} onClick={close}>Manage accounts</Link>
                          {creator.status === 'active' ? (
                            <button type="button" role="menuitem" onClick={() => { close(); onAddAccountForCreator(creator); }}>
                              <LuPlus size={13} aria-hidden="true" /> Link platform account
                            </button>
                          ) : null}
                          {ig ? (
                            <>
                              <button
                                type="button"
                                role="menuitem"
                                title={disableReason(ig, 'verify') || undefined}
                                disabled={ig.status === 'archived' || ig.identityStatus === 'verified' || busyId === ig.id}
                                onClick={() => { close(); onRequestVerification(ig); }}
                              >
                                Verify account
                              </button>
                              <button
                                type="button"
                                role="menuitem"
                                title={disableReason(ig, 'collect') || undefined}
                                disabled={ig.status === 'archived' || ig.identityStatus !== 'verified' || busyId === ig.id}
                                onClick={() => { close(); onRequestCollection(ig); }}
                              >
                                Initial collection
                              </button>
                              <button
                                type="button"
                                role="menuitem"
                                title={disableReason(ig, 'sync') || undefined}
                                disabled={ig.status === 'archived' || busyId === ig.id}
                                onClick={() => { close(); onSyncNow(ig); }}
                              >
                                Sync now
                              </button>
                              <button
                                type="button"
                                role="menuitem"
                                title={disableReason(ig, 'schedule') || undefined}
                                disabled={ig.status === 'archived'}
                                onClick={() => { close(); onConfigureSchedule(ig); }}
                              >
                                Configure schedule
                              </button>
                              <button
                                type="button"
                                role="menuitem"
                                title={disableReason(ig, 'pause') || undefined}
                                disabled={ig.automaticSynchronization !== 'enabled'}
                                onClick={() => { close(); onPauseTracking(ig); }}
                              >
                                Pause automatic tracking
                              </button>
                              <button
                                type="button"
                                role="menuitem"
                                title={disableReason(ig, 'resume') || undefined}
                                disabled={ig.automaticSynchronization !== 'paused'}
                                onClick={() => { close(); onResumeTracking(ig); }}
                              >
                                Resume automatic tracking
                              </button>
                              <button
                                type="button"
                                role="menuitem"
                                title={disableReason(ig, 'edit') || undefined}
                                disabled={ig.status === 'archived'}
                                onClick={() => { close(); onEditAccount(ig); }}
                              >
                                Edit metadata
                              </button>
                              <Link role="menuitem" to={`/ugc/admin/comparisons?subjects=account:${ig.id}`} onClick={close}>Add to comparisons</Link>
                              <button
                                type="button"
                                role="menuitem"
                                title={disableReason(ig, 'archive') || undefined}
                                disabled={ig.status === 'archived' || busyId === ig.id}
                                onClick={() => { close(); onConfirmArchiveAccount(ig); }}
                              >
                                Archive account
                              </button>
                            </>
                          ) : null}
                          {creator.status === 'active' ? (
                            <button
                              type="button"
                              role="menuitem"
                              disabled={busyId === creator.id}
                              onClick={() => { close(); onConfirmArchiveCreator(creator); }}
                            >
                              Archive creator
                            </button>
                          ) : (
                            <button
                              type="button"
                              role="menuitem"
                              disabled={busyId === creator.id}
                              onClick={() => { close(); onConfirmRestoreCreator(creator); }}
                            >
                              Restore creator
                            </button>
                          )}
                        </>
                      )}
                    </ActionMenu>
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
