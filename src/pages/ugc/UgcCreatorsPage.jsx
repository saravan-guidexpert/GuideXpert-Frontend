import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  LuBadgeCheck,
  LuClapperboard,
  LuInfo,
  LuInstagram,
  LuLibrary,
  LuPlus,
  LuSearch,
  LuUsers,
  LuYoutube,
} from 'react-icons/lu';
import {
  archiveUgcCreator,
  archiveUgcCreatorAccount,
  createUgcCreator,
  createUgcCreatorAccount,
  getUgcAnalyticsCreator,
  getUgcAnalyticsOverview,
  getUgcCreator,
  getUgcOperationsOverview,
  listUgcAnalyticsCreators,
  listUgcCreators,
  restoreUgcCreator,
  restoreUgcCreatorAccount,
  updateUgcCreator,
  updateUgcCreatorAccount,
} from '../../utils/adminApi';
import { formatCompactNumber, formatNumber, formatTimestamp } from './analytics/format';
import InfluencerOnboarding from './InfluencerOnboarding';

const DEFAULT_FILTERS = { q: '', status: 'active', platform: '' };
const DIRECTORY_COLUMNS = [
  { label: 'Creator', width: '16%' },
  { label: 'Organization', width: '9%' },
  { label: 'Accounts', width: '15%' },
  { label: 'Audience', width: '11%' },
  { label: 'Collected', width: '12%' },
  { label: 'Status', width: '14%' },
  { label: 'Last observed', width: '10%' },
  { label: 'Actions', width: '13%' },
];

function Field({ label, required = false, children }) {
  return (
    <label className={`ugc-field-block${required ? ' is-required' : ''}`}>
      <span>{label}</span>
      {children}
    </label>
  );
}

function avatarHue(seed) {
  let hash = 0;
  for (const char of String(seed || 'x')) hash = (hash * 31 + char.charCodeAt(0)) % 360;
  return hash;
}

function initials(name) {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return 'C';
  return `${parts[0][0] || ''}${parts[1]?.[0] || ''}`.toUpperCase();
}

function metricNumber(metric) {
  if (!metric || (metric.availability !== 'present' && metric.availability !== 'zero')) return null;
  return typeof metric.value === 'number' && Number.isFinite(metric.value) ? metric.value : null;
}

function metricString(metric) {
  if (!metric || metric.availability !== 'present' || typeof metric.value !== 'string') return '';
  return metric.value.trim();
}

function platformName(platform) {
  if (platform === 'instagram') return 'Instagram';
  if (platform === 'youtube') return 'YouTube';
  return platform || 'Account';
}

function PlatformGlyph({ platform }) {
  if (platform === 'youtube') return <LuYoutube size={15} aria-hidden="true" />;
  if (platform === 'instagram') return <LuInstagram size={15} aria-hidden="true" />;
  return null;
}

function filtersModified(filters) {
  return Boolean(filters.q.trim() || filters.platform || filters.status !== 'active');
}

function isWorkspaceSummary(overview) {
  if (!overview) return false;
  return ['activeCreators', 'instagramAccounts', 'youtubeAccounts', 'verifiedAccounts', 'collectedContent']
    .every((key) => typeof overview[key] === 'number' && Number.isFinite(overview[key]));
}

function verificationSummary(creator) {
  const accounts = creator.accounts || [];
  if (!accounts.length) return creator.accountCount ? 'Review accounts' : 'No accounts';
  const verified = accounts.filter((account) => account.identityStatus === 'verified').length;
  const pending = accounts.filter((account) => account.identityStatus === 'pending_verification').length;
  const listed = accounts.length;
  if (verified === listed && creator.accountCount === listed) return 'Verified';
  if (pending === listed && creator.accountCount === listed) return 'Pending verification';
  if (verified === listed && creator.accountCount > listed) return 'Verified on listed accounts';
  const parts = [];
  if (verified) parts.push(`${verified} verified`);
  if (pending) parts.push(`${pending} pending`);
  const other = listed - verified - pending;
  if (other) parts.push(`${other} other`);
  return parts.join(' · ') || 'Review accounts';
}

function accountHandle(account, analyticsAccount) {
  return metricString(analyticsAccount?.handle) || account.handle || '';
}

function audienceFor(account, analyticsAccount) {
  const youtube = account.platform === 'youtube';
  const metric = youtube ? analyticsAccount?.subscribers : analyticsAccount?.followers;
  const unit = youtube ? 'Subscribers' : 'Followers';
  const tone = youtube ? 'yt' : account.platform === 'instagram' ? 'ig' : '';
  if (!analyticsAccount) return { key: account.id, unavailable: true, labeled: false, tone };
  const value = metricNumber(metric);
  if (value == null) return { key: account.id, unavailable: true, labeled: true, unit, tone };
  return {
    key: account.id,
    unavailable: false,
    compact: formatCompactNumber(value),
    unit,
    tone,
    full: `${formatNumber(value)} ${unit.toLowerCase()}`,
  };
}

function collectedFor(analytics) {
  const tracked = analytics?.collected?.tracked;
  if (typeof tracked !== 'number' || !Number.isFinite(tracked)) return null;
  const accounts = analytics.accounts || [];
  const provider = accounts.length === 1 ? metricNumber(accounts[0].providerReportedContentCount) : null;
  return { tracked, provider };
}

function latestObservedAt(analytics) {
  const times = (analytics?.accounts || []).map((account) => account.lastObservedAt).filter(Boolean).sort();
  return times.length ? times[times.length - 1] : null;
}

function observationParts(value, timezone) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return {
    day: new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: timezone }).format(date),
    time: new Intl.DateTimeFormat('en-IN', { hour: 'numeric', minute: '2-digit', timeZone: timezone }).format(date).toLowerCase(),
    full: `${formatTimestamp(value, timezone)} · ${timezone}`,
  };
}

function useCompactDirectory() {
  const [compact, setCompact] = useState(false);
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return undefined;
    const media = window.matchMedia('(max-width: 699px)');
    const apply = () => setCompact(media.matches);
    apply();
    media.addEventListener('change', apply);
    return () => media.removeEventListener('change', apply);
  }, []);
  return compact;
}

function CreatorForm({ onCancel, onSaved, onPartial }) {
  const [displayName, setDisplayName] = useState('');
  const [organizationName, setOrganizationName] = useState('');
  const [notes, setNotes] = useState('');
  const [instagramUrl, setInstagramUrl] = useState('');
  const [youtubeUrl, setYoutubeUrl] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  async function onSubmit(event) {
    event.preventDefault();
    if (saving) return;
    const name = displayName.trim();
    if (!name) {
      setError('Display name is required.');
      return;
    }
    if (name.length > 120) {
      setError('Display name is too long.');
      return;
    }
    if (notes.trim().length > 2000) {
      setError('Notes are too long.');
      return;
    }
    setSaving(true);
    setError('');
    const created = await createUgcCreator({
      displayName: name,
      organizationName: organizationName.trim(),
      notes: notes.trim(),
    });
    if (!created.success) {
      setError(created.message || 'The creator could not be saved.');
      setSaving(false);
      return;
    }
    const creatorId = created.data.creator.id;
    const failures = [];
    const urls = [
      ['Instagram', instagramUrl.trim()],
      ['YouTube', youtubeUrl.trim()],
    ];
    for (const [platform, profileUrl] of urls) {
      if (!profileUrl) continue;
      const linked = await createUgcCreatorAccount(creatorId, { profileUrl });
      if (!linked.success) failures.push(`${platform}: ${linked.message || 'The account was not linked.'}`);
    }
    setSaving(false);
    if (failures.length > 0) {
      onPartial(creatorId, failures);
      return;
    }
    onSaved();
  }

  return (
    <form onSubmit={onSubmit} className="ugc-form">
      <h2>Add creator</h2>
      <Field label="Display name" required>
        <input aria-required="true" value={displayName} onChange={(event) => setDisplayName(event.target.value)} />
      </Field>
      <Field label="Organization">
        <input value={organizationName} onChange={(event) => setOrganizationName(event.target.value)} />
      </Field>
      <Field label="Notes">
        <textarea rows={3} value={notes} onChange={(event) => setNotes(event.target.value)} />
      </Field>
      <Field label="Instagram profile URL">
        <input value={instagramUrl} onChange={(event) => setInstagramUrl(event.target.value)} placeholder="https://www.instagram.com/example/" />
      </Field>
      <Field label="YouTube channel URL">
        <input value={youtubeUrl} onChange={(event) => setYoutubeUrl(event.target.value)} placeholder="https://www.youtube.com/@example" />
      </Field>
      {error ? <p className="ugc-form-error" role="alert">{error}</p> : null}
      <div className="ugc-form-actions">
        <button type="submit" disabled={saving} className="ugc-btn is-primary">
          {saving ? 'Saving creator' : 'Save creator'}
        </button>
        <button type="button" onClick={onCancel} className="ugc-btn">Cancel</button>
      </div>
    </form>
  );
}

function CreatorDetail({ creatorId, notice, onBack }) {
  const [creator, setCreator] = useState(null);
  const [error, setError] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [organizationName, setOrganizationName] = useState('');
  const [notes, setNotes] = useState('');
  const [profileUrl, setProfileUrl] = useState('');
  const [analyticsAccounts, setAnalyticsAccounts] = useState([]);
  const [operations, setOperations] = useState([]);
  const [editingAccount, setEditingAccount] = useState(null);
  const [editUrl, setEditUrl] = useState('');
  const [saving, setSaving] = useState(false);

  async function load() {
    const result = await getUgcCreator(creatorId);
    if (!result.success) {
      setError(result.message || 'The creator could not be loaded.');
      return;
    }
    const next = result.data.creator;
    setCreator(next);
    setDisplayName(next.displayName);
    setOrganizationName(next.organizationName || '');
    setNotes(next.notes || '');
  }

  useEffect(() => {
    let active = true;
    getUgcCreator(creatorId).then((result) => {
      if (!active) return;
      if (!result.success) {
        setError(result.message || 'The creator could not be loaded.');
        return;
      }
      setCreator(result.data.creator);
      setDisplayName(result.data.creator.displayName);
      setOrganizationName(result.data.creator.organizationName || '');
      setNotes(result.data.creator.notes || '');
    });
    if (creatorId) {
      getUgcAnalyticsCreator(creatorId, {}).then((analytics) => {
        if (!active) return;
        const accounts = analytics.success ? analytics.data.creatorOverview?.accounts || [] : [];
        setAnalyticsAccounts(accounts);
      });
      getUgcOperationsOverview({ creatorId }).then((result) => {
        if (!active || !result.success) return;
        setOperations(result.data.accounts || []);
      });
    }
    return () => {
      active = false;
    };
  }, [creatorId]);

  async function saveCreator(event) {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    setError('');
    const result = await updateUgcCreator(creatorId, {
      displayName: displayName.trim(),
      organizationName: organizationName.trim(),
      notes: notes.trim(),
    });
    setSaving(false);
    if (!result.success) {
      setError(result.message || 'The creator could not be updated.');
      return;
    }
    setCreator(result.data.creator);
  }

  async function changeStatus(action) {
    if (saving) return;
    setSaving(true);
    setError('');
    const result = await action(creatorId);
    setSaving(false);
    if (!result.success) {
      setError(result.message || 'The creator status could not be changed.');
      return;
    }
    await load();
  }

  async function addAccount(event) {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    setError('');
    const result = await createUgcCreatorAccount(creatorId, { profileUrl: profileUrl.trim() });
    setSaving(false);
    if (!result.success) {
      setError(result.message || 'The account could not be linked.');
      return;
    }
    setProfileUrl('');
    await load();
  }

  async function saveAccount(event) {
    event.preventDefault();
    if (saving || !editingAccount) return;
    setSaving(true);
    setError('');
    const result = await updateUgcCreatorAccount(creatorId, editingAccount, { profileUrl: editUrl.trim() });
    setSaving(false);
    if (!result.success) {
      setError(result.message || 'The account could not be updated.');
      return;
    }
    setEditingAccount(null);
    setEditUrl('');
    await load();
  }

  async function changeAccount(account, action) {
    if (saving) return;
    setSaving(true);
    setError('');
    const result = await action(creatorId, account.id);
    setSaving(false);
    if (!result.success) {
      setError(result.message || 'The account status could not be changed.');
      return;
    }
    await load();
  }

  if (!creator && !error) return <p className="ugc-missing" role="status">Loading creator.</p>;
  if (!creator) return <p className="ugc-form-error" role="alert">{error}</p>;

  return (
    <div className="ugc-stack">
      <button type="button" onClick={onBack} className="ugc-btn ugc-back">Back to creators</button>
      {notice ? <p className="ugc-notice" role="status">{notice}</p> : null}
      <form onSubmit={saveCreator} className="ugc-form">
        <h2>{creator.displayName}</h2>
        <p>{creator.status === 'archived' ? 'Archived' : 'Active'}</p>
        <Field label="Display name">
          <input value={displayName} onChange={(event) => setDisplayName(event.target.value)} />
        </Field>
        <Field label="Organization">
          <input value={organizationName} onChange={(event) => setOrganizationName(event.target.value)} />
        </Field>
        <Field label="Notes">
          <textarea rows={3} value={notes} onChange={(event) => setNotes(event.target.value)} />
        </Field>
        {error ? <p className="ugc-form-error" role="alert">{error}</p> : null}
        <div className="ugc-form-actions">
          <button type="submit" disabled={saving} className="ugc-btn is-primary">Save changes</button>
          {creator.status === 'active' ? (
            <button type="button" disabled={saving} onClick={() => changeStatus(archiveUgcCreator)} className="ugc-btn">Archive creator</button>
          ) : (
            <button type="button" disabled={saving} onClick={() => changeStatus(restoreUgcCreator)} className="ugc-btn">Restore creator</button>
          )}
        </div>
      </form>
      <section className="ugc-form">
        <h2>Platform accounts</h2>
        <ul className="ugc-account-list">
          {(creator.accounts || []).map((account) => (
            <li key={account.id} className="ugc-account-card">
              <p className={`ugc-account-line is-${account.platform === 'youtube' ? 'yt' : account.platform === 'instagram' ? 'ig' : ''}`}>
                <PlatformGlyph platform={account.platform} />
                <span>{platformName(account.platform)}</span>
              </p>
              <p>{account.canonicalProfileUrl}</p>
              <p>
                {account.identityStatus === 'verified' ? 'Verified' : 'Pending verification'}
                {' · '}
                {account.status === 'archived' ? 'Archived account' : 'Active account'}
                {' · '}
                {(operations.find((row) => row.accountId === account.id)?.blockers || [
                  account.identityStatus !== 'verified' ? 'Account not verified.' : null,
                  analyticsAccounts.some((row) => row.accountOverview?.account?.id === account.id && row.accountOverview?.observation?.latestObservedAt) ? null : 'No analytics collected.',
                  'Live execution is disabled.',
                ].filter(Boolean)).join(' · ')}
              </p>
              <div className="ugc-inline-actions">
                {['Verify account', 'Collect data', 'Refresh profile', 'Refresh content'].map((label) => (
                  <button key={label} type="button" className="ugc-btn" disabled title="Live execution is disabled.">
                    {label}
                  </button>
                ))}
                <Link className="ugc-btn" to={`/ugc/admin/sync?accountId=${account.id}`}>View synchronization history</Link>
                <p>Automatic synchronization {operations.find((row) => row.accountId === account.id)?.schedule?.automatic === 'enabled' ? 'enabled' : operations.find((row) => row.accountId === account.id)?.schedule?.automatic === 'paused' ? 'paused' : 'inactive'}.</p>
                {account.status === 'active' ? (
                  <button type="button" className="ugc-btn" onClick={() => changeAccount(account, archiveUgcCreatorAccount)}>Archive account</button>
                ) : (
                  <button type="button" className="ugc-btn" onClick={() => changeAccount(account, restoreUgcCreatorAccount)}>Restore account</button>
                )}
                {account.identityStatus !== 'verified' && account.status === 'active' && (
                  <button type="button" className="ugc-btn" onClick={() => { setEditingAccount(account.id); setEditUrl(account.canonicalProfileUrl); }}>Edit URL</button>
                )}
              </div>
            </li>
          ))}
          {(creator.accounts || []).length === 0 ? <li className="ugc-missing">No platform accounts are linked.</li> : null}
        </ul>
        {editingAccount ? (
          <form onSubmit={saveAccount} className="ugc-add-account">
            <Field label="Profile URL">
              <input value={editUrl} onChange={(event) => setEditUrl(event.target.value)} />
            </Field>
            <button type="submit" disabled={saving} className="ugc-btn is-primary">Save account</button>
          </form>
        ) : null}
        <form onSubmit={addAccount} className="ugc-add-account">
          <input className="ugc-control" aria-label="New profile URL" value={profileUrl} onChange={(event) => setProfileUrl(event.target.value)} placeholder="https://www.instagram.com/example/" />
          <button type="submit" disabled={saving} className="ugc-btn">Add account</button>
        </form>
      </section>
    </div>
  );
}

function Identity({ creator }) {
  return (
    <div className="ugc-creator is-directory">
      <span className="ugc-avatar" style={{ '--hue': avatarHue(creator.displayName) }} aria-hidden="true">{initials(creator.displayName)}</span>
      <span>
        <strong title={creator.displayName}>{creator.displayName}</strong>
      </span>
    </div>
  );
}

function Organization({ creator }) {
  const name = String(creator.organizationName || '').trim();
  if (!name) return <span className="ugc-missing">Not assigned</span>;
  return <span className="ugc-handle" title={name}>{name}</span>;
}

function Accounts({ creator, analytics, onOpen }) {
  const accounts = creator.accounts || [];
  if (!accounts.length) return <span className="ugc-missing">{creator.accountCount ? 'Review accounts' : 'No accounts'}</span>;
  const byId = new Map((analytics?.accounts || []).map((account) => [account.accountId, account]));
  const hidden = Math.max(0, (creator.accountCount || accounts.length) - accounts.length);
  return (
    <div className="ugc-accounts">
      {accounts.map((account) => {
        const handle = accountHandle(account, byId.get(account.id));
        const tone = account.platform === 'youtube' ? 'yt' : account.platform === 'instagram' ? 'ig' : '';
        return (
          <span key={account.id} className={`ugc-account-line${tone ? ` is-${tone}` : ''}`}>
            <PlatformGlyph platform={account.platform} />
            <span className="ugc-sr">{platformName(account.platform)}</span>
            <span className="ugc-handle" title={handle || 'Handle unavailable'}>{handle || 'Handle unavailable'}</span>
            {account.status === 'archived' ? <em className="ugc-account-note">Archived</em> : null}
            {account.onboardingStage && account.onboardingStage !== 'active' ? <em className="ugc-account-note">{account.onboardingStage.replaceAll('_', ' ')}</em> : null}
          </span>
        );
      })}
      {hidden > 0 ? (
        <button type="button" className="ugc-more" onClick={onOpen}>
          {hidden} more linked {hidden === 1 ? 'account' : 'accounts'}
        </button>
      ) : null}
    </div>
  );
}

function Audience({ creator, analytics }) {
  const accounts = creator.accounts || [];
  if (!accounts.length) return <span className="ugc-missing">No accounts</span>;
  if (!analytics) return <span className="ugc-missing">Unavailable</span>;
  const byId = new Map((analytics.accounts || []).map((account) => [account.accountId, account]));
  return (
    <div className="ugc-audiences">
      {accounts.map((account) => {
        const item = audienceFor(account, byId.get(account.id));
        if (item.unavailable) {
          return (
            <span key={item.key} className="ugc-missing">
              Unavailable
              {item.labeled ? <span className="ugc-unit"> {item.unit}</span> : null}
            </span>
          );
        }
        return (
          <span key={item.key} className={`ugc-audience${item.tone ? ` is-${item.tone}` : ''}`} title={item.full}>
            <strong>{item.compact}</strong>
            <span className="ugc-unit">{item.unit}</span>
            <span className="ugc-sr">{item.full}</span>
          </span>
        );
      })}
    </div>
  );
}

function Collected({ analytics }) {
  const collected = collectedFor(analytics);
  if (!collected) return <span className="ugc-missing">Unavailable</span>;
  return (
    <span className="ugc-collected">
      <span className="ugc-num">{formatNumber(collected.tracked)}</span>
      <span className="ugc-sub">Collected items</span>
      {collected.provider != null ? <span className="ugc-sub">{formatNumber(collected.provider)} provider-reported</span> : null}
      {collected.provider ? (
        <span
          className="ugc-cbar"
          role="img"
          aria-label={`${Math.min(100, Math.round((collected.tracked / collected.provider) * 100))}% of provider-reported items collected`}
        >
          <i style={{ width: `${Math.max(3, Math.min(100, (collected.tracked / collected.provider) * 100))}%` }} />
        </span>
      ) : null}
    </span>
  );
}

function StatusCell({ creator }) {
  const verification = verificationSummary(creator);
  const active = creator.status !== 'archived';
  const tone = verification === 'Verified' ? 'ok' : verification === 'Pending verification' ? 'wait' : 'muted';
  return (
    <div className="ugc-status">
      <span className={`ugc-pill is-${tone}`} title="Identity verification stored in GuideXpert. This is not a platform verification badge.">
        {verification === 'Verified' ? <LuBadgeCheck size={13} aria-hidden="true" /> : <i className="ugc-dot" aria-hidden="true" />}
        <span>{verification}</span>
      </span>
      <span className="ugc-status-line">
        <i className={`ugc-dot${active ? ' is-live' : ''}`} aria-hidden="true" />
        <span>{active ? 'Active' : 'Archived'}</span>
      </span>
    </div>
  );
}

function Observed({ analytics, timezone }) {
  const parts = observationParts(latestObservedAt(analytics), timezone);
  if (!parts) return <span className="ugc-missing">No observation</span>;
  return (
    <span className="ugc-stamp" title={parts.full}>
      <b>{parts.day}</b>
      <span>{parts.time}</span>
    </span>
  );
}

function RowActions({ creator, onOpen }) {
  return (
    <div className="ugc-row-actions">
      <button type="button" className="ugc-action is-open" onClick={onOpen}>Open</button>
      {creator.status === 'active' ? (
        <Link className="ugc-action" to={`/ugc/admin/creators/${creator.id}`} aria-label="View analytics">Analytics</Link>
      ) : null}
    </div>
  );
}

function SummaryMetric({ icon, label, value, detail, hint }) {
  return (
    <article title={hint}>
      <div className="ugc-metric-label">
        <span className="ugc-metric-icon" aria-hidden="true">{icon({ size: 16 })}</span>
        <span>{label}</span>
      </div>
      <strong>{value}</strong>
      {detail ? <em>{detail}</em> : null}
    </article>
  );
}

function DirectoryState({ title, description, action }) {
  return (
    <div className="ugc-state">
      <h3>{title}</h3>
      <p>{description}</p>
      {action || null}
    </div>
  );
}

export default function UgcCreatorsPage() {
  const [params] = useSearchParams();
  const timezone = params.get('tz') || 'Asia/Kolkata';
  const compact = useCompactDirectory();
  const listRequest = useRef(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);
  const [q, setQ] = useState('');
  const [status, setStatus] = useState(DEFAULT_FILTERS.status);
  const [platform, setPlatform] = useState(DEFAULT_FILTERS.platform);
  const [applied, setApplied] = useState(DEFAULT_FILTERS);
  const [page, setPage] = useState(1);
  const [mode, setMode] = useState('list');
  const [selectedId, setSelectedId] = useState(null);
  const [notice, setNotice] = useState('');
  const [analyticsByCreator, setAnalyticsByCreator] = useState({});
  const [summary, setSummary] = useState(null);
  const [summaryState, setSummaryState] = useState('loading');

  async function loadSummary() {
    const response = await getUgcAnalyticsOverview();
    if (!response?.success || !isWorkspaceSummary(response.data?.overview)) {
      setSummary(null);
      setSummaryState('unavailable');
      return;
    }
    setSummary(response.data.overview);
    setSummaryState('ready');
  }

  async function load(nextPage, filters) {
    const requestId = ++listRequest.current;
    const response = await listUgcCreators({
      q: filters.q,
      status: filters.status,
      platform: filters.platform,
      page: nextPage,
    });
    if (requestId !== listRequest.current) return;
    setLoading(false);
    if (!response?.success) {
      setError(response?.message || 'The creator directory could not be retrieved.');
      setResult(null);
      setAnalyticsByCreator({});
      return;
    }
    setError('');
    setApplied(filters);
    setResult(response.data);
    if (typeof response.data?.page === 'number') setPage(response.data.page);
    const analytics = await listUgcAnalyticsCreators({
      q: filters.q || undefined,
      platform: filters.platform || undefined,
      page: nextPage,
      pageSize: '20',
    });
    if (requestId !== listRequest.current) return;
    if (!analytics?.success) {
      setAnalyticsByCreator({});
      return;
    }
    const next = {};
    for (const row of analytics.data.creators || []) next[row.creatorId] = row;
    setAnalyticsByCreator(next);
  }

  function requestDirectory(nextPage, filters) {
    setLoading(true);
    setError('');
    setPage(nextPage);
    setApplied(filters);
    load(nextPage, filters);
  }

  useEffect(() => {
    let active = true;
    const requestId = ++listRequest.current;
    listUgcCreators({ status: 'active', page: 1 }).then((response) => {
      if (!active || requestId !== listRequest.current) return;
      setLoading(false);
      if (!response?.success) {
        setError(response?.message || 'The creator directory could not be retrieved.');
        setResult(null);
        return;
      }
      setResult(response.data);
      listUgcAnalyticsCreators({ page: 1, pageSize: '20' }).then((analytics) => {
        if (!active || requestId !== listRequest.current || !analytics?.success) return;
        const next = {};
        for (const row of analytics.data.creators || []) next[row.creatorId] = row;
        setAnalyticsByCreator(next);
      });
    });
    getUgcAnalyticsOverview().then((response) => {
      if (!active) return;
      if (!response?.success || !isWorkspaceSummary(response.data?.overview)) {
        setSummary(null);
        setSummaryState('unavailable');
        return;
      }
      setSummary(response.data.overview);
      setSummaryState('ready');
    });
    return () => {
      active = false;
    };
  }, []);

  function openCreate() {
    setMode('create');
    setNotice('');
  }

  function openCreator(creatorId) {
    setSelectedId(creatorId);
    setNotice('');
    setMode('detail');
  }

  function applyFilters(event) {
    event.preventDefault();
    setMode('list');
    requestDirectory(1, { q, status, platform });
  }

  function changeStatus(value) {
    setStatus(value);
    requestDirectory(1, { q, status: value, platform });
  }

  function changePlatform(value) {
    setPlatform(value);
    requestDirectory(1, { q, status, platform: value });
  }

  function clearFilters() {
    setQ('');
    setStatus(DEFAULT_FILTERS.status);
    setPlatform(DEFAULT_FILTERS.platform);
    requestDirectory(1, DEFAULT_FILTERS);
  }

  function goTo(nextPage) {
    requestDirectory(nextPage, applied);
  }

  const creators = result?.creators || [];
  const total = typeof result?.total === 'number' ? result.total : 0;
  const limit = result?.limit || 20;
  const currentPage = result?.page || page;
  const pageCount = Math.max(1, Math.ceil(total / limit));
  const rangeStart = total === 0 ? 0 : ((currentPage - 1) * limit) + 1;
  const rangeEnd = Math.min(currentPage * limit, total);
  const modified = filtersModified(applied);
  const trackedAccounts = summary ? summary.instagramAccounts + summary.youtubeAccounts : 0;

  return (
    <div className="ugc-stack">
      {mode === 'list' ? (
        <header className="ugc-intro">
          <div>
            <p className="ugc-eyebrow">Creator management</p>
            <h1>Creators</h1>
            <p>Manage your creator network, connected social accounts, and observed performance.</p>
            <p>Verified influencers are collected automatically at 6:00 AM and 4:00 PM IST. Manage it from Automation settings.</p>
          </div>
          <div className="ugc-onboard-actions">
            <button type="button" className="ugc-btn is-primary" onClick={() => setMode('onboard')}>
              <LuPlus size={15} aria-hidden="true" /> Add influencer
            </button>
            <button type="button" className="ugc-btn" onClick={openCreate}>
              <LuPlus size={15} aria-hidden="true" /> Add creator
            </button>
          </div>
        </header>
      ) : null}

      {mode === 'list' && summaryState === 'loading' ? <div className="ugc-skel is-strip" role="status" aria-label="Loading creator summary" /> : null}
      {mode === 'list' && summaryState === 'ready' && summary ? (
        <section className="ugc-strip" aria-label="Creator summary">
          <SummaryMetric icon={LuUsers} label="Active creators" value={formatNumber(summary.activeCreators)} detail="With an active record" hint="Creators with an active record. This is the workspace total, not the filtered page." />
          <SummaryMetric icon={LuClapperboard} label="Tracked accounts" value={formatNumber(trackedAccounts)} detail={`${formatNumber(summary.instagramAccounts)} Instagram · ${formatNumber(summary.youtubeAccounts)} YouTube`} hint="Instagram and YouTube accounts are counted separately and never combined." />
          <SummaryMetric icon={LuBadgeCheck} label="Verified accounts" value={formatNumber(summary.verifiedAccounts)} detail={`of ${formatNumber(trackedAccounts)} tracked`} hint="Accounts whose stored identity status is verified. This is not a platform verification badge." />
          <SummaryMetric icon={LuLibrary} label="Collected content" value={formatNumber(summary.collectedContent)} detail="Distinct linked content" hint="Distinct content linked to tracked accounts. This is a collected sample, not complete account history." />
        </section>
      ) : null}

      {mode === 'onboard' ? <InfluencerOnboarding onClose={() => { setMode('list'); requestDirectory(page, applied); }} /> : null}
      {mode === 'create' ? (
        <CreatorForm
          onCancel={() => setMode('list')}
          onSaved={() => { setMode('list'); requestDirectory(page, applied); loadSummary(); }}
          onPartial={(creatorId, failures) => {
            setSelectedId(creatorId);
            setNotice(`The creator was saved, but an account was not linked. ${failures.join(' ')}`);
            setMode('detail');
          }}
        />
      ) : null}
      {mode === 'detail' && selectedId ? (
        <CreatorDetail creatorId={selectedId} notice={notice} onBack={() => { setMode('list'); setNotice(''); requestDirectory(page, applied); loadSummary(); }} />
      ) : null}

      {mode === 'list' ? (
        <section className="ugc-grid-card ugc-cdir" aria-busy={loading ? 'true' : 'false'}>
          <div className="ugc-dir-head">
            <div>
              <h2>Creator directory</h2>
              <p>Explore and manage tracked creator records.</p>
              <p>Verification and collection are run from the Influencers page.</p>
            </div>
            {result && !error ? <span className="ugc-count">{formatNumber(total)} {total === 1 ? 'creator' : 'creators'}</span> : null}
          </div>
          <form className="ugc-dir-tools" onSubmit={applyFilters}>
            <label className={`ugc-dir-search${q.trim() ? ' is-set' : ''}`}>
              <LuSearch aria-hidden="true" />
              <span className="ugc-sr">Search creators</span>
              <input value={q} onChange={(event) => setQ(event.target.value)} placeholder="Search creators or organizations" />
            </label>
            <label>
              <span className="ugc-sr">Status</span>
              <select className={`ugc-dir-select${status !== 'active' ? ' is-set' : ''}`} value={status} onChange={(event) => changeStatus(event.target.value)}>
                <option value="active">Active</option>
                <option value="archived">Archived</option>
                <option value="all">All</option>
              </select>
            </label>
            <label className={`ugc-dir-filter${platform === 'instagram' ? ' is-ig' : platform === 'youtube' ? ' is-yt' : ''}`}>
              <span className="ugc-sr">Platform</span>
              {platform === 'instagram' ? <LuInstagram aria-hidden="true" /> : null}
              {platform === 'youtube' ? <LuYoutube aria-hidden="true" /> : null}
              <select className={`ugc-dir-select${platform ? ' is-set' : ''}`} value={platform} onChange={(event) => changePlatform(event.target.value)}>
                <option value="">Any platform</option>
                <option value="instagram">Instagram</option>
                <option value="youtube">YouTube</option>
              </select>
            </label>
            <button type="submit" className="ugc-btn" disabled={loading}>Search</button>
            {modified ? <button type="button" className="ugc-btn" onClick={clearFilters}>Clear filters</button> : null}
          </form>

          {loading ? (
            <div role="status" aria-label="Loading creators">
              <p className="ugc-sr">Loading creators</p>
              {[0, 1, 2].map((row) => <div key={row} className="ugc-skel is-row" />)}
            </div>
          ) : null}
          {!loading && error ? (
            <DirectoryState
              title="Unable to load creators"
              description={error}
              action={<button type="button" className="ugc-btn" onClick={() => requestDirectory(page, applied)}>Try again</button>}
            />
          ) : null}
          {!loading && !error && creators.length === 0 ? (
            modified ? (
              <DirectoryState
                title="No matching creators"
                description="Try adjusting the search or selected filters."
                action={<button type="button" className="ugc-btn" onClick={clearFilters}>Clear filters</button>}
              />
            ) : (
              <DirectoryState
                title="No creators yet"
                description="Add a creator to begin organizing tracked social accounts."
                action={<button type="button" className="ugc-btn is-primary" onClick={openCreate}><LuPlus size={15} aria-hidden="true" /> Add creator</button>}
              />
            )
          ) : null}
          {!loading && !error && creators.length > 0 && compact ? (
            <div className="ugc-creator-list">
              {creators.map((creator) => (
                <article key={creator.id} className="ugc-creator-card">
                  <header>
                    <Identity creator={creator} />
                    <RowActions creator={creator} onOpen={() => openCreator(creator.id)} />
                  </header>
                  <dl className="ugc-card-grid">
                    <div>
                      <dt>Organization</dt>
                      <dd><Organization creator={creator} /></dd>
                    </div>
                    <div>
                      <dt>Accounts</dt>
                      <dd><Accounts creator={creator} analytics={analyticsByCreator[creator.id]} onOpen={() => openCreator(creator.id)} /></dd>
                    </div>
                    <div>
                      <dt>Audience</dt>
                      <dd><Audience creator={creator} analytics={analyticsByCreator[creator.id]} /></dd>
                    </div>
                    <div>
                      <dt>Collected</dt>
                      <dd><Collected analytics={analyticsByCreator[creator.id]} /></dd>
                    </div>
                    <div>
                      <dt>Status</dt>
                      <dd><StatusCell creator={creator} /></dd>
                    </div>
                    <div>
                      <dt>Last observed</dt>
                      <dd><Observed analytics={analyticsByCreator[creator.id]} timezone={timezone} /></dd>
                    </div>
                  </dl>
                </article>
              ))}
            </div>
          ) : null}
          {!loading && !error && creators.length > 0 && !compact ? (
            <div className="ugc-table-wrap">
              <table className="ugc-table is-creators">
                <caption className="ugc-sr">Creators</caption>
                <colgroup>
                  {DIRECTORY_COLUMNS.map((column) => <col key={column.label} style={{ width: column.width }} />)}
                </colgroup>
                <thead>
                  <tr>
                    {DIRECTORY_COLUMNS.map((column) => <th key={column.label} scope="col">{column.label}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {creators.map((creator) => (
                    <tr key={creator.id} className={creator.status === 'archived' ? 'is-archived' : undefined}>
                      <td><Identity creator={creator} /></td>
                      <td><Organization creator={creator} /></td>
                      <td><Accounts creator={creator} analytics={analyticsByCreator[creator.id]} onOpen={() => openCreator(creator.id)} /></td>
                      <td><Audience creator={creator} analytics={analyticsByCreator[creator.id]} /></td>
                      <td><Collected analytics={analyticsByCreator[creator.id]} /></td>
                      <td><StatusCell creator={creator} /></td>
                      <td><Observed analytics={analyticsByCreator[creator.id]} timezone={timezone} /></td>
                      <td><RowActions creator={creator} onOpen={() => openCreator(creator.id)} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}
          {!loading && !error && total > 0 ? (
            <footer className="ugc-pager">
              <p>{formatNumber(rangeStart)}–{formatNumber(rangeEnd)} of {formatNumber(total)}</p>
              <nav className="ugc-pager-controls" aria-label="Pagination">
                <button type="button" className="ugc-btn" disabled={currentPage <= 1} onClick={() => goTo(currentPage - 1)}>Previous</button>
                <span>Page {currentPage} of {pageCount}</span>
                <button type="button" className="ugc-btn" disabled={currentPage >= pageCount} onClick={() => goTo(currentPage + 1)}>Next</button>
              </nav>
            </footer>
          ) : null}
        </section>
      ) : null}

      {mode === 'list' && result && !error ? (
        <section className="ugc-coverage">
          <details>
            <summary><LuInfo size={16} aria-hidden="true" /> How these figures are counted</summary>
            <ul>
              <li>Instagram followers and YouTube subscribers stay on their own accounts and are never added together.</li>
              <li>Collected items are distinct linked content, not complete account history. A provider-reported total is a lifetime count for one account.</li>
              <li>A missing audience or observation is unavailable. It is not counted as zero.</li>
              <li>Verification is the identity status stored in GuideXpert, not a platform verification badge.</li>
            </ul>
          </details>
        </section>
      ) : null}
    </div>
  );
}
