import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { LuPlus, LuSearch } from 'react-icons/lu';
import {
  archiveUgcCreator,
  archiveUgcCreatorAccount,
  archiveUgcInfluencer,
  configureUgcInfluencerSchedule,
  getUgcAnalyticsOverview,
  getUgcAutomationOverview,
  getUgcGenreWorkspace,
  getUgcOperationsHistory,
  getUgcOperationsOverview,
  listUgcAnalyticsCreators,
  listUgcCreators,
  listUgcInfluencers,
  postUgcOperation,
  requestUgcInfluencerCollection,
  requestUgcInfluencerVerification,
  restoreUgcCreator,
  restoreUgcCreatorAccount,
  updateUgcInfluencer,
} from '../../utils/adminApi';
import { formatNumber, formatTimestamp } from './analytics/format';
import InfluencerOnboarding from './InfluencerOnboarding';
import AccountsView from './influencers/AccountsView';
import DirectoryView from './influencers/DirectoryView';
import { HISTORICAL_RUNNING } from './influencers/constants';
import { ConfirmDialog, WorkspaceDialog } from './influencers/sharedUi';
import TrackingView from './influencers/TrackingView';
import {
  buildUnifiedCreators,
  filterAccounts,
  filterCreators,
  flattenAccountRows,
  sortAccounts,
  sortCreators,
} from './influencers/workspaceModel';

const VIEWS = [
  ['directory', 'Directory'],
  ['accounts', 'Accounts'],
  ['tracking', 'Tracking'],
];

const PAGE_LIMIT = 10;

async function fetchAllCreators(status) {
  const first = await listUgcCreators({ status: status || 'active', page: '1', limit: '100' });
  if (!first?.success) return first;
  const creators = [...(first.data?.creators || [])];
  const total = first.data?.total || creators.length;
  const pages = Math.min(5, Math.ceil(total / 100));
  if (pages > 1) {
    const rest = await Promise.all(
      Array.from({ length: pages - 1 }, (_, index) => listUgcCreators({ status: status || 'active', page: String(index + 2), limit: '100' })),
    );
    for (const pageResult of rest) {
      if (pageResult?.success && pageResult.data?.creators) {
        creators.push(...pageResult.data.creators);
      }
    }
  }
  return { success: true, data: { ...first.data, creators } };
}

export default function InfluencerManagement() {
  const [params, setParams] = useSearchParams();
  const [bundle, setBundle] = useState(null);
  const [loadedKey, setLoadedKey] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [onboardingState, setOnboardingState] = useState(null); // null | { initialCreator?: object }
  const [editing, setEditing] = useState(null);
  const [scheduling, setScheduling] = useState(null);
  const [confirming, setConfirming] = useState(null);
  const [busyId, setBusyId] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);

  const rawView = params.get('view') || 'directory';
  const view = VIEWS.some(([id]) => id === rawView) ? rawView : 'directory';
  const page = Number(params.get('page') || 1);
  const filterQ = params.get('q') || '';
  const filterStatus = params.get('status') || 'active';
  const filterPlatform = params.get('platform') || '';
  const filterVerification = params.get('verification') || '';
  const filterSync = params.get('synchronization') || '';
  const filterPriority = params.get('priority') || '';
  const filterSort = params.get('sort') || 'updated';
  const currentPageNum = Number.isInteger(page) && page > 0 ? page : 1;
  const filters = {
    view,
    q: filterQ,
    status: filterStatus,
    platform: filterPlatform,
    verification: filterVerification,
    synchronization: filterSync,
    priority: filterPriority,
    sort: filterSort,
    page: currentPageNum,
  };
  const filtersActive = Boolean(
    filterQ
    || filterStatus !== 'active'
    || filterPlatform
    || filterVerification
    || filterSync
    || filterPriority
    || filterSort !== 'updated',
  );

  const fetchKey = `${filters.status}|${view === 'tracking' ? 'tracking' : 'dir'}|${refreshKey}`;
  const loading = loadedKey !== fetchKey;
  const awaitingDirectory = loading && !bundle;

  function write(next) {
    const query = new URLSearchParams();
    const merged = { ...filters, ...next };
    Object.entries(merged).forEach(([key, value]) => {
      if (!value) return;
      if (key === 'view' && value === 'directory') return;
      if (key === 'status' && value === 'active') return;
      if (key === 'sort' && value === 'updated') return;
      if (key === 'page' && Number(value) === 1) return;
      query.set(key, String(value));
    });
    setParams(query);
  }

  useEffect(() => {
    let active = true;
    let timer = 0;
    const statusParam = filters.status || 'active';

    Promise.all([
      listUgcInfluencers({ status: statusParam, page: 1, limit: 100 }),
      fetchAllCreators(statusParam),
      listUgcAnalyticsCreators({ page: 1, pageSize: '50' }),
      getUgcAnalyticsOverview(),
      getUgcOperationsOverview({}),
      getUgcOperationsHistory({}),
      view === 'tracking' ? getUgcAutomationOverview() : Promise.resolve(null),
      getUgcGenreWorkspace({}),
    ]).then(([infRes, creatorsRes, analyticsRes, overviewRes, opsRes, historyRes, autoRes, genreRes]) => {
      if (!active) return;

      const infFailed = infRes && !infRes.success;
      const creatorsFailed = creatorsRes && !creatorsRes.success;
      if (infFailed && creatorsFailed) {
        setBundle(null);
        setError(infRes?.message || creatorsRes?.message || 'The influencer directory could not be loaded.');
        setLoadedKey(fetchKey);
        return;
      }

      const influencers = infRes?.success ? (infRes.data?.influencers || []) : [];
      const creators = creatorsRes?.success ? (creatorsRes.data?.creators || []) : [];
      const analyticsCreators = analyticsRes?.success ? (analyticsRes.data?.creators || []) : [];
      const operationsAccounts = opsRes?.success ? (opsRes.data?.accounts || []) : [];
      const history = historyRes?.success ? (historyRes.data?.history || []) : [];
      const automation = autoRes?.success ? autoRes.data : null;
      const automationAccounts = automation?.accounts?.rows || [];
      const genreData = genreRes?.success ? genreRes.data : null;

      setError('');
      setBundle({
        creators,
        influencers,
        analyticsCreators,
        operationsAccounts,
        automationAccounts,
        automation,
        history,
        genreData,
        infSummary: infRes?.success ? infRes.data?.summary : null,
        analyticsOverview: overviewRes?.success ? overviewRes.data?.overview : null,
        collectionAdmission: infRes?.success ? infRes.data?.collectionAdmission : null,
      });
      setLoadedKey(fetchKey);

      const running = influencers.some((row) => HISTORICAL_RUNNING.has(row.historicalCollection?.status));
      if (running) {
        timer = window.setTimeout(() => {
          if (active) setRefreshKey((value) => value + 1);
        }, 10000);
      }
    });

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [fetchKey, filters.status, view]);

  const unifiedCreators = useMemo(() => {
    if (!bundle) return [];
    return buildUnifiedCreators(bundle);
  }, [bundle]);

  const allAccounts = useMemo(() => flattenAccountRows(unifiedCreators), [unifiedCreators]);

  const filterCriteria = {
    q: filterQ,
    status: filterStatus,
    platform: filterPlatform,
    verification: filterVerification,
    synchronization: filterSync,
    priority: filterPriority,
    sort: filterSort,
  };
  const filteredCreators = sortCreators(filterCreators(unifiedCreators, filterCriteria), filterSort);
  const filteredAccounts = sortAccounts(filterAccounts(allAccounts, filterCriteria), filterSort);

  const activeItems = view === 'directory' ? filteredCreators : filteredAccounts;
  const totalCount = activeItems.length;
  const pages = Math.max(1, Math.ceil(totalCount / PAGE_LIMIT));
  const currentPage = Math.min(filters.page, pages);
  const pagedCreators = filteredCreators.slice((currentPage - 1) * PAGE_LIMIT, currentPage * PAGE_LIMIT);
  const pagedAccounts = filteredAccounts.slice((currentPage - 1) * PAGE_LIMIT, currentPage * PAGE_LIMIT);

  async function runAction(id, action, successMessage) {
    setBusyId(id);
    setNotice('');
    setError('');
    const response = await action();
    setBusyId('');
    if (!response?.success) {
      setError(response?.message || 'The action was not completed.');
      return false;
    }
    setNotice(response.message || response.data?.message || successMessage || 'The action was recorded.');
    setRefreshKey((value) => value + 1);
    return true;
  }

  function requestCollection(row) {
    const admission = bundle?.collectionAdmission;
    if (admission && admission.eligible === false) {
      const next = admission.nextEligibleAt ? ` Next eligible time: ${formatTimestamp(admission.nextEligibleAt, 'Asia/Kolkata')} IST.` : '';
      setError(`${admission.message}${next}`);
      return;
    }
    runAction(row.id, () => requestUgcInfluencerCollection(row.id));
  }

  const summary = useMemo(() => {
    const ov = bundle?.analyticsOverview;
    const infSum = bundle?.infSummary;
    if (!ov && !infSum) return null;
    const ig = ov?.instagramAccounts;
    const yt = ov?.youtubeAccounts;
    const trackedAccounts = Number.isFinite(ig) && Number.isFinite(yt) ? ig + yt : infSum?.registered;
    return [
      ['Active creators', Number.isFinite(ov?.activeCreators) ? ov.activeCreators : unifiedCreators.filter((c) => c.status === 'active').length],
      ['Tracked accounts', trackedAccounts, Number.isFinite(ig) && Number.isFinite(yt) ? `${formatNumber(ig)} IG · ${formatNumber(yt)} YT` : null],
      ['Verified', Number.isFinite(infSum?.verified) ? infSum.verified : ov?.verifiedAccounts],
      ['Auto-monitored', infSum?.monitored],
      ['Pending collection', infSum?.pendingInitialCollection],
    ].filter(([, value]) => Number.isFinite(value));
  }, [bundle, unifiedCreators]);

  const admission = bundle?.collectionAdmission;
  const showAdmission = admission?.eligible === false && Boolean(admission.message || admission.nextEligibleAt);
  const activeCreatorsForModal = useMemo(
    () => unifiedCreators.filter((c) => c.status === 'active'),
    [unifiedCreators],
  );

  return (
    <div className="ugc-influencers">
      <header className="ugc-inf-head">
        <div>
          <p className="ugc-eyebrow">Influencer operations</p>
          <h1>Influencers<span className="ugc-inf-period" aria-hidden="true">.</span></h1>
          <p>Manage creators, connected Instagram and YouTube accounts, verification, and monitoring schedules.</p>
        </div>
        <button
          type="button"
          className="ugc-btn is-primary"
          onClick={() => { setOnboardingState({ initialCreator: null }); setNotice(''); setError(''); }}
        >
          <LuPlus size={16} aria-hidden="true" /> Add influencer
        </button>
      </header>

      {summary && summary.length ? (
        <section className="ugc-inf-metrics" aria-label="Influencer summary">
          {summary.map(([label, value, detail]) => (
            <article key={label}>
              <span>{label}</span>
              <strong>{formatNumber(value)}</strong>
              {detail ? <em className="ugc-inf-metric-detail">{detail}</em> : null}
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
        <header className="ugc-inf-dir-head ugc-unified-dir-head">
          <div className="ugc-unified-title-row">
            <div>
              <h2 id="ugc-inf-directory-title">
                {view === 'directory' ? 'Influencer directory' : view === 'accounts' ? 'Connected accounts' : 'Tracking & monitoring'}
              </h2>
              <p>{bundle ? `${formatNumber(totalCount)} ${totalCount === 1 ? 'record' : 'records'}` : 'Loading'}</p>
            </div>
            <nav className="ugc-view-tabs" aria-label="Workspace views">
              {VIEWS.map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  className={`ugc-view-tab${view === id ? ' is-active' : ''}`}
                  aria-current={view === id ? 'page' : undefined}
                  onClick={() => write({ view: id, page: 1 })}
                >
                  {label}
                </button>
              ))}
            </nav>
          </div>
        </header>

        <form
          className="ugc-inf-toolbar"
          key={`${filters.q}|${filters.status}|${filters.platform}|${filters.verification}|${filters.synchronization}|${filters.priority}|${filters.sort}`}
          onSubmit={(event) => {
            event.preventDefault();
            const form = new FormData(event.currentTarget);
            write({
              q: String(form.get('q') || ''),
              status: String(form.get('status') || 'active'),
              platform: String(form.get('platform') || ''),
              verification: String(form.get('verification') || ''),
              synchronization: String(form.get('synchronization') || ''),
              priority: String(form.get('priority') || ''),
              sort: String(form.get('sort') || 'updated'),
              page: 1,
            });
          }}
        >
          <label className="ugc-inf-search">
            <span className="ugc-sr">Search</span>
            <LuSearch size={15} aria-hidden="true" />
            <input name="q" defaultValue={filters.q} placeholder="Search creator, @username, organization, or tag" aria-label="Search by name, username, organization, or tag" />
          </label>
          <label className="ugc-inf-filter">
            <span className="ugc-sr">Record status</span>
            <select name="status" aria-label="Record status" defaultValue={filters.status}>
              <option value="active">Active</option>
              <option value="archived">Archived</option>
              <option value="all">All records</option>
            </select>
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
          <label className="ugc-inf-filter">
            <span className="ugc-sr">Sort</span>
            <select name="sort" aria-label="Sort order" defaultValue={filters.sort}>
              <option value="updated">Recently updated</option>
              <option value="name">Name (A–Z)</option>
              <option value="priority">Priority</option>
              <option value="collected">Collected content</option>
              <option value="followers">Instagram followers</option>
            </select>
          </label>
          <button type="submit" className="ugc-btn">Apply</button>
          {filtersActive ? (
            <button
              type="button"
              className="ugc-btn"
              onClick={() => write({ q: '', status: 'active', platform: '', verification: '', synchronization: '', priority: '', sort: 'updated', page: 1 })}
            >
              Reset
            </button>
          ) : null}
        </form>

        {awaitingDirectory ? (
          <div className="ugc-inf-skel-list" role="status" aria-label="Loading influencers">
            <p className="ugc-sr">Loading influencers</p>
            <div className="ugc-skel is-row" />
            <div className="ugc-skel is-row" />
            <div className="ugc-skel is-row" />
          </div>
        ) : null}

        {!awaitingDirectory && activeItems.length === 0 ? (
          <div className="ugc-state">
            <h3>{filtersActive ? 'No matching records' : 'No influencers yet'}</h3>
            <p>{filtersActive ? 'No creators or accounts match these filters.' : 'Add an influencer or creator to start tracking social accounts.'}</p>
          </div>
        ) : null}

        {!awaitingDirectory && view === 'directory' && pagedCreators.length > 0 ? (
          <DirectoryView
            creators={pagedCreators}
            busyId={busyId}
            onAddAccountForCreator={(creator) => setOnboardingState({ initialCreator: creator })}
            onRequestVerification={(row) => runAction(row.id, () => requestUgcInfluencerVerification(row.id))}
            onRequestCollection={requestCollection}
            onSyncNow={(row) => runAction(row.id, () => postUgcOperation(row.id, 'synchronize', {}))}
            onConfigureSchedule={(row) => setScheduling(row)}
            onPauseTracking={(row) => runAction(row.id, () => configureUgcInfluencerSchedule(row.id, { cadence: row.cadence === 'manual_only' ? 'twice_daily_ist' : (row.cadence || 'twice_daily_ist'), enabled: true, paused: true }))}
            onResumeTracking={(row) => runAction(row.id, () => configureUgcInfluencerSchedule(row.id, { cadence: row.cadence || 'twice_daily_ist', enabled: true, paused: false }))}
            onEditAccount={(row) => setEditing(row)}
            onConfirmArchiveAccount={(row) => setConfirming({ type: 'archive-account', row })}
            onConfirmArchiveCreator={(creator) => setConfirming({ type: 'archive-creator', creator })}
            onConfirmRestoreCreator={(creator) => setConfirming({ type: 'restore-creator', creator })}
          />
        ) : null}

        {!awaitingDirectory && view === 'accounts' && pagedAccounts.length > 0 ? (
          <AccountsView
            accounts={pagedAccounts}
            busyId={busyId}
            onRequestVerification={(row) => runAction(row.id, () => requestUgcInfluencerVerification(row.id))}
            onRequestCollection={requestCollection}
            onSyncNow={(row) => runAction(row.id, () => postUgcOperation(row.id, 'synchronize', {}))}
            onConfigureSchedule={(row) => setScheduling(row)}
            onPauseTracking={(row) => runAction(row.id, () => configureUgcInfluencerSchedule(row.id, { cadence: row.cadence === 'manual_only' ? 'twice_daily_ist' : (row.cadence || 'twice_daily_ist'), enabled: true, paused: true }))}
            onResumeTracking={(row) => runAction(row.id, () => configureUgcInfluencerSchedule(row.id, { cadence: row.cadence || 'twice_daily_ist', enabled: true, paused: false }))}
            onEditAccount={(row) => setEditing(row)}
            onConfirmArchiveAccount={(row) => setConfirming({ type: 'archive-account', row })}
            onConfirmRestoreAccount={(row) => setConfirming({ type: 'restore-account', row })}
          />
        ) : null}

        {!awaitingDirectory && view === 'tracking' && pagedAccounts.length > 0 ? (
          <TrackingView
            accounts={pagedAccounts}
            automation={bundle?.automation || null}
            busyId={busyId}
            onPauseTracking={(row) => runAction(row.id, () => configureUgcInfluencerSchedule(row.id, { cadence: row.cadence === 'manual_only' ? 'twice_daily_ist' : (row.cadence || 'twice_daily_ist'), enabled: true, paused: true }))}
            onResumeTracking={(row) => runAction(row.id, () => configureUgcInfluencerSchedule(row.id, { cadence: row.cadence || 'twice_daily_ist', enabled: true, paused: false }))}
            onSyncNow={(row) => runAction(row.id, () => postUgcOperation(row.id, 'synchronize', {}))}
            onConfigureSchedule={(row) => setScheduling(row)}
          />
        ) : null}

        <footer className="ugc-pager">
          <p>{bundle ? `Showing ${formatNumber(totalCount)} results` : 'Showing results'}</p>
          <nav className="ugc-pager-controls" aria-label="Influencer pagination">
            <button type="button" className="ugc-btn" disabled={currentPage <= 1 || loading} onClick={() => write({ page: currentPage - 1 })}>Previous</button>
            <span>{currentPage} of {bundle ? pages : '…'}</span>
            <button type="button" className="ugc-btn" disabled={!bundle || currentPage >= pages || loading} onClick={() => write({ page: currentPage + 1 })}>Next</button>
          </nav>
        </footer>
      </section>

      {onboardingState ? (
        <InfluencerOnboarding
          admission={bundle?.collectionAdmission}
          existingCreators={activeCreatorsForModal}
          initialCreator={onboardingState.initialCreator}
          onClose={(committed) => {
            setOnboardingState(null);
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
      {confirming?.type === 'archive-account' ? (
        <ConfirmDialog
          title={`Archive @${confirming.row.username || 'account'}?`}
          message="This archives only this social platform account and stops scheduled sync for it. The parent creator and other connected accounts stay active, and historical observations remain stored."
          confirmLabel="Archive account"
          busy={busyId === confirming.row.id}
          onCancel={() => setConfirming(null)}
          onConfirm={async () => {
            const row = confirming.row;
            const ok = await runAction(
              row.id,
              () => (row.platform === 'instagram'
                ? archiveUgcInfluencer(row.id)
                : archiveUgcCreatorAccount(row.creatorId, row.id)),
              `Account @${row.username || row.platform} was archived.`,
            );
            if (ok) setConfirming(null);
          }}
        />
      ) : null}
      {confirming?.type === 'restore-account' ? (
        <ConfirmDialog
          title={`Restore @${confirming.row.username || 'account'}?`}
          message="This restores the platform account to active status. Automatic synchronization remains separate and can be configured after restoring."
          confirmLabel="Restore account"
          tone="primary"
          busy={busyId === confirming.row.id}
          onCancel={() => setConfirming(null)}
          onConfirm={async () => {
            const row = confirming.row;
            const ok = await runAction(
              row.id,
              () => restoreUgcCreatorAccount(row.creatorId, row.id),
              `Account @${row.username || row.platform} was restored.`,
            );
            if (ok) setConfirming(null);
          }}
        />
      ) : null}
      {confirming?.type === 'archive-creator' ? (
        <ConfirmDialog
          title={`Archive creator "${confirming.creator.displayName}"?`}
          message="Archiving a creator hides the creator record from active directories while retaining all historical observations and connected accounts."
          confirmLabel="Archive creator"
          busy={busyId === confirming.creator.id}
          onCancel={() => setConfirming(null)}
          onConfirm={async () => {
            const creator = confirming.creator;
            const ok = await runAction(
              creator.id,
              () => archiveUgcCreator(creator.id),
              `Creator "${creator.displayName}" was archived.`,
            );
            if (ok) setConfirming(null);
          }}
        />
      ) : null}
      {confirming?.type === 'restore-creator' ? (
        <ConfirmDialog
          title={`Restore creator "${confirming.creator.displayName}"?`}
          message="This restores the creator identity to active status."
          confirmLabel="Restore creator"
          tone="primary"
          busy={busyId === confirming.creator.id}
          onCancel={() => setConfirming(null)}
          onConfirm={async () => {
            const creator = confirming.creator;
            const ok = await runAction(
              creator.id,
              () => restoreUgcCreator(creator.id),
              `Creator "${creator.displayName}" was restored.`,
            );
            if (ok) setConfirming(null);
          }}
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
