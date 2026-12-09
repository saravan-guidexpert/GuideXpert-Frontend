import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { LuPlus, LuSearch, LuSlidersHorizontal, LuX } from 'react-icons/lu';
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
import InfluencerInspectorDrawer from './influencers/InfluencerInspectorDrawer';
import KpiSummaryGrid from './influencers/KpiSummaryGrid';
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
const DIRECTORY_MAX_PAGES = 10;
const DIRECTORY_PAGE_SIZE = 100;
// Returning to the window reloads the directory only when its last load finished at least this long ago.
const FOCUS_REFRESH_MIN_MS = 60000;

const FILTER_VALUE_LABELS = {
  status: { archived: 'Archived', all: 'All records' },
  platform: { instagram: 'Instagram', youtube: 'YouTube' },
  verification: { verified: 'Verified', pending_verification: 'Pending', failed: 'Failed' },
  synchronization: {
    enabled: 'Automatic on',
    paused: 'Paused',
    disabled: 'Automatic off',
    pending_initial_collection: 'Pending collection',
  },
  priority: { high: 'High', normal: 'Normal', low: 'Low' },
  sort: {
    name: 'Name (A–Z)',
    priority: 'Priority',
    collected: 'Collected content',
    followers: 'Instagram followers',
  },
};

function buildActiveChips({ q, status, platform, verification, synchronization, priority, sort }) {
  const chips = [];
  if (q) chips.push({ key: 'q', label: 'Search', value: q, resetValue: '' });
  if (status && status !== 'active') chips.push({ key: 'status', label: 'Status', value: FILTER_VALUE_LABELS.status[status] || status, resetValue: 'active' });
  if (platform) chips.push({ key: 'platform', label: 'Platform', value: FILTER_VALUE_LABELS.platform[platform] || platform, resetValue: '' });
  if (verification) chips.push({ key: 'verification', label: 'Verification', value: FILTER_VALUE_LABELS.verification[verification] || verification, resetValue: '' });
  if (synchronization) chips.push({ key: 'synchronization', label: 'Sync', value: FILTER_VALUE_LABELS.synchronization[synchronization] || synchronization, resetValue: '' });
  if (priority) chips.push({ key: 'priority', label: 'Priority', value: FILTER_VALUE_LABELS.priority[priority] || priority, resetValue: '' });
  if (sort && sort !== 'updated') chips.push({ key: 'sort', label: 'Sort', value: FILTER_VALUE_LABELS.sort[sort] || sort, resetValue: 'updated' });
  return chips;
}

async function fetchPagedCollection(fetchPage, extractList, extractTotal, maxPages = DIRECTORY_MAX_PAGES) {
  const first = await fetchPage(1);
  if (!first?.success) return first;
  const items = [...(extractList(first) || [])];
  const reportedTotal = extractTotal(first);
  const total = typeof reportedTotal === 'number' && Number.isFinite(reportedTotal) ? reportedTotal : items.length;
  const pages = Math.min(maxPages, Math.max(1, Math.ceil(total / DIRECTORY_PAGE_SIZE)));
  if (pages > 1) {
    const rest = await Promise.all(
      Array.from({ length: pages - 1 }, (_, index) => fetchPage(index + 2)),
    );
    for (const pageResult of rest) {
      if (pageResult?.success) {
        const list = extractList(pageResult);
        if (list) items.push(...list);
      }
    }
  }
  const serverTruncated = Boolean(first.data?.truncated);
  return {
    success: true,
    data: {
      ...first.data,
      items,
      total,
      loadedCount: items.length,
      truncated: serverTruncated || total > items.length,
    },
  };
}

function fetchAllCreators(status, query = {}) {
  const base = {
    status: status || 'active',
    directory: 'true',
    limit: String(DIRECTORY_PAGE_SIZE),
    ...(query.q ? { q: query.q } : {}),
    ...(query.platform ? { platform: query.platform } : {}),
  };
  return fetchPagedCollection(
    (pageNum) => listUgcCreators({ ...base, page: String(pageNum) }),
    (res) => res.data?.creators,
    (res) => res.data?.total,
  );
}

function fetchAllInfluencers(status, query = {}) {
  const base = {
    status: status || 'active',
    limit: DIRECTORY_PAGE_SIZE,
    ...(query.q ? { q: query.q } : {}),
  };
  return fetchPagedCollection(
    (pageNum) => listUgcInfluencers({ ...base, page: pageNum }),
    (res) => res.data?.influencers,
    (res) => res.data?.totalAvailable ?? res.data?.total,
  );
}

function fetchAllAnalyticsCreators(query = {}) {
  const base = {
    pageSize: String(DIRECTORY_PAGE_SIZE),
    ...(query.q ? { q: query.q } : {}),
    ...(query.platform ? { platform: query.platform } : {}),
  };
  return fetchPagedCollection(
    (pageNum) => listUgcAnalyticsCreators({ ...base, page: String(pageNum) }),
    (res) => res.data?.creators,
    (res) => res.data?.total,
  );
}

function formatCoverageNotices(coverage) {
  if (!coverage?.anyTruncated) return [];
  const parts = [];
  if (coverage.creators.truncated) {
    parts.push(`${formatNumber(coverage.creators.loaded)} of ${formatNumber(coverage.creators.total)} creators`);
  }
  if (coverage.influencers.truncated) {
    parts.push(`${formatNumber(coverage.influencers.loaded)} of ${formatNumber(coverage.influencers.total)} Instagram records`);
  }
  if (coverage.analytics.truncated) {
    parts.push(`${formatNumber(coverage.analytics.loaded)} of ${formatNumber(coverage.analytics.total)} creator analytics records`);
  }
  return parts;
}

export default function InfluencerManagement() {
  const [params, setParams] = useSearchParams();
  const [bundle, setBundle] = useState(null);
  const [loadedKey, setLoadedKey] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [onboardingState, setOnboardingState] = useState(null); // null | { initialCreator?: object }
  const [inspected, setInspected] = useState(null); // null | { creatorId, accountId? }
  const [filtersOpen, setFiltersOpen] = useState(false);
  const filtersAnchorRef = useRef(null);
  const [editing, setEditing] = useState(null);
  const [scheduling, setScheduling] = useState(null);
  const [confirming, setConfirming] = useState(null);
  const [busyId, setBusyId] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);
  const [directoryWasPartial, setDirectoryWasPartial] = useState(false);
  const [automationState, setAutomationState] = useState({ key: '', data: null });
  const lastLoadedAt = useRef(0);
  const loadInFlight = useRef(false);

  useEffect(() => {
    if (!filtersOpen) return undefined;
    function onPointerDown(event) {
      if (filtersAnchorRef.current && !filtersAnchorRef.current.contains(event.target)) {
        setFiltersOpen(false);
      }
    }
    function onKeyDown(event) {
      if (event.key === 'Escape') setFiltersOpen(false);
    }
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [filtersOpen]);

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

  const effectiveServerQ = directoryWasPartial ? filterQ : '';
  const effectiveServerPlatform = directoryWasPartial ? filterPlatform : '';
  // The directory sources do not depend on the view; only the tracking view adds the automation overview, loaded on its
  // own so that switching views does not reload the other sources.
  const fetchKey = `${filters.status}|${effectiveServerQ}|${effectiveServerPlatform}|${refreshKey}`;
  const tracking = view === 'tracking';
  const automationKey = tracking ? String(refreshKey) : '';
  const automationLoading = tracking && automationState.key !== automationKey;
  const loading = loadedKey !== fetchKey || automationLoading;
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
    if (!automationKey || automationState.key === automationKey) return undefined;
    let active = true;
    getUgcAutomationOverview().then((autoRes) => {
      if (active) setAutomationState({ key: automationKey, data: autoRes?.success ? autoRes.data : null });
    });
    return () => {
      active = false;
    };
  }, [automationKey, automationState.key]);

  useEffect(() => {
    let active = true;
    let timer = 0;
    loadInFlight.current = true;
    const statusParam = filters.status || 'active';
    const serverQuery = { q: effectiveServerQ, platform: effectiveServerPlatform };

    Promise.all([
      fetchAllInfluencers(statusParam, serverQuery),
      fetchAllCreators(statusParam, serverQuery),
      fetchAllAnalyticsCreators(serverQuery),
      getUgcAnalyticsOverview(),
      getUgcOperationsOverview({}),
      getUgcOperationsHistory({}),
      getUgcGenreWorkspace({}),
    ]).then(([infRes, creatorsRes, analyticsRes, overviewRes, opsRes, historyRes, genreRes]) => {
      if (!active) return;
      loadInFlight.current = false;
      lastLoadedAt.current = Date.now();

      const infFailed = infRes && !infRes.success;
      const creatorsFailed = creatorsRes && !creatorsRes.success;
      if (infFailed && creatorsFailed) {
        setBundle(null);
        setError(infRes?.message || creatorsRes?.message || 'The influencer directory could not be loaded.');
        setLoadedKey(fetchKey);
        return;
      }

      const influencers = infRes?.success ? (infRes.data?.items || infRes.data?.influencers || []) : [];
      const creators = creatorsRes?.success ? (creatorsRes.data?.items || creatorsRes.data?.creators || []) : [];
      const analyticsCreators = analyticsRes?.success ? (analyticsRes.data?.items || analyticsRes.data?.creators || []) : [];
      const operationsAccounts = opsRes?.success ? (opsRes.data?.accounts || []) : [];
      const history = historyRes?.success ? (historyRes.data?.history || []) : [];
      const genreData = genreRes?.success ? genreRes.data : null;

      const coverage = {
        creators: {
          loaded: creators.length,
          total: creatorsRes?.data?.total ?? creators.length,
          truncated: Boolean(creatorsRes?.data?.truncated),
        },
        influencers: {
          loaded: influencers.length,
          total: infRes?.data?.total ?? influencers.length,
          truncated: Boolean(infRes?.data?.truncated),
        },
        analytics: {
          loaded: analyticsCreators.length,
          total: analyticsRes?.data?.total ?? analyticsCreators.length,
          truncated: Boolean(analyticsRes?.data?.truncated),
        },
      };
      coverage.anyTruncated = coverage.creators.truncated || coverage.influencers.truncated || coverage.analytics.truncated;
      if (!serverQuery.q && !serverQuery.platform) {
        setDirectoryWasPartial(coverage.anyTruncated);
      }

      setError('');
      setBundle({
        creators,
        creatorListAvailable: creatorsRes?.success === true,
        influencers,
        analyticsCreators,
        operationsAccounts,
        history,
        genreData,
        coverage,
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
  }, [fetchKey, filters.status, effectiveServerQ, effectiveServerPlatform]);

  useEffect(() => {
    const refresh = () => setRefreshKey((value) => value + 1);
    // Every focus used to reload all sources (three paginated directories, the genre workspace and the overviews).
    const refreshIfStale = () => {
      if (!loadInFlight.current && Date.now() - lastLoadedAt.current >= FOCUS_REFRESH_MIN_MS) refresh();
    };
    window.addEventListener('ugc-account-lifecycle-changed', refresh);
    window.addEventListener('focus', refreshIfStale);
    return () => {
      window.removeEventListener('ugc-account-lifecycle-changed', refresh);
      window.removeEventListener('focus', refreshIfStale);
    };
  }, []);

  // The tracking view merges the automation overview into the rows, as the combined load used to.
  const automation = tracking ? automationState.data : null;
  const unifiedCreators = useMemo(() => {
    if (!bundle) return [];
    return buildUnifiedCreators({ ...bundle, automation, automationAccounts: automation?.accounts?.rows || [] });
  }, [bundle, automation]);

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

  const admission = bundle?.collectionAdmission;
  const showAdmission = admission?.eligible === false && Boolean(admission.message || admission.nextEligibleAt);
  const activeCreatorsForModal = useMemo(
    () => unifiedCreators.filter((c) => c.status === 'active'),
    [unifiedCreators],
  );
  const inspectedCreator = useMemo(
    () => (inspected?.creatorId ? unifiedCreators.find((c) => c.id === inspected.creatorId) || null : null),
    [inspected, unifiedCreators],
  );
  const inspectedAccount = useMemo(
    () => (inspected?.accountId ? allAccounts.find((a) => a.id === inspected.accountId) || null : null),
    [inspected, allAccounts],
  );
  const advancedFilterCount = [filterVerification, filterSync, filterPriority].filter(Boolean).length;
  const activeChips = buildActiveChips({
    q: filterQ,
    status: filterStatus,
    platform: filterPlatform,
    verification: filterVerification,
    synchronization: filterSync,
    priority: filterPriority,
    sort: filterSort,
  });

  function resetAllFilters() {
    setFiltersOpen(false);
    write({ q: '', status: 'active', platform: '', verification: '', synchronization: '', priority: '', sort: 'updated', page: 1 });
  }

  return (
    <div className="ugc-influencers">
      <header className="ugc-inf-head">
        <div>
          <p className="ugc-eyebrow">Creator operations</p>
          <h1>Influencers<span className="ugc-inf-period" aria-hidden="true">.</span></h1>
          <p>Manage creator accounts, content collection, verification and monitoring.</p>
        </div>
        <button
          type="button"
          className="ugc-btn is-primary"
          onClick={() => { setOnboardingState({ initialCreator: null }); setNotice(''); setError(''); }}
        >
          <LuPlus size={15} aria-hidden="true" /> Add influencer
        </button>
      </header>

      <KpiSummaryGrid
        loading={awaitingDirectory}
        error={error}
        overview={bundle?.analyticsOverview || null}
        filters={filters}
        onFilter={write}
      />

      {formatCoverageNotices(bundle?.coverage).length > 0 ? (
        <aside className="ugc-inf-coverage-banner" role="status">
          <strong>Partial directory coverage</strong>
          <p>
            Loaded {formatCoverageNotices(bundle?.coverage).join(', ')}. Use search or platform filters to query the database directly; KPI totals above still cover all active records.
          </p>
        </aside>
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
          className="ugc-filter-bar"
          key={`${filters.q}|${filters.status}|${filters.platform}|${filters.verification}|${filters.synchronization}|${filters.priority}|${filters.sort}`}
          onSubmit={(event) => {
            event.preventDefault();
            setFiltersOpen(false);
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
          <div className="ugc-filter-row">
            <label className="ugc-inf-search">
              <span className="ugc-sr">Search</span>
              <LuSearch size={15} aria-hidden="true" />
              <input name="q" defaultValue={filters.q} placeholder="Search creator, @username, organization or tag" aria-label="Search by name, username, organization, or tag" />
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
              <span className="ugc-sr">Sort</span>
              <select name="sort" aria-label="Sort order" defaultValue={filters.sort}>
                <option value="updated">Recently updated</option>
                <option value="name">Name (A–Z)</option>
                <option value="priority">Priority</option>
                <option value="collected">Collected content</option>
                <option value="followers">Instagram followers</option>
              </select>
            </label>
            <div className="ugc-filter-popover-anchor" ref={filtersAnchorRef}>
              <button
                type="button"
                className={`ugc-btn ugc-filter-toggle${filtersOpen || advancedFilterCount > 0 ? ' is-engaged' : ''}`}
                aria-expanded={filtersOpen}
                aria-haspopup="true"
                onClick={() => setFiltersOpen((open) => !open)}
              >
                <LuSlidersHorizontal size={14} aria-hidden="true" />
                <span>Filters</span>
                {advancedFilterCount > 0 ? <span className="ugc-filter-badge">{advancedFilterCount}</span> : null}
              </button>
              <div className="ugc-filter-popover" hidden={!filtersOpen} role="region" aria-label="Advanced filters">
                <p className="ugc-filter-popover-title">Operational filters</p>
                <label className="ugc-filter-field">
                  <span>Verification</span>
                  <select name="verification" aria-label="Verification status" defaultValue={filters.verification}>
                    <option value="">Any verification</option>
                    <option value="verified">Verified</option>
                    <option value="pending_verification">Pending</option>
                    <option value="failed">Failed</option>
                  </select>
                </label>
                <label className="ugc-filter-field">
                  <span>Synchronization</span>
                  <select name="synchronization" aria-label="Synchronization status" defaultValue={filters.synchronization}>
                    <option value="">Any synchronization</option>
                    <option value="enabled">Automatic on</option>
                    <option value="paused">Paused</option>
                    <option value="disabled">Automatic off</option>
                    <option value="pending_initial_collection">Pending collection</option>
                  </select>
                </label>
                <label className="ugc-filter-field">
                  <span>Priority</span>
                  <select name="priority" aria-label="Priority filter" defaultValue={filters.priority}>
                    <option value="">Any priority</option>
                    <option value="high">High</option>
                    <option value="normal">Normal</option>
                    <option value="low">Low</option>
                  </select>
                </label>
                <div className="ugc-filter-popover-foot">
                  <button type="button" className="ugc-btn" onClick={() => setFiltersOpen(false)}>Close</button>
                  <button type="submit" className="ugc-btn is-primary">Apply filters</button>
                </div>
              </div>
            </div>
            <button type="submit" className="ugc-btn">Apply</button>
            {filtersActive ? (
              <button type="button" className="ugc-btn" onClick={resetAllFilters}>
                Reset
              </button>
            ) : null}
          </div>

          {activeChips.length > 0 ? (
            <div className="ugc-active-chips" role="list" aria-label="Active filters">
              {activeChips.map((chip) => (
                <span key={chip.key} className="ugc-active-chip" role="listitem">
                  <span><b>{chip.label}:</b> {chip.value}</span>
                  <button
                    type="button"
                    aria-label={`Remove ${chip.label} filter`}
                    onClick={() => write({ [chip.key]: chip.resetValue, page: 1 })}
                  >
                    <LuX size={12} aria-hidden="true" />
                  </button>
                </span>
              ))}
              <button type="button" className="ugc-chips-clear" onClick={resetAllFilters}>
                Clear all
              </button>
            </div>
          ) : null}
        </form>

        {awaitingDirectory ? (
          <div className="ugc-table-wrap ugc-skel-table-wrap" role="status" aria-label="Loading influencers">
            <p className="ugc-sr">Loading influencers</p>
            {Array.from({ length: 5 }, (_, idx) => (
              <div key={idx} className="ugc-skel-row">
                <div className="ugc-skel-id">
                  <span className="ugc-skel ugc-skel-avatar" />
                  <div className="ugc-skel-stack">
                    <span className="ugc-skel ugc-skel-line is-w65" />
                    <span className="ugc-skel ugc-skel-line is-w45" />
                  </div>
                </div>
                <span className="ugc-skel ugc-skel-line is-w70" />
                <span className="ugc-skel ugc-skel-line is-w80" />
                <span className="ugc-skel ugc-skel-line is-w75" />
                <span className="ugc-skel ugc-skel-line is-w60" />
                <span className="ugc-skel ugc-skel-line is-w50" />
              </div>
            ))}
          </div>
        ) : null}

        {!awaitingDirectory && activeItems.length === 0 ? (
          <div className="ugc-state">
            <h3>{filtersActive ? 'No matching influencers' : (error ? 'Unable to load directory' : 'No influencers registered')}</h3>
            <p>
              {filtersActive
                ? 'Adjust your filters or search query to view matching accounts.'
                : (error || 'Add an influencer to start tracking creator accounts and content.')}
            </p>
            {filtersActive ? (
              <button type="button" className="ugc-btn" onClick={resetAllFilters}>Clear filters</button>
            ) : (!error ? (
              <button
                type="button"
                className="ugc-btn is-primary"
                onClick={() => { setOnboardingState({ initialCreator: null }); setNotice(''); setError(''); }}
              >
                <LuPlus size={15} aria-hidden="true" /> Add influencer
              </button>
            ) : null)}
          </div>
        ) : null}

        {!awaitingDirectory && view === 'directory' && pagedCreators.length > 0 ? (
          <DirectoryView
            creators={pagedCreators}
            collectionAdmission={admission}
            busyId={busyId}
            onInspect={(creator) => setInspected({ creatorId: creator.id, accountId: null })}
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
            onInspect={(row) => setInspected({ creatorId: row.creatorId, accountId: row.id })}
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
            automation={automation || null}
            busyId={busyId}
            onInspect={(row) => setInspected({ creatorId: row.creatorId, accountId: row.id })}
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

      {inspected && (inspectedCreator || inspectedAccount) ? (
        <InfluencerInspectorDrawer
          creator={inspectedCreator}
          account={inspectedAccount}
          busyId={busyId}
          onClose={() => setInspected(null)}
          onAddAccountForCreator={(creator) => setOnboardingState({ initialCreator: creator })}
          onRequestVerification={(row) => runAction(row.id, () => requestUgcInfluencerVerification(row.id))}
          onRequestCollection={requestCollection}
          onSyncNow={(row) => runAction(row.id, () => postUgcOperation(row.id, 'synchronize', {}))}
          onConfigureSchedule={(row) => setScheduling(row)}
          onPauseTracking={(row) => runAction(row.id, () => configureUgcInfluencerSchedule(row.id, { cadence: row.cadence === 'manual_only' ? 'twice_daily_ist' : (row.cadence || 'twice_daily_ist'), enabled: true, paused: true }))}
          onResumeTracking={(row) => runAction(row.id, () => configureUgcInfluencerSchedule(row.id, { cadence: row.cadence || 'twice_daily_ist', enabled: true, paused: false }))}
          onEditAccount={(row) => setEditing(row)}
        />
      ) : null}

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
      note={row.platform === 'youtube' ? 'YouTube synchronization runs at 6:00 AM and 4:00 PM IST after initial collection.' : 'Verified influencers are collected automatically at 6:00 AM and 4:00 PM IST.'}
      onClose={onClose}
    >
      <form className="ugc-inf-form" onSubmit={onSubmit}>
        <label className="ugc-hist-check">
          <input type="checkbox" checked={on} onChange={(event) => setOn(event.target.checked)} aria-label="Collect automatically" />
          <span><strong>Collect automatically</strong>. {row.platform === 'youtube' ? 'Collect new uploads and periodically refresh stored videos.' : 'The five latest posts are read and their metrics are updated at 6:00 AM and 4:00 PM IST.'}</span>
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
