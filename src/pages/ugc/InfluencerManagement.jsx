import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, useSearchParams } from 'react-router-dom';
import { LuArrowRight, LuBadgeCheck, LuClock, LuEllipsis, LuPlus, LuSearch, LuX } from 'react-icons/lu';
import {
  archiveUgcInfluencer,
  configureUgcInfluencerSchedule,
  listUgcAnalyticsCreators,
  listUgcInfluencers,
  postUgcOperation,
  requestUgcInfluencerCollection,
  requestUgcInfluencerVerification,
  updateUgcInfluencer,
} from '../../utils/adminApi';
import { formatNumber, formatTimestamp } from './analytics/format';
import InfluencerOnboarding from './InfluencerOnboarding';

const CADENCES = [
  ['twice_daily_ist', 'Twice daily, 6:00 AM and 4:00 PM IST'],
  ['manual_only', 'Manual only'],
];

const COLLECTION_LABELS = {
  pending_initial_collection: 'Pending initial collection',
  awaiting_verification: 'Awaiting verification',
  completed: 'Collected',
  not_started: 'Not started',
  archived: 'Archived',
};

const TRACKING_LABELS = {
  enabled: 'Automatic tracking on',
  paused: 'Paused',
  disabled: 'Automatic tracking off',
};

const HISTORICAL_LABELS = {
  requested: 'Historical collection requested',
  awaiting_verification: 'Historical collection waiting for verification',
  awaiting_cost_approval: 'Historical collection waiting for confirmation',
  authorized: 'Historical collection confirmed',
  queued: 'Historical collection queued',
  collecting: 'Collecting historical posts',
  ingesting: 'Storing historical posts',
  completed: 'Historical collection complete',
  partially_completed: 'Historical collection incomplete',
  budget_exhausted: 'Historical collection stopped at an earlier limit',
  failed: 'Historical collection failed',
  cancelled: 'Historical collection cancelled',
};

const HISTORICAL_RUNNING = new Set(['authorized', 'queued', 'collecting', 'ingesting']);

function metricNumber(metric) {
  if (!metric || (metric.availability !== 'present' && metric.availability !== 'zero')) return null;
  return Number.isFinite(metric.value) ? metric.value : null;
}

function countText(value, available = value != null) {
  return available && Number.isFinite(value) ? formatNumber(value) : 'Unavailable';
}

function when(value) {
  return value ? formatTimestamp(value, 'Asia/Kolkata') : 'Not scheduled';
}

function shortWhen(value) {
  if (!value) return 'Not scheduled';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Not scheduled';
  const day = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' }).format(date);
  const time = new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'Asia/Kolkata' }).format(date);
  return `${day}, ${time}`;
}

function cadenceLabel(value) {
  return CADENCES.find(([id]) => id === value)?.[1] || (value ? String(value).replaceAll('_', ' ') : 'Not set');
}

function identityLabel(status) {
  if (status === 'verified') return 'Verified';
  if (status === 'pending_verification') return 'Pending verification';
  if (status === 'verification_failed') return 'Verification failed';
  if (!status) return 'Unavailable';
  return String(status).replaceAll('_', ' ');
}

function identityTone(status) {
  if (status === 'verified') return 'verified';
  if (status === 'pending_verification') return 'pending';
  if (status === 'verification_failed') return 'failed';
  return 'other';
}

function initials(name) {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
  return (parts[0]?.[0] || 'I').toUpperCase();
}

function monitoringLine(row) {
  if (!row.nextEligibleSynchronization || row.latestCollectionStatus === 'archived' || row.status === 'archived') {
    return 'Not scheduled';
  }
  return `Next eligible: ${shortWhen(row.nextEligibleSynchronization)}`;
}

function historicalProgressLine(job) {
  const stored = formatNumber(Number.isInteger(job.stored) ? job.stored : 0);
  const reported = Number.isInteger(job.reported) ? ` of ${formatNumber(job.reported)} reported` : '';
  const detail = job.message ? `. ${job.message}` : '';
  return `${stored} stored${reported}${detail}`;
}

// A stable hue per influencer, so each avatar is recognisable at a glance.
function avatarHue(seed) {
  let hash = 0;
  for (const char of String(seed || 'x')) hash = (hash * 31 + char.charCodeAt(0)) % 360;
  return hash;
}

function Portrait({ row }) {
  const [failed, setFailed] = useState(false);
  const verified = row.identityStatus === 'verified';
  const face = row.profileImageRef && !failed
    ? <img className="ugc-inf-photo" src={row.profileImageRef} alt="" onError={() => setFailed(true)} />
    : <span className="ugc-avatar" style={{ '--hue': avatarHue(row.username || row.displayName) }} aria-hidden="true">{initials(row.displayName || row.username)}</span>;
  return (
    <span className="ugc-inf-who">
      {face}
      {verified ? <LuBadgeCheck className="ugc-inf-vbadge" size={15} aria-hidden="true" /> : null}
    </span>
  );
}

function collectionTone(row) {
  if (row.status === 'archived' || row.latestCollectionStatus === 'archived') return 'muted';
  if (row.latestCollectionStatus === 'completed') return 'ok';
  if (row.latestCollectionStatus === 'pending_initial_collection' || row.latestCollectionStatus === 'awaiting_verification') return 'wait';
  return 'neutral';
}

function percent(part, whole) {
  if (!Number.isFinite(part) || !Number.isFinite(whole) || whole <= 0) return null;
  return Math.max(0, Math.min(100, Math.round((part / whole) * 100)));
}

function mergeAnalytics(row, creators) {
  const account = (creators || []).flatMap((creator) => creator.accounts || []).find((item) => item.accountId === row.id);
  if (!account) return row;
  const followers = row.followersAvailable ? row.followers : metricNumber(account.followers);
  const posts = row.providerReportedPostsAvailable ? row.providerReportedPosts : metricNumber(account.providerReportedContentCount);
  return {
    ...row,
    followers,
    followersAvailable: followers != null,
    providerReportedPosts: posts,
    providerReportedPostsAvailable: posts != null,
    collectedContent: Number.isInteger(row.collectedContent) ? row.collectedContent : account.collected,
  };
}

function disableReason(row, action) {
  if (row.status === 'archived') return 'Archived accounts stay stored. This action is unavailable.';
  if (action === 'verify' && row.identityStatus === 'verified') return 'This identity is already verified.';
  if (action === 'collect' && row.identityStatus !== 'verified') return 'Verification has to be stored before collection.';
  if (action === 'pause' && row.automaticSynchronization !== 'enabled') return 'Automatic tracking is not on.';
  if (action === 'resume' && row.automaticSynchronization !== 'paused') return 'Tracking is not paused.';
  return '';
}

function ActionMenu({ row, busy, children }) {
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState(null);
  const buttonRef = useRef(null);
  const menuRef = useRef(null);
  const name = row.displayName || row.username || 'influencer';

  useEffect(() => {
    if (!open) return undefined;
    function onPointer(event) {
      if (menuRef.current?.contains(event.target) || buttonRef.current?.contains(event.target)) return;
      setOpen(false);
    }
    function onKey(event) {
      if (event.key === 'Escape') {
        event.preventDefault();
        setOpen(false);
        buttonRef.current?.focus();
      }
    }
    document.addEventListener('click', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('click', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;
    const first = menuRef.current?.querySelector('a, button:not([disabled])');
    first?.focus();
    return undefined;
  }, [open]);

  function toggle() {
    if (open) {
      setOpen(false);
      return;
    }
    const rect = buttonRef.current.getBoundingClientRect();
    const top = Math.min(rect.bottom + 6, window.innerHeight - 16);
    setPosition({ top, right: Math.max(8, window.innerWidth - rect.right) });
    setOpen(true);
  }

  function onMenuKey(event) {
    const items = [...event.currentTarget.querySelectorAll('a, button')];
    const index = items.indexOf(document.activeElement);
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const next = event.key === 'ArrowDown' ? (index + 1) % items.length : (index - 1 + items.length) % items.length;
      items[next]?.focus();
    }
    if (event.key === 'Home') {
      event.preventDefault();
      items[0]?.focus();
    }
    if (event.key === 'End') {
      event.preventDefault();
      items[items.length - 1]?.focus();
    }
  }

  const menu = open ? (
    <div className="ugc-inf-popover" ref={menuRef} style={position || undefined}>
      <div className="ugc-inf-popover-meta">
        <p><span>Tracking</span><b>{TRACKING_LABELS[row.automaticSynchronization] || row.automaticSynchronization || 'Unavailable'}</b></p>
        <p><span>Schedule</span><b>{cadenceLabel(row.cadence)}</b></p>
        <p><span>Last success</span><b>{when(row.lastSuccessfulSynchronization)}</b></p>
        <p><span>Next eligible</span><b>{when(row.nextEligibleSynchronization)}</b></p>
        <p><span>Synchronization</span><b>{row.automaticSynchronization || 'Unavailable'}</b></p>
        {row.status === 'archived' ? <p className="is-lock">Historical observations stay stored.</p> : null}
      </div>
      <div role="menu" aria-label={`Actions for ${name}`} onKeyDown={onMenuKey}>
        {children(() => setOpen(false))}
      </div>
    </div>
  ) : null;

  return (
    <>
      <button
        type="button"
        className="ugc-inf-icon-btn"
        ref={buttonRef}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-busy={busy || undefined}
        aria-label={`Actions for ${name}`}
        onClick={toggle}
      >
        <LuEllipsis size={16} aria-hidden="true" />
      </button>
      {menu ? createPortal(menu, document.body) : null}
    </>
  );
}

function WorkspaceDialog({ title, note, onClose, children }) {
  const ref = useRef(null);
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  });
  useEffect(() => {
    const root = ref.current;
    if (!root) return undefined;
    const previous = document.activeElement;
    const initial = root.querySelector('input, select, textarea, button') || root;
    initial.focus();
    function onKey(event) {
      if (event.key === 'Escape') {
        event.preventDefault();
        closeRef.current();
        return;
      }
      if (event.key !== 'Tab') return;
      const items = [...root.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled])')];
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      if (previous instanceof HTMLElement) previous.focus();
    };
  }, []);
  return createPortal(
    <div className="ugc-inf-modal" ref={ref}>
      <button type="button" className="ugc-inf-backdrop" aria-label="Close dialog" tabIndex={-1} onClick={onClose} />
      <div className="ugc-inf-dialog is-compact" role="dialog" aria-modal="true" aria-labelledby="ugc-inf-dialog-title">
        <header className="ugc-inf-dialog-head">
          <div>
            <p className="ugc-inf-kicker">Influencer</p>
            <h2 id="ugc-inf-dialog-title">{title}</h2>
          </div>
          <button type="button" className="ugc-inf-icon-btn" aria-label="Close" onClick={onClose}>
            <LuX size={16} aria-hidden="true" />
          </button>
        </header>
        <div className="ugc-inf-dialog-pad">
          {note ? <p className="ugc-inf-callout">{note}</p> : null}
          {children}
        </div>
      </div>
    </div>,
    document.body,
  );
}

export default function InfluencerManagement() {
  const [params, setParams] = useSearchParams();
  const [directory, setDirectory] = useState(null);
  const [loadedKey, setLoadedKey] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState(null);
  const [scheduling, setScheduling] = useState(null);
  const [busyId, setBusyId] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);

  const page = Number(params.get('page') || 1);
  const filters = {
    q: params.get('q') || '',
    platform: params.get('platform') || '',
    verification: params.get('verification') || '',
    synchronization: params.get('synchronization') || '',
    priority: params.get('priority') || '',
    page: Number.isInteger(page) && page > 0 ? page : 1,
    limit: 10,
  };
  const filtersActive = Boolean(filters.q || filters.platform || filters.verification || filters.synchronization || filters.priority);
  const requestKey = `${params.toString()}|${refreshKey}`;
  const loading = loadedKey !== requestKey;
  const awaitingDirectory = loading && !directory;

  function write(next) {
    const query = new URLSearchParams();
    Object.entries({ ...filters, ...next }).forEach(([key, value]) => {
      if (value && key !== 'limit' && !(key === 'page' && Number(value) === 1)) query.set(key, String(value));
    });
    setParams(query);
  }

  useEffect(() => {
    let active = true;
    const pageNumber = Number(params.get('page') || 1);
    const query = {
      q: params.get('q') || '',
      platform: params.get('platform') || '',
      verification: params.get('verification') || '',
      synchronization: params.get('synchronization') || '',
      priority: params.get('priority') || '',
      page: Number.isInteger(pageNumber) && pageNumber > 0 ? pageNumber : 1,
      limit: 10,
    };
    let timer = 0;
    Promise.all([
      listUgcInfluencers(query),
      listUgcAnalyticsCreators({ page: 1, pageSize: '50' }),
    ]).then(([response, analytics]) => {
      if (!active) return;
      if (!response?.success) {
        setDirectory(null);
        setError(response?.message || 'The influencer directory could not be loaded.');
        setLoadedKey(requestKey);
        return;
      }
      const creators = analytics?.success ? analytics.data?.creators || [] : [];
      setError('');
      setDirectory({
        ...response.data,
        influencers: (response.data.influencers || []).map((row) => mergeAnalytics(row, creators)),
      });
      setLoadedKey(requestKey);
      const running = (response.data.influencers || []).some((row) => HISTORICAL_RUNNING.has(row.historicalCollection?.status));
      if (running) timer = window.setTimeout(() => { if (active) setRefreshKey((value) => value + 1); }, 10000);
    });
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [params, refreshKey, requestKey]);

  async function runAction(row, action) {
    setBusyId(row.id);
    setNotice('');
    setError('');
    const response = await action();
    setBusyId('');
    if (!response?.success) {
      setError(response?.message || 'The action was not completed.');
      return;
    }
    setNotice(response.message || response.data?.message || 'The action was recorded.');
    setRefreshKey((value) => value + 1);
  }

  function requestCollection(row) {
    const admission = directory?.collectionAdmission;
    if (admission && admission.eligible === false) {
      const next = admission.nextEligibleAt ? ` Next eligible time: ${formatTimestamp(admission.nextEligibleAt, 'Asia/Kolkata')} IST.` : '';
      setError(`${admission.message}${next}`);
      return;
    }
    runAction(row, () => requestUgcInfluencerCollection(row.id));
  }

  const summary = directory?.summary;
  const rows = directory?.influencers || [];
  const pages = Math.max(1, Math.ceil((directory?.total || 0) / filters.limit));
  const admission = directory?.collectionAdmission;
  const showAdmission = admission?.eligible === false && Boolean(admission.message || admission.nextEligibleAt);

  return (
    <div className="ugc-influencers">
      <header className="ugc-inf-head">
        <div>
          <p className="ugc-eyebrow">Creator management</p>
          <h1>Influencers<span className="ugc-inf-period" aria-hidden="true">.</span></h1>
          <p>Manage influencer identities, collection readiness and monitoring schedules.</p>
        </div>
        <button type="button" className="ugc-btn is-primary" onClick={() => { setAdding(true); setNotice(''); setError(''); }}>
          <LuPlus size={16} aria-hidden="true" /> Add influencer
        </button>
      </header>

      {summary ? (
        <section className="ugc-inf-metrics" aria-label="Influencer summary">
          {[
            ['Registered', summary.registered],
            ['Verified', summary.verified],
            ['Monitored', summary.monitored],
            ['Pending verification', summary.pendingVerification],
            ['Pending collection', summary.pendingInitialCollection],
          ].map(([label, value]) => (
            <article key={label}>
              <span>{label}</span>
              <strong>{Number.isFinite(value) ? formatNumber(value) : 'Unavailable'}</strong>
            </article>
          ))}
        </section>
      ) : null}

      {showAdmission ? (
        <aside className="ugc-inf-notice" role="status">
          <strong>{String(admission.message || '').toLowerCase().includes('queued') ? 'Initial collection queued' : 'Collection notice'}</strong>
          {admission.message ? <p>{admission.message}</p> : null}
          {admission.nextEligibleAt ? <p>Next eligible time: {formatTimestamp(admission.nextEligibleAt, 'Asia/Kolkata')} IST</p> : null}
        </aside>
      ) : null}
      {notice ? <p className="ugc-inf-toast" role="status">{notice}</p> : null}
      {error ? <p className="ugc-inf-toast is-error" role="alert">{error}</p> : null}

      <section className="ugc-inf-directory" aria-labelledby="ugc-inf-directory-title">
        <header className="ugc-inf-dir-head">
          <h2 id="ugc-inf-directory-title">Influencer directory</h2>
          <p>{directory ? `${formatNumber(directory.total)} ${directory.total === 1 ? 'record' : 'records'}` : 'Loading'}</p>
        </header>
        <form
          className="ugc-inf-toolbar"
          key={`${filters.q}|${filters.platform}|${filters.verification}|${filters.synchronization}|${filters.priority}`}
          onSubmit={(event) => {
            event.preventDefault();
            const form = new FormData(event.currentTarget);
            write({
              q: String(form.get('q') || ''),
              platform: String(form.get('platform') || ''),
              verification: String(form.get('verification') || ''),
              synchronization: String(form.get('synchronization') || ''),
              priority: String(form.get('priority') || ''),
              page: 1,
            });
          }}
        >
          <label className="ugc-inf-search">
            <span className="ugc-sr">Search</span>
            <LuSearch size={15} aria-hidden="true" />
            <input name="q" defaultValue={filters.q} placeholder="Search name or username" aria-label="Search by name or username" />
          </label>
          <label className="ugc-inf-filter">
            <span className="ugc-sr">Platform</span>
            <select name="platform" aria-label="Platform filter" defaultValue={filters.platform}>
              <option value="">All platforms</option>
              <option value="instagram">Instagram</option>
              <option value="youtube">YouTube</option>
            </select>
          </label>
          <label className="ugc-inf-filter">
            <span className="ugc-sr">Verification</span>
            <select name="verification" aria-label="Verification status" defaultValue={filters.verification}>
              <option value="">Any verification</option>
              <option value="verified">Verified</option>
              <option value="pending_verification">Pending</option>
              <option value="failed">Failed</option>
            </select>
          </label>
          <label className="ugc-inf-filter">
            <span className="ugc-sr">Synchronization</span>
            <select name="synchronization" aria-label="Synchronization status" defaultValue={filters.synchronization}>
              <option value="">Any synchronization</option>
              <option value="enabled">Automatic on</option>
              <option value="paused">Paused</option>
              <option value="disabled">Automatic off</option>
              <option value="pending_initial_collection">Pending collection</option>
            </select>
          </label>
          <label className="ugc-inf-filter">
            <span className="ugc-sr">Priority</span>
            <select name="priority" aria-label="Priority filter" defaultValue={filters.priority}>
              <option value="">Any priority</option>
              <option value="high">High</option>
              <option value="normal">Normal</option>
              <option value="low">Low</option>
            </select>
          </label>
          <button type="submit" className="ugc-btn">Apply</button>
          {filtersActive ? (
            <button type="button" className="ugc-btn" onClick={() => write({ q: '', platform: '', verification: '', synchronization: '', priority: '', page: 1 })}>Reset</button>
          ) : null}
        </form>

        {awaitingDirectory ? <p className="ugc-state" role="status">Loading influencers</p> : null}
        {!awaitingDirectory && directory?.platformRestriction ? <p className="ugc-state" role="status">{directory.platformRestriction}</p> : null}
        {!awaitingDirectory && !directory?.platformRestriction && rows.length === 0 ? (
          <div className="ugc-state">
            <h3>{filtersActive ? 'No matching influencers' : 'No influencers yet'}</h3>
            <p>{filtersActive ? 'No influencers match these filters.' : 'Registered accounts will appear in this directory.'}</p>
          </div>
        ) : null}

        {!awaitingDirectory && rows.length > 0 ? (
          <div className="ugc-table-wrap">
            <table className="ugc-table ugc-inf-table">
              <thead>
                <tr>
                  <th>Influencer</th>
                  <th>Audience</th>
                  <th>Content</th>
                  <th>Identity</th>
                  <th>Monitoring</th>
                  <th><span className="ugc-sr">Actions</span></th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => {
                  const followersKnown = row.followersAvailable && Number.isFinite(row.followers);
                  const reportedKnown = row.providerReportedPostsAvailable && Number.isFinite(row.providerReportedPosts);
                  const collectedKnown = Number.isInteger(row.collectedContent);
                  const coverage = collectedKnown && reportedKnown ? percent(row.collectedContent, row.providerReportedPosts) : null;
                  const tracking = row.status === 'archived' ? '' : row.automaticSynchronization;
                  return (
                    <tr key={row.id} className={row.status === 'archived' ? 'is-archived' : undefined}>
                      <td data-label="Influencer">
                        <div className="ugc-creator">
                          <Portrait row={row} />
                          <span>
                            <strong>{row.displayName || row.username || 'Unnamed influencer'}</strong>
                            <em>@{row.username || 'unknown'} · {row.platform}</em>
                          </span>
                        </div>
                      </td>
                      <td data-label="Audience">
                        <span className={`ugc-inf-audience${followersKnown ? '' : ' is-missing'}`}>
                          {followersKnown ? `${formatNumber(row.followers)}\nfollowers` : 'Unavailable'}
                        </span>
                      </td>
                      <td data-label="Content">
                        <div className="ugc-inf-content">
                          <span><b>{countText(row.collectedContent, collectedKnown)}</b> collected</span>
                          <span className="is-reported">{reportedKnown ? `${countText(row.providerReportedPosts, true)} provider-reported` : 'Provider-reported unavailable'}</span>
                          {coverage != null ? (
                            <span className="ugc-inf-bar" role="img" aria-label={`${coverage}% of provider-reported posts collected`} title={`${coverage}% of provider-reported posts collected`}>
                              <i style={{ width: `${coverage}%` }} />
                            </span>
                          ) : null}
                        </div>
                      </td>
                      <td data-label="Identity">
                        <span className={`ugc-inf-identity is-${identityTone(row.identityStatus)}`}>
                          <i aria-hidden="true" />
                          {identityLabel(row.identityStatus)}
                        </span>
                      </td>
                      <td data-label="Monitoring">
                        <div className="ugc-inf-monitor">
                          <strong className={`ugc-inf-state is-${collectionTone(row)}`}>{COLLECTION_LABELS[row.latestCollectionStatus] || row.latestCollectionStatus || 'Not started'}</strong>
                          <span className="ugc-inf-next"><LuClock size={12} aria-hidden="true" />{monitoringLine(row)}</span>
                          {tracking === 'paused' || tracking === 'disabled' ? (
                            <span className={`ugc-inf-auto is-${tracking}`}>{tracking === 'paused' ? 'Automatic tracking paused' : 'Automatic tracking off'}</span>
                          ) : null}
                          {row.historicalCollection ? (
                            <div className="ugc-inf-hist" data-historical-status={row.historicalCollection.status}>
                              <strong>{HISTORICAL_LABELS[row.historicalCollection.status] || 'Historical collection'}</strong>
                              <span>{historicalProgressLine(row.historicalCollection)}</span>
                              {percent(row.historicalCollection.stored, row.historicalCollection.reported) != null ? (
                                <span className="ugc-inf-hbar" aria-hidden="true">
                                  <i style={{ width: `${percent(row.historicalCollection.stored, row.historicalCollection.reported)}%` }} />
                                </span>
                              ) : null}
                              <Link to={`/ugc/admin/creators/${row.creatorId}?section=collection`}>View collection progress<LuArrowRight size={12} aria-hidden="true" /></Link>
                            </div>
                          ) : null}
                        </div>
                      </td>
                      <td data-label="Actions">
                        <ActionMenu row={row} busy={busyId === row.id}>
                          {(close) => (
                            <>
                              <Link role="menuitem" to={`/ugc/admin/creators/${row.creatorId}`} onClick={close}>View analytics</Link>
                              <button type="button" role="menuitem" title={disableReason(row, 'verify') || undefined} disabled={row.status === 'archived' || row.identityStatus === 'verified' || busyId === row.id} onClick={() => { close(); runAction(row, () => requestUgcInfluencerVerification(row.id)); }}>Verify account</button>
                              <button type="button" role="menuitem" title={disableReason(row, 'collect') || undefined} disabled={row.status === 'archived' || row.identityStatus !== 'verified' || busyId === row.id} onClick={() => { close(); requestCollection(row); }}>Initial collection</button>
                              <button type="button" role="menuitem" title={disableReason(row, 'sync') || undefined} disabled={row.status === 'archived' || busyId === row.id} onClick={() => { close(); runAction(row, () => postUgcOperation(row.id, 'synchronize', {})); }}>Sync now</button>
                              <button type="button" role="menuitem" title={disableReason(row, 'schedule') || undefined} disabled={row.status === 'archived'} onClick={() => { close(); setScheduling(row); }}>Configure schedule</button>
                              <button type="button" role="menuitem" title={disableReason(row, 'pause') || undefined} disabled={row.automaticSynchronization !== 'enabled'} onClick={() => { close(); runAction(row, () => configureUgcInfluencerSchedule(row.id, { cadence: row.cadence === 'manual_only' ? 'twice_daily_ist' : (row.cadence || 'twice_daily_ist'), enabled: true, paused: true })); }}>Pause automatic tracking</button>
                              <button type="button" role="menuitem" title={disableReason(row, 'resume') || undefined} disabled={row.automaticSynchronization !== 'paused'} onClick={() => { close(); runAction(row, () => configureUgcInfluencerSchedule(row.id, { cadence: row.cadence || 'twice_daily_ist', enabled: true, paused: false })); }}>Resume automatic tracking</button>
                              <button type="button" role="menuitem" title={disableReason(row, 'edit') || undefined} disabled={row.status === 'archived'} onClick={() => { close(); setEditing(row); }}>Edit metadata</button>
                              <Link role="menuitem" to={`/ugc/admin/comparisons?subjects=account:${row.id}`} onClick={close}>Add to comparisons</Link>
                              <button type="button" role="menuitem" title={disableReason(row, 'archive') || undefined} disabled={row.status === 'archived' || busyId === row.id} onClick={() => { if (window.confirm(`Archive @${row.username || 'this influencer'}? Historical observations stay stored.`)) { close(); runAction(row, () => archiveUgcInfluencer(row.id)); } }}>Archive influencer</button>
                            </>
                          )}
                        </ActionMenu>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : null}

        <footer className="ugc-pager">
          <p>{directory ? `Showing ${formatNumber(directory.total)} results` : 'Showing results'}</p>
          <nav className="ugc-pager-controls" aria-label="Influencer pagination">
            <button type="button" className="ugc-btn" disabled={filters.page <= 1 || loading} onClick={() => write({ page: filters.page - 1 })}>Previous</button>
            <span>{filters.page} of {directory ? pages : '…'}</span>
            <button type="button" className="ugc-btn" disabled={!directory || filters.page >= pages || loading} onClick={() => write({ page: filters.page + 1 })}>Next</button>
          </nav>
        </footer>
      </section>

      {adding ? (
        <InfluencerOnboarding
          admission={directory?.collectionAdmission}
          onClose={(committed) => {
            setAdding(false);
            if (committed) setRefreshKey((value) => value + 1);
          }}
        />
      ) : null}
      {editing ? (
        <EditInfluencer
          row={editing}
          onClose={() => setEditing(null)}
          onSaved={(message) => { setEditing(null); setNotice(message); setRefreshKey((value) => value + 1); }}
        />
      ) : null}
      {scheduling ? (
        <ScheduleInfluencer
          row={scheduling}
          onClose={() => setScheduling(null)}
          onSaved={(message) => { setScheduling(null); setNotice(message); setRefreshKey((value) => value + 1); }}
        />
      ) : null}
    </div>
  );
}

function EditInfluencer({ row, onClose, onSaved }) {
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  async function onSubmit(event) {
    event.preventDefault();
    if (saving) return;
    const form = new FormData(event.currentTarget);
    setSaving(true);
    setError('');
    const response = await updateUgcInfluencer(row.id, {
      displayName: String(form.get('displayName') || ''),
      notes: String(form.get('notes') || ''),
      priority: String(form.get('priority') || 'normal'),
      tags: String(form.get('tags') || '').split(',').map((tag) => tag.trim().toLowerCase()).filter(Boolean),
    });
    setSaving(false);
    if (!response?.success) {
      setError(response?.message || 'The influencer was not updated.');
      return;
    }
    onSaved('Influencer details were updated.');
  }
  return (
    <WorkspaceDialog title={`Edit @${row.username || 'influencer'}`} onClose={onClose}>
      <form className="ugc-inf-form" onSubmit={onSubmit}>
        <label className="ugc-field-block"><span>Display name</span><input name="displayName" defaultValue={row.displayName} /></label>
        <label className="ugc-field-block"><span>Tags</span><input name="tags" defaultValue={(row.tags || []).join(', ')} /></label>
        <label className="ugc-field-block"><span>Priority</span>
          <select name="priority" aria-label="Edit priority" defaultValue={row.priority || 'normal'}>
            <option value="low">Low</option>
            <option value="normal">Normal</option>
            <option value="high">High</option>
          </select>
        </label>
        <label className="ugc-field-block"><span>Notes</span><input name="notes" defaultValue={row.managementNotes || ''} /></label>
        {error ? <p className="ugc-onboard-error" role="alert">{error}</p> : null}
        <div className="ugc-inf-foot-actions">
          <button type="button" className="ugc-btn" onClick={onClose}>Cancel</button>
          <button type="submit" className="ugc-btn is-primary" disabled={saving}>{saving ? 'Saving…' : 'Save'}</button>
        </div>
      </form>
    </WorkspaceDialog>
  );
}

function ScheduleInfluencer({ row, onClose, onSaved }) {
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [on, setOn] = useState(row.automaticSynchronization === 'enabled' || row.automaticSynchronization === 'paused' || (row.cadence !== 'manual_only' && row.identityStatus === 'verified' && row.automaticSynchronization !== 'disabled'));
  async function onSubmit(event) {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    setError('');
    const response = await configureUgcInfluencerSchedule(row.id, { cadence: on ? 'twice_daily_ist' : 'manual_only', enabled: on, paused: false });
    setSaving(false);
    if (!response?.success) {
      setError(response?.message || 'The schedule was not saved.');
      return;
    }
    onSaved(response.data?.message || (on ? 'Automatic collection is on. The latest posts are collected at 6:00 AM and 4:00 PM IST.' : 'Automatic collection is off for this influencer.'));
  }
  return (
    <WorkspaceDialog
      title={`Schedule @${row.username || 'influencer'}`}
      note="Verified influencers are collected automatically at 6:00 AM and 4:00 PM IST."
      onClose={onClose}
    >
      <form className="ugc-inf-form" onSubmit={onSubmit}>
        <label className="ugc-hist-check">
          <input type="checkbox" checked={on} onChange={(event) => setOn(event.target.checked)} aria-label="Collect automatically" />
          <span><strong>Collect automatically</strong>. The five latest posts are read and their metrics are updated at 6:00 AM and 4:00 PM IST.</span>
        </label>
        {error ? <p className="ugc-onboard-error" role="alert">{error}</p> : null}
        <div className="ugc-inf-foot-actions">
          <button type="button" className="ugc-btn" onClick={onClose}>Cancel</button>
          <button type="submit" className="ugc-btn is-primary" disabled={saving}>{saving ? 'Saving…' : 'Save'}</button>
        </div>
      </form>
    </WorkspaceDialog>
  );
}
