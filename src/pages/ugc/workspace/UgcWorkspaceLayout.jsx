import { Component, useEffect, useMemo, useState } from 'react';
import { NavLink, Navigate, Outlet, useLocation, useSearchParams } from 'react-router-dom';
import {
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
import { InstagramLogo, YouTubeLogo } from './platformLogos';
import { useAuth } from '../../../hooks/useAuth';
import { getUgcStatus } from '../../../utils/adminApi';
import { canAccessUgc } from '../../../utils/ugcAccess';
import { formatTimestamp } from '../analytics/format';
import { safeUgcNext } from './paths';
import { WorkspaceContext } from './ugcWorkspaceContext';
import './ugcWorkspace.css';

const COLLAPSE_KEY = 'ugc-workspace-sidebar';

const GROUPS = [
  {
    label: 'Workspace',
    items: [
      { to: '/ugc/admin', label: 'Overview', icon: LuLayoutDashboard, end: true },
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
      { to: '/ugc/admin/genres', label: 'Genre Analytics', icon: LuTags },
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
  [/\/ugc\/admin\/creators\/[^/]+$/, 'Creator analytics'],
  [/\/ugc\/admin\/creators$/, 'Creators'],
  [/\/ugc\/admin\/instagram$/, 'Instagram'],
  [/\/ugc\/admin\/youtube$/, 'YouTube'],
  [/\/ugc\/admin\/accounts\/[^/]+$/, 'Account analytics'],
  [/\/ugc\/admin\/content\/[^/]+$/, 'Content analytics'],
  [/\/ugc\/admin\/content$/, 'Content Library'],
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
  return ['Workspace', titleFor(pathname)];
}

function initials(name) {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return 'A';
  return `${parts[0][0] || ''}${parts[1]?.[0] || ''}`.toUpperCase();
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
            <strong>{user?.name || 'Account'}</strong>
            <em>Signed in</em>
          </span>
        )}
      </div>
    </>
  );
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
    status: result?.data || null,
  }), [result]);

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

  function toggleCollapsed() {
    setCollapsed((value) => {
      localStorage.setItem(COLLAPSE_KEY, value ? '0' : '1');
      return !value;
    });
  }

  const pageHasIntro = location.pathname === '/ugc/admin' || location.pathname === '/ugc/admin/creators' || location.pathname === '/ugc/admin/instagram' || location.pathname === '/ugc/admin/youtube' || location.pathname === '/ugc/admin/content' || /^\/ugc\/admin\/creators\/[^/]+$/.test(location.pathname) || /^\/ugc\/admin\/accounts\/[^/]+$/.test(location.pathname);

  return (
    <WorkspaceContext.Provider value={context}>
      <div className={`ugc-shell${collapsed ? ' is-collapsed' : ''}`}>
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
            <button type="button" className="ugc-icon-btn ugc-mobile-only" aria-label="Open navigation" onClick={() => setDrawer(true)}>
              <LuMenu size={17} />
            </button>
            <button type="button" className="ugc-icon-btn ugc-desktop-only" aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} onClick={toggleCollapsed}>
              <LuPanelLeft size={17} />
            </button>
            <div className="ugc-titleblock">
              <p className="ugc-crumbs">{crumbs[0]} / <b>{crumbs[1]}</b></p>
              {pageHasIntro ? null : <h1 className="ugc-header-title">{title}</h1>}
            </div>
            <div className="ugc-header-tools">
              {search ? (
                <label className="ugc-search">
                  <LuSearch aria-hidden="true" />
                  <span className="ugc-sr">{search.label}</span>
                  <input placeholder={search.label} value={search.value} onChange={(event) => search.onChange(event.target.value)} />
                </label>
              ) : null}
              <p className="ugc-fresh">
                <span>Latest observation</span>
                <b>{observedAt ? formatTimestamp(observedAt, timezone) : 'Shown on each report'}</b>
              </p>
              <details className="ugc-account">
                <summary>{user?.name || 'Account'}</summary>
                <div className="ugc-account-menu">
                  <button type="button" onClick={() => logout()}>
                    <LuLogOut size={15} /> Log out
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
