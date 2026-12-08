import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  LuArrowLeft,
  LuArrowUpRight,
  LuBadgeCheck,
  LuChevronDown,
  LuInstagram,
  LuEllipsis,
  LuPlus,
  LuYoutube,
} from 'react-icons/lu';
import { formatNumber, metricText, textValue } from '../format';
import { shortWhen, TRACKING_LABELS } from '../../influencers/constants';

function initials(name) {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return 'C';
  return `${parts[0][0] || ''}${parts[1]?.[0] || ''}`.toUpperCase();
}

function safeUrl(value) {
  if (!value || typeof value !== 'string') return '';
  try {
    const parsed = new URL(value);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') return parsed.href;
  } catch {
    return '';
  }
  return '';
}

function PlatformIcon({ platform }) {
  if (platform === 'youtube') return <LuYoutube size={14} aria-hidden="true" />;
  if (platform === 'instagram') return <LuInstagram size={14} aria-hidden="true" />;
  return null;
}

function resolveTrackingSummary(creatorRecord, account, influencerRows, operationsAccounts) {
  const accounts = creatorRecord?.accounts || [];
  const infById = new Map((influencerRows || []).map((r) => [r.id, r]));
  const opsById = new Map((operationsAccounts || []).map((r) => [r.accountId, r]));

  if (!account) {
    return {
      tone: 'muted',
      label: accounts.length ? `${accounts.length} connected accounts` : 'No connected account yet',
      detail: '',
    };
  }

  const inf = infById.get(account.id);
  const ops = opsById.get(account.id);

  if (account.platform === 'youtube') {
    const collection = account.youtubeCollection;
    const labels = {
      processing: 'Collecting YouTube uploads',
      completed: 'YouTube collection complete',
      blocked: 'YouTube collection blocked',
      partial: 'YouTube collection partial',
    };
    const preference = inf?.automaticSynchronization || account.automaticSynchronization;
    if (['paused', 'disabled'].includes(preference)) {
      return {
        tone: preference === 'paused' ? 'warning' : 'muted',
        label: TRACKING_LABELS[preference],
        detail: collection?.completedAt ? `Last sync ${shortWhen(collection.completedAt)}` : '',
      };
    }
    const details = [
      collection?.code === 'quota_exhausted' ? 'YouTube quota exhausted' : null,
      collection?.completedAt ? `Last sync ${shortWhen(collection.completedAt)}` : null,
      collection?.nextAt && collection.status !== 'processing' ? `Next check ${shortWhen(collection.nextAt)}` : null,
    ].filter(Boolean);
    return {
      tone: collection?.status === 'completed' ? 'success' : 'warning',
      label: labels[collection?.status] || (account.identityStatus === 'verified' ? 'Waiting for YouTube collection' : 'Waiting for YouTube verification'),
      detail: details.join(' · '),
    };
  }

  if (account.identityStatus === 'pending_verification') {
    return {
      tone: 'warning',
      label: 'Pending verification',
      detail: 'Verification required before automatic tracking',
    };
  }

  const rawState = inf?.automaticSynchronization || ops?.schedule?.automatic || '';
  if (!rawState && !inf && !ops) {
    return {
      tone: 'muted',
      label: 'Tracking status unavailable',
      detail: '',
    };
  }

  const effective = rawState || 'disabled';
  const label = TRACKING_LABELS[effective] || 'Automatic tracking off';
  const tone = effective === 'enabled' ? 'ok' : effective === 'paused' ? 'warning' : 'muted';
  const detail = inf?.lastSuccessfulSynchronization ? `Last sync ${shortWhen(inf.lastSuccessfulSynchronization)}` : '';
  return { tone, label, detail };
}

export default function ProfileHeroHeader({
  creatorName,
  creatorRecord,
  selected,
  accounts,
  influencerRows,
  operationsAccounts,
  search,
  onChange,
  onLinkAccount,
}) {
  const [bioOpen, setBioOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);
  const menuRef = useRef(null);

  useEffect(() => {
    if (!menuOpen) return undefined;
    function onPointer(event) {
      if (menuRef.current && !menuRef.current.contains(event.target)) setMenuOpen(false);
    }
    function onKey(event) {
      if (event.key === 'Escape') setMenuOpen(false);
    }
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [menuOpen]);

  const overview = selected?.accountOverview;
  const account = overview?.account;
  const profile = overview?.profile;
  const provider = overview?.providerReported;
  const collected = overview?.collected;
  const youtube = account?.platform === 'youtube';
  const handle = textValue(profile?.handle) || creatorRecord?.accounts?.[0]?.handle || '';
  const bio = textValue(profile?.biography) || textValue(profile?.description);
  const avatarUrl = !avatarFailed ? safeUrl(textValue(profile?.avatarUrl) || account?.avatarUrl || '') : '';

  const verified = account?.identityStatus === 'verified'
    || (creatorRecord?.accounts || []).some((a) => a.identityStatus === 'verified');
  const pendingVerify = !verified && account?.identityStatus === 'pending_verification';

  const platformKicker = account
    ? `CREATOR PROFILE · ${account.platform.toUpperCase()}`
    : 'CREATOR PROFILE';

  const kpis = account
    ? (youtube
      ? [
        ['Subscribers', metricText(provider?.subscribers), 'Provider-reported'],
        ['Channel views', metricText(provider?.totalViews), 'Lifetime total'],
        ['Reported videos', metricText(provider?.contentCount), 'Lifetime total'],
        ['Collected', formatNumber(collected?.tracked), `${formatNumber(collected?.owned)} owned`],
      ]
      : [
        ['Followers', metricText(provider?.followers), 'Provider-reported'],
        ['Following', metricText(provider?.following), 'Provider-reported'],
        ['Reported posts', metricText(provider?.contentCount), 'Lifetime total'],
        ['Collected', formatNumber(collected?.tracked), `${formatNumber(collected?.owned)} owned · ${formatNumber(collected?.collaboratorAssociated)} collab`],
      ])
    : [];

  const connectedCount = creatorRecord?.accounts?.length || accounts?.length || 0;
  const tracking = resolveTrackingSummary(creatorRecord, account, influencerRows, operationsAccounts);

  return (
    <div className="ugc-p3-topband">
      <div className="ugc-p3-crumbrow">
        <Link className="ugc-p3-back" to="/ugc/admin/influencers">
          <LuArrowLeft size={14} aria-hidden="true" />
          <span>All influencers</span>
        </Link>
        <div className="ugc-p3-top-actions">
          {accounts.length > 1 && account ? (
            <label className="ugc-p3-acct-select">
              <span className="ugc-sr">Account</span>
              <select value={account.id} onChange={(event) => onChange({ account: event.target.value })}>
                {accounts.map((item) => {
                  const row = item.accountOverview;
                  const name = textValue(row.profile?.handle) || row.account.platform;
                  return (
                    <option key={row.account.id} value={row.account.id}>
                      {row.account.platform === 'youtube' ? 'YouTube' : 'Instagram'} · @{String(name).replace(/^@/, '')}
                    </option>
                  );
                })}
              </select>
              <LuChevronDown size={13} aria-hidden="true" />
            </label>
          ) : null}
          {creatorRecord?.status === 'active' ? (
            <button type="button" className="ugc-p3-btn" onClick={onLinkAccount}>
              <LuPlus size={14} aria-hidden="true" />
              <span>Link account</span>
            </button>
          ) : null}
          {account ? (
            <Link
              className="ugc-p3-btn is-primary"
              to={`/ugc/admin/accounts/${account.id}${search ? `?${search}` : ''}`}
            >
              <span>Open account</span>
            </Link>
          ) : null}
          <div className="ugc-p3-overflow" ref={menuRef}>
            <button
              type="button"
              className="ugc-p3-btn is-icon"
              aria-label="Profile actions"
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((v) => !v)}
            >
              <LuEllipsis size={16} aria-hidden="true" />
            </button>
            {menuOpen ? (
              <div className="ugc-p3-menu" role="menu" aria-label="Profile actions menu">
                {account?.profileUrl ? (
                  <a
                    role="menuitem"
                    href={account.profileUrl}
                    target="_blank"
                    rel="noreferrer"
                    onClick={() => setMenuOpen(false)}
                  >
                    <span>View platform profile</span>
                    <LuArrowUpRight size={13} aria-hidden="true" />
                  </a>
                ) : null}
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => { setMenuOpen(false); onChange({ section: 'accounts' }); }}
                >
                  <span>Connected accounts</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => { setMenuOpen(false); onChange({ section: 'collection' }); }}
                >
                  <span>Collection &amp; Sync</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => { setMenuOpen(false); onChange({ section: 'settings' }); }}
                >
                  <span>Creator settings</span>
                </button>
              </div>
            ) : null}
          </div>
        </div>
      </div>

      <section className="ugc-p3-hero" aria-label="Creator profile">
        <div className="ugc-p3-hero-main">
          <div className="ugc-p3-identity">
            {avatarUrl ? (
              <img
                className="ugc-p3-avatar"
                src={avatarUrl}
                alt={creatorName}
                onError={() => setAvatarFailed(true)}
              />
            ) : (
              <span className="ugc-p3-avatar" aria-hidden="true">{initials(creatorName)}</span>
            )}
            <div className="ugc-p3-who">
              <div className="ugc-p3-kicker-row">
                <span className="ugc-p3-kicker">{platformKicker}</span>
                {creatorRecord?.organizationName ? (
                  <>
                    <span className="ugc-p3-org-sep" aria-hidden="true">·</span>
                    <span className="ugc-p3-org">{creatorRecord.organizationName}</span>
                  </>
                ) : null}
                {creatorRecord?.status === 'archived' ? (
                  <span className="ugc-p3-archived">Creator archived</span>
                ) : null}
              </div>
              <h1>{creatorName}</h1>
              <div className="ugc-p3-handle-row">
                {account ? (
                  <span className={`ugc-p3-handle is-${youtube ? 'yt' : 'ig'}`}>
                    <PlatformIcon platform={account.platform} />
                    <span>{handle ? `@${handle.replace(/^@/, '')}` : 'Handle unavailable'}</span>
                  </span>
                ) : (
                  <span className="ugc-p3-handle">
                    {connectedCount ? `${connectedCount} connected accounts` : 'No connected social accounts yet'}
                  </span>
                )}
                <span
                  className={`ugc-p3-verify ${verified ? 'is-verified' : pendingVerify ? 'is-pending' : ''}`}
                  title="Identity verification stored in GuideXpert. This is not a platform verification badge."
                >
                  {verified ? <LuBadgeCheck size={14} aria-hidden="true" /> : <i aria-hidden="true" />}
                  <span>
                    {verified
                      ? 'Verified in GuideXpert'
                      : pendingVerify
                        ? 'Pending verification'
                        : 'Verification unavailable'}
                  </span>
                </span>
              </div>
              {bio ? (
                <p className={bioOpen ? 'ugc-p3-bio is-open' : 'ugc-p3-bio'}>
                  <span>{bio}</span>
                  {bio.length > 90 ? (
                    <button type="button" onClick={() => setBioOpen((v) => !v)}>
                      {bioOpen ? 'Show less' : 'Show biography'}
                    </button>
                  ) : null}
                </p>
              ) : (
                <p className="ugc-p3-bio is-empty">No biography stored.</p>
              )}
            </div>
          </div>

          {kpis.length ? (
            <dl className="ugc-p3-hero-kpis" aria-label="Account statistics">
              {kpis.map(([label, value, detail]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd title={value === 'Unavailable' ? `${label} unavailable from the provider` : undefined}>
                    {value === 'Unavailable' ? <span aria-label={`${label} unavailable`}>—</span> : value}
                  </dd>
                  <span className="ugc-p3-hero-kpi-meta" title={detail}>{detail}</span>
                </div>
              ))}
            </dl>
          ) : null}
        </div>

        <div className="ugc-p3-hero-strip" aria-label="Connected accounts and tracking status">
          <div className="ugc-p3-tracking">
            <span className="ugc-p3-tracking-status">
              <span className={`ugc-p3-status-dot is-${tracking.tone}`} aria-hidden="true" />
              <strong>{tracking.label}</strong>
            </span>
            {tracking.detail ? <span className="ugc-p3-tracking-meta">{tracking.detail}</span> : null}
          </div>
          <div className="ugc-p3-strip-right">
            <span className="ugc-p3-acct-count">
              {connectedCount === 1
                ? '1 connected account'
                : `${formatNumber(connectedCount)} connected accounts`}
            </span>
            {account?.profileUrl ? (
              <a
                className="ugc-p3-strip-link"
                href={account.profileUrl}
                target="_blank"
                rel="noreferrer"
              >
                View platform profile <LuArrowUpRight size={12} aria-hidden="true" />
              </a>
            ) : null}
            <button
              type="button"
              className="ugc-p3-strip-link"
              onClick={() => onChange({ section: 'accounts' })}
            >
              Manage accounts <LuArrowUpRight size={12} aria-hidden="true" />
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
