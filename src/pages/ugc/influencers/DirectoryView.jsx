import { Link } from 'react-router-dom';
import { LuArrowRight, LuClock, LuPlus } from 'react-icons/lu';
import { formatCompactNumber, formatNumber } from '../analytics/format';
import {
  COLLECTION_LABELS,
  collectionTone,
  countText,
  disableReason,
  HISTORICAL_LABELS,
  historicalProgressLine,
  monitoringLine,
  shortWhen,
  TRACKING_LABELS,
} from './constants';
import { ActionMenu, PlatformGlyph, Portrait } from './sharedUi';
import { percent } from './workspaceModel';

function AudienceColumn({ creator }) {
  if (!creator.accounts.length) return <span className="ugc-inf-audience is-missing">No accounts</span>;
  const items = [];
  for (const account of creator.accounts) {
    if (account.platform === 'instagram') {
      items.push({
        id: account.id,
        platform: 'instagram',
        known: account.followersAvailable && Number.isFinite(account.followers),
        text: account.followersAvailable && Number.isFinite(account.followers)
          ? `${formatNumber(account.followers)} followers`
          : 'Unavailable',
        title: account.followersAvailable && Number.isFinite(account.followers)
          ? `${formatNumber(account.followers)} Instagram followers`
          : 'Instagram followers unavailable',
      });
    } else if (account.platform === 'youtube') {
      items.push({
        id: account.id,
        platform: 'youtube',
        known: account.subscribersAvailable && Number.isFinite(account.subscribers),
        text: account.subscribersAvailable && Number.isFinite(account.subscribers)
          ? `${formatCompactNumber(account.subscribers)} subscribers`
          : 'Unavailable',
        title: account.subscribersAvailable && Number.isFinite(account.subscribers)
          ? `${formatNumber(account.subscribers)} YouTube subscribers`
          : 'YouTube subscribers unavailable',
      });
    }
  }
  const allMissing = items.every((item) => !item.known);
  if (allMissing) {
    return <span className="ugc-inf-audience is-missing">Unavailable</span>;
  }
  return (
    <div className="ugc-inf-audience-stack">
      {items.map((item) => (
        <span
          key={item.id}
          className={`ugc-inf-audience is-${item.platform === 'youtube' ? 'yt' : 'ig'}${item.known ? '' : ' is-missing'}`}
          title={item.title}
        >
          {item.text}
        </span>
      ))}
    </div>
  );
}

function ContentColumn({ creator }) {
  const collectedKnown = Number.isInteger(creator.totalCollected);
  const single = creator.accounts.length === 1 ? creator.accounts[0] : null;
  const reportedKnown = single && single.providerReportedPostsAvailable && Number.isFinite(single.providerReportedPosts);
  const coverage = collectedKnown && reportedKnown ? percent(creator.totalCollected, single.providerReportedPosts) : null;
  const perPlatformReported = !single
    ? creator.accounts.filter((a) => a.providerReportedPostsAvailable && Number.isFinite(a.providerReportedPosts))
    : [];

  return (
    <div className="ugc-inf-content">
      <span><b>{countText(creator.totalCollected, collectedKnown)}</b> collected</span>
      {single ? (
        <span className="is-reported">
          {reportedKnown ? `${countText(single.providerReportedPosts, true)} provider-reported` : 'Provider-reported unavailable'}
        </span>
      ) : perPlatformReported.length ? (
        perPlatformReported.map((account) => (
          <span key={account.id} className="is-reported">
            {countText(account.providerReportedPosts, true)} {account.platform} reported
          </span>
        ))
      ) : (
        <span className="is-reported">Provider-reported unavailable</span>
      )}
      {coverage != null ? (
        <span
          className="ugc-inf-bar"
          role="img"
          aria-label={`${coverage}% of provider-reported posts collected`}
          title={`${coverage}% of provider-reported posts collected`}
        >
          <i style={{ width: `${coverage}%` }} />
        </span>
      ) : null}
    </div>
  );
}

function MonitoringColumn({ creator }) {
  const ig = creator.primaryInstagram;
  const primary = ig || creator.primaryAccount;
  const historical = creator.accounts.find((a) => a.historicalCollection)?.historicalCollection || null;

  if (!primary) {
    return (
      <div className="ugc-inf-monitor">
        <strong className="ugc-inf-state is-neutral">No accounts linked</strong>
        <span className="ugc-inf-next">Link an Instagram or YouTube account</span>
      </div>
    );
  }

  const tracking = primary.status === 'archived' ? '' : primary.automaticSynchronization;
  const collectionLabel = primary.platform === 'youtube'
    ? (primary.collectedContent > 0 ? 'Stored observations' : 'Manual / restricted')
    : (COLLECTION_LABELS[primary.latestCollectionStatus] || primary.latestCollectionStatus || 'Not started');

  return (
    <div className="ugc-inf-monitor">
      <strong className={`ugc-inf-state is-${collectionTone(primary)}`}>{collectionLabel}</strong>
      <span className="ugc-inf-next"><LuClock size={12} aria-hidden="true" />{monitoringLine(primary)}</span>
      {creator.lastSuccessfulSynchronization ? (
        <span className="ugc-inf-last">Last sync: {shortWhen(creator.lastSuccessfulSynchronization)}</span>
      ) : null}
      {tracking === 'paused' || tracking === 'disabled' || tracking === 'enabled' ? (
        <span className={`ugc-inf-auto is-${tracking}`}>
          {TRACKING_LABELS[tracking] || tracking}
        </span>
      ) : null}
      {historical ? (
        <div className="ugc-inf-hist" data-historical-status={historical.status}>
          <strong>{HISTORICAL_LABELS[historical.status] || 'Historical collection'}</strong>
          <span>{historicalProgressLine(historical)}</span>
          {percent(historical.stored, historical.reported) != null ? (
            <span className="ugc-inf-hbar" aria-hidden="true">
              <i style={{ width: `${percent(historical.stored, historical.reported)}%` }} />
            </span>
          ) : null}
          <Link to={`/ugc/admin/creators/${creator.id}?section=collection`}>
            View collection progress<LuArrowRight size={12} aria-hidden="true" />
          </Link>
        </div>
      ) : null}
    </div>
  );
}

export default function DirectoryView({
  creators,
  busyId,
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
      <table className="ugc-table ugc-inf-table ugc-unified-table">
        <thead>
          <tr>
            <th>Influencer</th>
            <th>Connected accounts</th>
            <th>Audience</th>
            <th>Content</th>
            <th>Verification</th>
            <th>Monitoring</th>
            <th><span className="ugc-sr">Actions</span></th>
          </tr>
        </thead>
        <tbody>
          {creators.map((creator) => {
            const ig = creator.primaryInstagram;
            const anyVerified = creator.accounts.some((a) => a.identityStatus === 'verified');
            const isBusy = busyId === creator.id || creator.accounts.some((a) => a.id === busyId);
            return (
              <tr key={creator.id} className={creator.status === 'archived' ? 'is-archived' : undefined}>
                <td data-label="Influencer">
                  <div className="ugc-creator">
                    <Portrait
                      src={creator.profileImageRef}
                      name={creator.displayName}
                      seed={ig?.username || creator.displayName}
                      verified={anyVerified}
                    />
                    <div className="ugc-inf-id-block">
                      <Link className="ugc-inf-name-link" to={`/ugc/admin/creators/${creator.id}`}>
                        <strong>{creator.displayName}</strong>
                      </Link>
                      {creator.organizationName ? (
                        <span className="ugc-inf-org">{creator.organizationName}</span>
                      ) : null}
                      {(creator.priority !== 'normal' || creator.tags.length > 0 || creator.genre) ? (
                        <div className="ugc-inf-badges">
                          {creator.priority !== 'normal' ? (
                            <span className={`ugc-inf-chip is-priority-${creator.priority}`}>{creator.priority}</span>
                          ) : null}
                          {creator.genre ? (
                            <span className="ugc-inf-chip is-genre">{creator.genre.label}</span>
                          ) : null}
                          {creator.tags.slice(0, 3).map((tag) => (
                            <span key={tag} className="ugc-inf-chip">#{tag}</span>
                          ))}
                        </div>
                      ) : null}
                    </div>
                  </div>
                </td>
                <td data-label="Connected accounts">
                  {creator.accounts.length ? (
                    <div className="ugc-inf-accounts-col">
                      {creator.accounts.map((account) => (
                        <div key={account.id} className={`ugc-inf-acct-pill is-${account.platform}`}>
                          <PlatformGlyph platform={account.platform} size={13} />
                          <Link to={`/ugc/admin/accounts/${account.id}`}>
                            @{account.username || 'unknown'} · {account.platform}
                          </Link>
                          {account.status === 'archived' ? <em className="ugc-account-note">Archived</em> : null}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <span className="ugc-inf-audience is-missing">No accounts linked</span>
                  )}
                </td>
                <td data-label="Audience">
                  <AudienceColumn creator={creator} />
                </td>
                <td data-label="Content">
                  <ContentColumn creator={creator} />
                </td>
                <td data-label="Verification">
                  <div className="ugc-inf-verify-col">
                    <span className={`ugc-inf-identity is-${creator.verification.tone}`}>
                      <i aria-hidden="true" />
                      {creator.verification.label}
                    </span>
                    {creator.status === 'archived' ? (
                      <span className="ugc-inf-archived-tag">Creator archived</span>
                    ) : null}
                  </div>
                </td>
                <td data-label="Monitoring">
                  <MonitoringColumn creator={creator} />
                </td>
                <td data-label="Actions">
                  <div className="ugc-inf-row-actions">
                    <Link className="ugc-action is-open" to={`/ugc/admin/creators/${creator.id}`}>Open</Link>
                    <ActionMenu name={creator.displayName} busy={isBusy} meta={ig || creator.primaryAccount}>
                      {(close) => (
                        <>
                          <Link role="menuitem" to={`/ugc/admin/creators/${creator.id}`} onClick={close}>View analytics</Link>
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
