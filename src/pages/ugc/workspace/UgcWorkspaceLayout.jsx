import { Component, useCallback, useEffect, useMemo, useState } from 'react';
import { NavLink, Navigate, Outlet, useLocation, useSearchParams } from 'react-router-dom';
import {
  LuBadgeCheck,
  LuChevronDown,
  LuChevronRight,
  LuFileText,
  LuTrash2,
  LuGitCompare,
  LuLayoutDashboard,
  LuLibrary,
  LuLogOut,
  LuMenu,
  LuPanelLeft,
  LuRefreshCw,
  LuSearch,
  LuSettings,
  LuSparkles,
  LuTags,
  LuUsers,
  LuX,
} from 'react-icons/lu';
import { FiMoon, FiSun } from 'react-icons/fi';
import { InstagramLogo, YouTubeLogo } from './platformLogos';
import { useAuth } from '../../../hooks/useAuth';
import { getUgcStatus } from '../../../utils/adminApi';
import { canAccessUgc } from '../../../utils/ugcAccess';
import { formatTimestamp } from '../analytics/format';
import { readCrmTheme, revealTheme, writeCrmTheme } from '../../crm-demo/crmTheme';
import { safeUgcNext } from './paths';
import { WorkspaceContext } from './ugcWorkspaceContext';
import './ugcWorkspace.css';

const COLLAPSE_KEY = 'ugc-workspace-sidebar';

const GROUPS = [
  {
    label: 'Workspace',
    items: [
      { to: '/ugc/admin', label: 'Overview', icon: LuLayoutDashboard, end: true },
      { to: '/ugc/admin/influencers', label: 'Influencers', icon: LuBadgeCheck },
      { to: '/ugc/admin/creators', label: 'Creators', icon: LuUsers },
    ],
  },
  {
    label: 'Platforms',
    items: [
      { to: '/ugc/admin/instagram', label: 'Instagram', icon: InstagramLogo },
      { to: '/ugc/admin/youtube', label: 'YouTube', icon: YouTubeLogo },
    ],
  },
  {
    label: 'Intelligence',
    items: [
      { to: '/ugc/admin/content', label: 'Content Library', icon: LuLibrary, end: true },
      { to: '/ugc/admin/genres', label: 'Genre Analytics', icon: LuTags, end: true },
      { to: '/ugc/admin/genres/review', label: 'Genre review', icon: LuTags },
      { to: '/ugc/admin/comparisons', label: 'Comparisons', icon: LuGitCompare },
    ],
  },
  {
    label: 'Operations',
    items: [
      { to: '/ugc/admin/sync', label: 'Synchronization', icon: LuRefreshCw },
      { to: '/ugc/admin/deletion', label: 'Data deletion', icon: LuTrash2 },
      { to: '/ugc/admin/reports', label: 'Reports', icon: LuFileText },
      { to: '/ugc/admin/settings', label: 'Settings', icon: LuSettings },
    ],
  },
];

const TITLES = [
  [/\/ugc\/admin\/influencers$/, 'Influencers'],
  [/\/ugc\/admin\/creators\/[^/]+$/, 'Creator analytics'],
  [/\/ugc\/admin\/creators$/, 'Creators'],
  [/\/ugc\/admin\/instagram$/, 'Instagram'],
  [/\/ugc\/admin\/youtube$/, 'YouTube'],
  [/\/ugc\/admin\/accounts\/[^/]+$/, 'Account analytics'],
  [/\/ugc\/admin\/content\/[^/]+$/, 'Content analytics'],
  [/\/ugc\/admin\/content$/, 'Content Library'],
  [/\/ugc\/admin\/genres\/review$/, 'Genre review'],
  [/\/ugc\/admin\/genres$/, 'Genre Analytics'],
  [/\/ugc\/admin\/comparisons$/, 'Comparisons'],
  [/\/ugc\/admin\/sync$/, 'Synchronization'],
  [/\/ugc\/admin\/deletion$/, 'Data deletion'],
  [/\/ugc\/admin\/reports$/, 'Reports'],
  [/\/ugc\/admin\/settings$/, 'Settings'],
  [/\/ugc\/admin$/, 'Overview'],
];

function titleFor(pathname) {
  const match = TITLES.find(([pattern]) => pattern.test(pathname));
  return match ? match[1] : 'UGC Analytics';
}

function crumbsFor(pathname) {
  const current = titleFor(pathname);
  let best = null;
  for (const group of GROUPS) {
    for (const item of group.items) {
      const matches = item.end
        ? pathname === item.to
        : pathname === item.to || pathname.startsWith(`${item.to}/`);
      if (!matches) continue;
      if (!best || item.to.length > best.to.length) {
        best = { parent: group.label, to: item.to, label: item.label };
      }
    }
  }
  if (!best) return { parent: 'Workspace', current };
  return {
    parent: best.parent,
    current: pathname === best.to ? best.label : current,
  };
}

function initials(name) {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return 'A';
  return `${parts[0][0] || ''}${parts[1]?.[0] || ''}`.toUpperCase();
}

function formatObservationStamp(value, timezone = 'Asia/Kolkata') {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  const day = new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: 'short',
    timeZone: timezone,
  }).format(date);
  const time = new Intl.DateTimeFormat('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
    timeZone: timezone,
  }).format(date).toLowerCase();
  return `${day} · ${time}`;
}

function accountRoleLabel(user) {
  if (user?.isSuperAdmin) return 'Super admin';
  return 'Account';
}

class WorkspaceErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { failed: false };
  }

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidUpdate(previous) {
    if (previous.resetKey !== this.props.resetKey && this.state.failed) {
      this.setState({ failed: false });
    }
  }

  render() {
    if (this.state.failed) {
      return <p className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800" role="alert">This page could not be displayed.</p>;
    }
    return this.props.children;
  }
}

function SideLink({ item, collapsed, onNavigate }) {
  const Icon = item.icon;
  return (
    <NavLink
      to={item.to}
      end={item.end}
      title={collapsed ? item.label : undefined}
      onClick={onNavigate}
      className={({ isActive }) => `ugc-link${isActive ? ' is-active' : ''}`}
    >
      <Icon aria-hidden="true" />
      {collapsed ? <span className="ugc-sr">{item.label}</span> : item.label}
    </NavLink>
  );
}

function Sidebar({ collapsed, user, onNavigate }) {
  return (
    <>
      <div className="ugc-brand">
        <span className="ugc-mark" aria-hidden="true"><LuSparkles size={16} /></span>
        {collapsed ? null : (
          <div>
            <strong>GuideXpert</strong>
            <span>UGC Analytics</span>
          </div>
        )}
      </div>
      <nav className="ugc-nav" aria-label="UGC">
        {GROUPS.map((group) => (
          <div className="ugc-group" key={group.label}>
            {collapsed ? null : <p>{group.label}</p>}
            {group.items.map((item) => <SideLink key={item.to} item={item} collapsed={collapsed} onNavigate={onNavigate} />)}
          </div>
        ))}
      </nav>
      <div className="ugc-profile">
        <span className="ugc-avatar" aria-hidden="true">{initials(user?.name)}</span>
        {collapsed ? <span className="ugc-sr">{user?.name || 'Account'}</span> : (
          <span>
            <strong>{user?.username || user?.name || 'Account'}</strong>
            <em>{user?.isSuperAdmin ? 'Super admin' : 'Administrator'}</em>
          </span>
        )}
      </div>
    </>
  );
}

function ugcAccessLabel(user, access) {
  const section = user?.isSuperAdmin === true || (Array.isArray(user?.sectionAccess) && user.sectionAccess.includes('ugc'));
  if (!section) return 'UGC section not granted';
  if (!access) return 'UGC section granted';
  if (access.code === 'local_execution_inactive' || access.localExecution === 'inactive') return 'Local execution inactive';
  if (access.code === 'synchronization_permission_missing' || access.synchronizationPermission === 'missing') return 'Synchronization permission missing';
  if (access.accountCode === 'authorization_expired' || access.accountCode === 'manual_authorization_expired') return 'Manual execution authorization expired';
  if (access.accountCode === 'authorization_missing' || access.accountCode === 'manual_authorization_missing') return 'Manual execution authorization missing';
  if (access.accountCode === 'youtube_restricted') return 'YouTube execution restricted';
  if (access.synchronizationPermission === 'granted' && access.accountCode === 'available') return 'Synchronization permission granted';
  if (access.accountReason) return access.accountReason;
  return 'UGC section granted';
}

function StatusPanel({ title, children }) {
  return (
    <main className="min-h-screen bg-slate-50 px-4 py-16 text-slate-900">
      <section className="mx-auto max-w-lg rounded-xl border border-slate-200 bg-white p-6">
        <h1 className="text-xl font-semibold">{title}</h1>
        <div className="mt-3 text-sm text-slate-600">{children}</div>
      </section>
    </main>
  );
}

export default function UgcWorkspaceLayout() {
  const { isAuthenticated, user, logout } = useAuth();
  const location = useLocation();
  const [params] = useSearchParams();
  const [loading, setLoading] = useState(true);
  const [result, setResult] = useState(null);
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem(COLLAPSE_KEY) === '1');
  const [drawer, setDrawer] = useState(false);
  const [observedAt, setObservedAt] = useState(null);
  const [search, setSearch] = useState(null);
  const [operatorAccess, setOperatorAccessState] = useState(null);
  const [theme, setTheme] = useState(readCrmTheme);
  const setOperatorAccess = useCallback((value) => setOperatorAccessState(value), []);

  useEffect(() => {
    document.documentElement.setAttribute('data-crm-theme', theme);
    return () => document.documentElement.removeAttribute('data-crm-theme');
  }, [theme]);

  useEffect(() => {
    if (!isAuthenticated || !canAccessUgc(user)) return undefined;
    let active = true;
    getUgcStatus().then((response) => {
      if (!active) return;
      setResult(response);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [isAuthenticated, user]);

  const enabled = result?.success && result.data?.enabled === true;
  const context = useMemo(() => ({
    setObservedAt,
    setSearch,
    setOperatorAccess,
    status: result?.data || null,
  }), [result, setOperatorAccess]);

  if (!isAuthenticated) {
    const next = safeUgcNext(`${location.pathname}${location.search || ''}`);
    return <Navigate to={`/ugc/admin/login?next=${encodeURIComponent(next)}`} replace />;
  }
  if (!canAccessUgc(user)) {
    return (
      <StatusPanel title="UGC Analytics">
        <p>You do not have access to UGC Analytics.</p>
      </StatusPanel>
    );
  }
  if (loading) {
    return <StatusPanel title="UGC Analytics"><p role="status">Loading module status.</p></StatusPanel>;
  }
  if (result?.status === 403) {
    return <StatusPanel title="UGC Analytics"><p>You do not have access to UGC Analytics.</p></StatusPanel>;
  }
  if (!result?.success) {
    return <StatusPanel title="UGC Analytics"><p>{result?.message || 'The module status could not be loaded.'}</p></StatusPanel>;
  }
  if (!enabled) {
    return (
      <StatusPanel title="UGC Analytics">
        <p>UGC Analytics is disabled. Metadata-only development stays unavailable until the module is enabled on the server.</p>
      </StatusPanel>
    );
  }

  const title = titleFor(location.pathname);
  const crumbs = crumbsFor(location.pathname);
  const timezone = params.get('tz') || 'Asia/Kolkata';
  const observationStamp = formatObservationStamp(observedAt, timezone);
  const observationFull = observedAt ? formatTimestamp(observedAt, timezone) : null;
  const accountName = user?.username || user?.name || 'Account';
  const accountRole = accountRoleLabel(user);
  const pageHasIntro = location.pathname === '/ugc/admin'
    || location.pathname === '/ugc/admin/influencers'
    || location.pathname === '/ugc/admin/creators'
    || location.pathname === '/ugc/admin/instagram'
    || location.pathname === '/ugc/admin/youtube'
    || location.pathname === '/ugc/admin/content'
    || /^\/ugc\/admin\/creators\/[^/]+$/.test(location.pathname)
    || /^\/ugc\/admin\/accounts\/[^/]+$/.test(location.pathname);

  function toggleCollapsed() {
    setCollapsed((value) => {
      localStorage.setItem(COLLAPSE_KEY, value ? '0' : '1');
      return !value;
    });
  }

  function toggleTheme(event) {
    const rect = event.currentTarget.getBoundingClientRect();
    const next = theme === 'dark' ? 'light' : 'dark';
    revealTheme(next, { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }, (value) => {
      setTheme(value);
      writeCrmTheme(value);
    });
  }

  return (
    <WorkspaceContext.Provider value={context}>
      <div className={`ugc-shell${collapsed ? ' is-collapsed' : ''}`} data-theme={theme}>
        <aside className={`ugc-sidebar${collapsed ? ' is-collapsed' : ''}`}>
          <Sidebar collapsed={collapsed} user={user} onNavigate={() => setDrawer(false)} />
        </aside>
        {drawer ? (
          <div className="ugc-drawer">
            <button type="button" className="ugc-drawer-backdrop" aria-label="Close navigation" onClick={() => setDrawer(false)} />
            <aside className="ugc-sidebar">
              <button type="button" className="ugc-drawer-close" aria-label="Close navigation" onClick={() => setDrawer(false)}>
                <LuX size={16} />
              </button>
              <Sidebar collapsed={false} user={user} onNavigate={() => setDrawer(false)} />
            </aside>
          </div>
        ) : null}
        <div className="ugc-main">
          <header className="ugc-header">
            <div className="ugc-topbar-left">
              <button type="button" className="ugc-icon-btn ugc-mobile-only" aria-label="Open navigation" onClick={() => setDrawer(true)}>
                <LuMenu size={17} />
              </button>
              <button type="button" className="ugc-icon-btn ugc-desktop-only" aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} onClick={toggleCollapsed}>
                <LuPanelLeft size={17} />
              </button>
              <span className="ugc-topbar-divider ugc-topbar-divider-left" aria-hidden="true" />
              <nav className="ugc-crumbs" aria-label="Breadcrumb">
                <ol>
                  <li className="ugc-crumb-parent">{crumbs.parent}</li>
                  <li className="ugc-crumb-sep" aria-hidden="true"><LuChevronRight size={14} /></li>
                  <li className="ugc-crumb-current" aria-current="page">{crumbs.current}</li>
                </ol>
              </nav>
              {pageHasIntro ? null : <h1 className="ugc-sr">{title}</h1>}
            </div>

            <div className="ugc-topbar-right">
              {search ? (
                <label className="ugc-search">
                  <LuSearch aria-hidden="true" size={15} />
                  <span className="ugc-sr">{search.label}</span>
                  <input placeholder={search.label} value={search.value} onChange={(event) => search.onChange(event.target.value)} />
                </label>
              ) : null}

              <div
                className={`ugc-fresh${observationStamp ? ' is-ready' : ' is-empty'}`}
                title={observationFull || undefined}
              >
                <span className="ugc-fresh-dot" aria-hidden="true" />
                <span className="ugc-fresh-copy">
                  <span className="ugc-fresh-label">{observationStamp ? 'Latest observation' : 'Observation'}</span>
                  <b className="ugc-fresh-value">{observationStamp || 'Shown on each report'}</b>
                </span>
              </div>

              <span className="ugc-topbar-divider ugc-topbar-divider-right" aria-hidden="true" />

              <button
                type="button"
                className="ugc-theme"
                aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
                title={theme === 'dark' ? 'Light mode' : 'Dark mode'}
                onClick={toggleTheme}
              >
                {theme === 'dark' ? <FiSun size={16} strokeWidth={1.75} /> : <FiMoon size={16} strokeWidth={1.75} />}
              </button>

              <details className="ugc-account">
                <summary aria-label={`Account menu for ${accountName}`}>
                  <span className="ugc-account-avatar" aria-hidden="true">{initials(user?.name || user?.username)}</span>
                  <span className="ugc-account-meta">
                    <strong>{accountName}</strong>
                    <em>{accountRole}</em>
                  </span>
                  <LuChevronDown className="ugc-account-chevron" size={14} aria-hidden="true" />
                </summary>
                <div className="ugc-account-menu">
                  <div className="ugc-account-menu-identity">
                    <span className="ugc-account-avatar" aria-hidden="true">{initials(user?.name || user?.username)}</span>
                    <span>
                      <strong>{accountName}</strong>
                      <em>{user?.isSuperAdmin ? 'Super admin' : 'Administrator'}</em>
                    </span>
                  </div>
                  <p><span>Username</span><b>{user?.username || 'Not recorded'}</b></p>
                  <p><span>Role</span><b>{user?.isSuperAdmin ? 'Super admin' : 'Administrator'}</b></p>
                  <p><span>UGC access</span><b>{ugcAccessLabel(user, operatorAccess)}</b></p>
                  <button type="button" onClick={() => logout()}>
                    <LuLogOut size={15} /> Sign out
                  </button>
                </div>
              </details>
            </div>
          </header>
          <main className="ugc-content">
            <div className="ugc-page">
              <WorkspaceErrorBoundary resetKey={location.pathname}>
                <Outlet />
              </WorkspaceErrorBoundary>
            </div>
          </main>
        </div>
      </div>
    </WorkspaceContext.Provider>
  );
}
