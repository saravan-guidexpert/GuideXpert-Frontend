import { Link } from 'react-router-dom';
import { LuClock } from 'react-icons/lu';
import { formatCompactNumber, formatNumber } from '../analytics/format';
import {
  COLLECTION_LABELS,
  collectionTone,
  countText,
  disableReason,
  identityLabel,
  identityTone,
  monitoringLine,
  shortWhen,
  TRACKING_LABELS,
} from './constants';
import { ActionMenu, PlatformGlyph, Portrait } from './sharedUi';

export default function AccountsView({
  accounts,
  busyId,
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
      <table className="ugc-table ugc-inf-table ugc-unified-table">
        <thead>
          <tr>
            <th>Account</th>
            <th>Creator</th>
            <th>Audience</th>
            <th>Collection</th>
            <th>Verification</th>
            <th>Synchronization</th>
            <th><span className="ugc-sr">Actions</span></th>
          </tr>
        </thead>
        <tbody>
          {accounts.map((row) => {
            const isYouTube = row.platform === 'youtube';
            const followersKnown = !isYouTube && row.followersAvailable && Number.isFinite(row.followers);
            const subscribersKnown = isYouTube && row.subscribersAvailable && Number.isFinite(row.subscribers);
            const audienceText = followersKnown
              ? `${formatNumber(row.followers)} followers`
              : (subscribersKnown ? `${formatCompactNumber(row.subscribers)} subscribers` : 'Unavailable');
            const audienceKnown = followersKnown || subscribersKnown;
            const collectedKnown = Number.isInteger(row.collectedContent);
            const reportedKnown = row.providerReportedPostsAvailable && Number.isFinite(row.providerReportedPosts);
            const tracking = row.status === 'archived' ? '' : row.automaticSynchronization;

            return (
              <tr key={row.id} className={row.status === 'archived' ? 'is-archived' : undefined}>
                <td data-label="Account">
                  <div className="ugc-creator">
                    <Portrait
                      src={row.profileImageRef}
                      name={row.displayName || row.username}
                      seed={row.username || row.displayName}
                      verified={row.identityStatus === 'verified'}
                    />
                    <div className="ugc-inf-id-block">
                      <Link className="ugc-inf-name-link" to={`/ugc/admin/accounts/${row.id}`}>
                        <strong>@{row.username || 'unknown'}</strong>
                      </Link>
                      <span className={`ugc-inf-acct-pill is-${row.platform}`}>
                        <PlatformGlyph platform={row.platform} size={13} />
                        <span>{isYouTube ? 'YouTube' : 'Instagram'}</span>
                      </span>
                    </div>
                  </div>
                </td>
                <td data-label="Creator">
                  <div className="ugc-inf-id-block">
                    <Link className="ugc-inf-name-link" to={`/ugc/admin/creators/${row.creatorId}`}>
                      {row.creatorName || 'Unnamed creator'}
                    </Link>
                    {row.organizationName ? <span className="ugc-inf-org">{row.organizationName}</span> : null}
                  </div>
                </td>
                <td data-label="Audience">
                  <span className={`ugc-inf-audience is-${row.platform}${audienceKnown ? '' : ' is-missing'}`}>
                    {audienceText}
                  </span>
                </td>
                <td data-label="Collection">
                  <div className="ugc-inf-content">
                    <strong className={`ugc-inf-state is-${collectionTone(row)}`}>
                      {isYouTube
                        ? (row.status === 'archived' ? 'Archived' : (collectedKnown && row.collectedContent > 0 ? 'Stored observations' : 'Manual / restricted'))
                        : (COLLECTION_LABELS[row.latestCollectionStatus] || row.latestCollectionStatus || 'Not started')}
                    </strong>
                    <span><b>{countText(row.collectedContent, collectedKnown)}</b> collected</span>
                    <span className="is-reported">
                      {reportedKnown ? `${countText(row.providerReportedPosts, true)} provider-reported` : 'Provider-reported unavailable'}
                    </span>
                  </div>
                </td>
                <td data-label="Verification">
                  <span className={`ugc-inf-identity is-${identityTone(row.identityStatus)}`}>
                    <i aria-hidden="true" />
                    {identityLabel(row.identityStatus)}
                  </span>
                </td>
                <td data-label="Synchronization">
                  <div className="ugc-inf-monitor">
                    <span className={`ugc-inf-auto is-${tracking || 'disabled'}`}>
                      {TRACKING_LABELS[tracking] || (row.status === 'archived' ? 'Archived' : 'Unavailable')}
                    </span>
                    <span className="ugc-inf-next">
                      <LuClock size={12} aria-hidden="true" />
                      {monitoringLine(row)}
                    </span>
                    <span className="ugc-inf-last">
                      Last sync: {row.lastSuccessfulSynchronization ? shortWhen(row.lastSuccessfulSynchronization) : 'Not recorded'}
                    </span>
                  </div>
                </td>
                <td data-label="Actions">
                  <div className="ugc-inf-row-actions">
                    <Link className="ugc-action is-open" to={`/ugc/admin/accounts/${row.id}`}>Analytics</Link>
                    <ActionMenu name={row.username ? `@${row.username}` : row.creatorName} busy={busyId === row.id} meta={row}>
                      {(close) => (
                        <>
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
                              disabled
                              title="YouTube automation and verification stay restricted per operational policy."
                            >
                              Automation restricted (YouTube)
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
