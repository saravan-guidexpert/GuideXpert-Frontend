import { Link } from 'react-router-dom';
import { LuArrowUpRight, LuClock } from 'react-icons/lu';
import { formatCompactNumber, formatNumber } from '../analytics/format';
import { InstagramLogo, YouTubeLogo } from '../workspace/platformLogos';
import {
  COLLECTION_LABELS,
  collectionTone,
  countText,
  disableReason,
  identityLabel,
  identityTone,
  nextSyncDisplay,
  shortWhen,
  TRACKING_LABELS,
} from './constants';
import { ActionMenu, Portrait } from './sharedUi';

function PlatformIcon({ platform, size = 13 }) {
  if (platform === 'youtube') return <YouTubeLogo size={size} />;
  if (platform === 'instagram') return <InstagramLogo size={size} />;
  return null;
}

export default function AccountsView({
  accounts,
  busyId,
  onInspect,
  onRequestVerification,
  onRequestCollection,
  onSyncNow,
  onConfigureSchedule,
  onPauseTracking,
  onResumeTracking,
  onEditAccount,
  onConfirmArchiveAccount,
  onConfirmRestoreAccount,
}) {
  return (
    <div className="ugc-table-wrap">
      <table className="ugc-table ugc-inf-acct-table">
        <colgroup>
          <col className="col-acct-identity" />
          <col className="col-acct-creator" />
          <col className="col-acct-audience" />
          <col className="col-acct-coverage" />
          <col className="col-acct-verify" />
          <col className="col-acct-sync" />
          <col className="col-actions" />
        </colgroup>
        <thead>
          <tr>
            <th scope="col">Account</th>
            <th scope="col">Creator</th>
            <th scope="col">Audience</th>
            <th scope="col">Collection</th>
            <th scope="col">Verification</th>
            <th scope="col">Synchronization</th>
            <th scope="col" className="is-actions"><span className="ugc-sr">Actions</span></th>
          </tr>
        </thead>
        <tbody>
          {accounts.map((row) => {
            const isYouTube = row.platform === 'youtube';
            const followersKnown = !isYouTube && row.followersAvailable && Number.isFinite(row.followers);
            const subscribersKnown = isYouTube && row.subscribersAvailable && Number.isFinite(row.subscribers);
            const audienceKnown = followersKnown || subscribersKnown;
            const audienceValue = followersKnown
              ? formatNumber(row.followers)
              : (subscribersKnown ? formatCompactNumber(row.subscribers) : 'Unavailable');
            const audienceUnit = followersKnown ? 'followers' : (subscribersKnown ? 'subscribers' : '');
            const collectedKnown = Number.isInteger(row.collectedContent);
            const reportedKnown = row.providerReportedPostsAvailable && Number.isFinite(row.providerReportedPosts);
            const tracking = row.status === 'archived' ? '' : row.automaticSynchronization;
            const nextSync = nextSyncDisplay(row);

            return (
              <tr key={row.id} className={row.status === 'archived' ? 'is-archived' : undefined}>
                <td data-label="Account">
                  <div className="ugc-id-cell">
                    <Portrait
                      src={row.profileImageRef}
                      name={row.displayName || row.username}
                      seed={row.username || row.displayName}
                      verified={row.identityStatus === 'verified'}
                    />
                    <div className="ugc-id-text">
                      <Link className="ugc-id-name" to={`/ugc/admin/accounts/${row.id}`} title={`@${row.username || 'unknown'}`}>
                        @{row.username || 'unknown'}
                      </Link>
                      <span className="ugc-id-account-line">
                        <PlatformIcon platform={row.platform} size={13} />
                        <span>{isYouTube ? 'YouTube' : 'Instagram'}</span>
                      </span>
                    </div>
                  </div>
                </td>
                <td data-label="Creator">
                  <div className="ugc-id-text">
                    <Link className="ugc-id-name" to={`/ugc/admin/creators/${row.creatorId}`} title={row.creatorName || 'Unnamed creator'}>
                      {row.creatorName || 'Unnamed creator'}
                    </Link>
                    {row.organizationName ? <span className="ugc-id-sub">{row.organizationName}</span> : null}
                  </div>
                </td>
                <td data-label="Audience">
                  {audienceKnown ? (
                    <div className="ugc-aud-item">
                      <strong>{audienceValue}</strong>
                      <span> {audienceUnit}</span>
                    </div>
                  ) : (
                    <span className="ugc-aud-empty">Unavailable</span>
                  )}
                </td>
                <td data-label="Collection">
                  <div className="ugc-cov-cell">
                    <span className={`ugc-mon-status is-${collectionTone(row)}`}>
                      <i aria-hidden="true" />
                      {isYouTube
                        ? (row.status === 'archived' ? 'Archived' : (collectedKnown && row.collectedContent > 0 ? 'Stored observations' : 'Restricted'))
                        : (COLLECTION_LABELS[row.latestCollectionStatus] || row.latestCollectionStatus || 'Not started')}
                    </span>
                    <div className="ugc-cov-line">
                      {collectedKnown ? (
                        <><strong>{formatNumber(row.collectedContent)}</strong> collected</>
                      ) : (
                        <strong>Collected unavailable</strong>
                      )}
                      {reportedKnown ? <span> / {countText(row.providerReportedPosts, true)} reported</span> : null}
                    </div>
                  </div>
                </td>
                <td data-label="Verification">
                  <span className={`ugc-verify-inline is-${identityTone(row.identityStatus)}`}>
                    <i aria-hidden="true" />
                    {identityLabel(row.identityStatus)}
                  </span>
                </td>
                <td data-label="Synchronization">
                  <div className="ugc-mon-cell">
                    <span className={`ugc-mon-track is-${tracking || 'disabled'}`}>
                      {TRACKING_LABELS[tracking] || (row.status === 'archived' ? 'Archived' : 'Unavailable')}
                    </span>
                    <span className={`ugc-next-sync is-${nextSync.tone}`} title={nextSync.title}>
                      <LuClock size={12} aria-hidden="true" /> {nextSync.text}
                    </span>
                    <span className="ugc-id-sub">
                      Last: {row.lastSuccessfulSynchronization ? shortWhen(row.lastSuccessfulSynchronization) : 'None'}
                    </span>
                  </div>
                </td>
                <td data-label="Actions" className="is-actions">
                  <div className="ugc-row-actions-end">
                    <Link className="ugc-open-link" to={`/ugc/admin/accounts/${row.id}`}>
                      Open <LuArrowUpRight size={13} aria-hidden="true" />
                    </Link>
                    <ActionMenu name={row.username ? `@${row.username}` : row.creatorName} busy={busyId === row.id} meta={row}>
                      {(close) => (
                        <>
                          {onInspect ? (
                            <button type="button" role="menuitem" onClick={() => { close(); onInspect(row); }}>Inspect details</button>
                          ) : null}
                          <Link role="menuitem" to={`/ugc/admin/accounts/${row.id}`} onClick={close}>Account analytics</Link>
                          <Link role="menuitem" to={`/ugc/admin/creators/${row.creatorId}`} onClick={close}>Creator workspace</Link>
                          <Link role="menuitem" to={`/ugc/admin/sync?accountId=${row.id}`} onClick={close}>Synchronization history</Link>
                          {!isYouTube ? (
                            <>
                              <button
                                type="button"
                                role="menuitem"
                                title={disableReason(row, 'verify') || undefined}
                                disabled={row.status === 'archived' || row.identityStatus === 'verified' || busyId === row.id}
                                onClick={() => { close(); onRequestVerification(row); }}
                              >
                                Verify account
                              </button>
                              <button
                                type="button"
                                role="menuitem"
                                title={disableReason(row, 'collect') || undefined}
                                disabled={row.status === 'archived' || row.identityStatus !== 'verified' || busyId === row.id}
                                onClick={() => { close(); onRequestCollection(row); }}
                              >
                                Initial collection
                              </button>
                              <button
                                type="button"
                                role="menuitem"
                                title={disableReason(row, 'sync') || undefined}
                                disabled={row.status === 'archived' || busyId === row.id}
                                onClick={() => { close(); onSyncNow(row); }}
                              >
                                Sync now
                              </button>
                              <button
                                type="button"
                                role="menuitem"
                                title={disableReason(row, 'schedule') || undefined}
                                disabled={row.status === 'archived'}
                                onClick={() => { close(); onConfigureSchedule(row); }}
                              >
                                Configure schedule
                              </button>
                              <button
                                type="button"
                                role="menuitem"
                                title={disableReason(row, 'pause') || undefined}
                                disabled={row.automaticSynchronization !== 'enabled'}
                                onClick={() => { close(); onPauseTracking(row); }}
                              >
                                Pause automatic tracking
                              </button>
                              <button
                                type="button"
                                role="menuitem"
                                title={disableReason(row, 'resume') || undefined}
                                disabled={row.automaticSynchronization !== 'paused'}
                                onClick={() => { close(); onResumeTracking(row); }}
                              >
                                Resume automatic tracking
                              </button>
                              <button
                                type="button"
                                role="menuitem"
                                title={disableReason(row, 'edit') || undefined}
                                disabled={row.status === 'archived'}
                                onClick={() => { close(); onEditAccount(row); }}
                              >
                                Edit metadata
                              </button>
                            </>
                          ) : (
                            <button
                              type="button"
                              role="menuitem"
                              disabled={row.status !== 'active' || busyId === row.id}
                              onClick={() => { close(); onConfigureSchedule(row); }}
                            >
                              Configure schedule
                            </button>
                          )}
                          <Link role="menuitem" to={`/ugc/admin/comparisons?subjects=account:${row.id}`} onClick={close}>Add to comparisons</Link>
                          {row.status === 'active' ? (
                            <button
                              type="button"
                              role="menuitem"
                              disabled={busyId === row.id}
                              onClick={() => { close(); onConfirmArchiveAccount(row); }}
                            >
                              Archive account
                            </button>
                          ) : (
                            <button
                              type="button"
                              role="menuitem"
                              disabled={busyId === row.id}
                              onClick={() => { close(); onConfirmRestoreAccount(row); }}
                            >
                              Restore account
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
