import { Component, createContext, useContext, useEffect, useMemo, useState } from 'react';
import { NavLink, Navigate, Outlet, useLocation, useSearchParams } from 'react-router-dom';
import {
  LuFileText,
  LuGitCompare,
  LuInstagram,
  LuLayoutDashboard,
  LuLibrary,
  LuLogOut,
  LuMenu,
  LuPanelLeft,
  LuRefreshCw,
  LuSettings,
  LuTags,
  LuUsers,
  LuX,
  LuYoutube,
} from 'react-icons/lu';
import { useAuth } from '../../../hooks/useAuth';
import { getUgcStatus } from '../../../utils/adminApi';
import { canAccessUgc } from '../../../utils/ugcAccess';
import { formatTimestamp } from '../analytics/format';
import { safeUgcNext } from './paths';

const WorkspaceContext = createContext(null);
const COLLAPSE_KEY = 'ugc-workspace-sidebar';

export function useUgcWorkspace() {
  return useContext(WorkspaceContext);
}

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
      { to: '/ugc/admin/instagram', label: 'Instagram', icon: LuInstagram },
      { to: '/ugc/admin/youtube', label: 'YouTube', icon: LuYoutube },
    ],
  },
  {
    label: 'Content Intelligence',
    items: [
      { to: '/ugc/admin/content', label: 'Content Library', icon: LuLibrary, end: true },
      { to: '/ugc/admin/genres', label: 'Genre Analytics', icon: LuTags },
      { to: '/ugc/admin/comparisons', label: 'AI Comparisons', icon: LuGitCompare },
    ],
  },
  {
    label: 'Operations',
    items: [
      { to: '/ugc/admin/sync', label: 'Synchronization', icon: LuRefreshCw },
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
  [/\/ugc\/admin\/comparisons$/, 'AI Comparisons'],
  [/\/ugc\/admin\/sync$/, 'Synchronization'],
  [/\/ugc\/admin\/reports$/, 'Reports'],
  [/\/ugc\/admin\/settings$/, 'Settings'],
  [/\/ugc\/admin$/, 'Overview'],
];

function titleFor(pathname) {
  const match = TITLES.find(([pattern]) => pattern.test(pathname));
  return match ? match[1] : 'UGC Analytics';
}

function crumbsFor(pathname) {
  const title = titleFor(pathname);
  if (title === 'Overview') return ['UGC', 'Overview'];
  return ['UGC', title];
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

function SideLink({ item, collapsed }) {
  const Icon = item.icon;
  return (
    <NavLink
      to={item.to}
      end={item.end}
      title={collapsed ? item.label : undefined}
      className={({ isActive }) => `flex min-h-11 items-center gap-3 rounded-md px-3 py-2 text-sm ${isActive ? 'bg-[#1e3a5f] text-white' : 'text-slate-700 hover:bg-slate-100'}`}
    >
      <Icon aria-hidden="true" className="h-4 w-4 shrink-0" />
      {collapsed ? <span className="sr-only">{item.label}</span> : item.label}
    </NavLink>
  );
}

function Sidebar({ collapsed, onNavigate }) {
  return (
    <div className="flex h-full flex-col">
      <div className={`border-b border-slate-200 px-4 py-4 ${collapsed ? 'px-2' : ''}`}>
        <p className="text-xs font-medium uppercase tracking-wide text-[#1e3a5f]">GuideXpert</p>
        {collapsed ? null : <p className="mt-1 text-sm font-semibold text-slate-900">UGC Analytics</p>}
      </div>
      <nav className="flex-1 space-y-5 overflow-y-auto px-2 py-4" aria-label="UGC">
        {GROUPS.map((group) => (
          <div key={group.label}>
            {collapsed ? null : <p className="px-3 text-xs font-medium uppercase tracking-wide text-slate-500">{group.label}</p>}
            <div className="mt-1 space-y-1">
              {group.items.map((item) => <SideLink key={item.to} item={item} collapsed={collapsed} />)}
            </div>
          </div>
        ))}
      </nav>
      <button type="button" className="sr-only" onClick={onNavigate}>Close navigation</button>
    </div>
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

  useEffect(() => {
    setDrawer(false);
  }, [location.pathname]);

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

  return (
    <WorkspaceContext.Provider value={context}>
      <div className="min-h-screen bg-slate-50 text-slate-900">
        <div className="flex min-h-screen">
          <aside className={`hidden shrink-0 border-r border-slate-200 bg-white md:block ${collapsed ? 'w-16' : 'w-64'}`}>
            <Sidebar collapsed={collapsed} onNavigate={() => setDrawer(false)} />
          </aside>
          {drawer ? (
            <div className="fixed inset-0 z-40 md:hidden">
              <button type="button" className="absolute inset-0 bg-slate-900/40" aria-label="Close navigation" onClick={() => setDrawer(false)} />
              <aside className="relative h-full w-72 max-w-[85vw] bg-white shadow-lg">
                <button type="button" className="absolute right-3 top-3 inline-flex min-h-11 min-w-11 items-center justify-center rounded-md" aria-label="Close navigation" onClick={() => setDrawer(false)}>
                  <LuX className="h-4 w-4" />
                </button>
                <Sidebar collapsed={false} onNavigate={() => setDrawer(false)} />
              </aside>
            </div>
          ) : null}
          <div className="flex min-w-0 flex-1 flex-col overflow-x-hidden">
            <header className="border-b border-slate-200 bg-white">
              <div className="flex items-center gap-2 px-3 py-3 sm:px-5">
                <button type="button" className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-md border border-slate-200 md:hidden" aria-label="Open navigation" onClick={() => setDrawer(true)}>
                  <LuMenu className="h-4 w-4" />
                </button>
                <button type="button" className="hidden min-h-11 min-w-11 items-center justify-center rounded-md border border-slate-200 md:inline-flex" aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} onClick={toggleCollapsed}>
                  <LuPanelLeft className="h-4 w-4" />
                </button>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs text-slate-500">{crumbs.join(' / ')}</p>
                  <h1 className="truncate text-lg font-semibold">{title}</h1>
                </div>
                <p className="hidden text-right text-xs text-slate-500 lg:block">
                  Latest observation
                  <span className="mt-1 block text-slate-700">{observedAt ? formatTimestamp(observedAt, timezone) : 'Shown on each report'}</span>
                </p>
                <details className="relative">
                  <summary className="flex min-h-11 cursor-pointer list-none items-center rounded-md border border-slate-200 px-3 text-sm">{user?.name || 'Account'}</summary>
                  <div className="absolute right-0 z-20 mt-1 w-44 rounded-md border border-slate-200 bg-white p-2 shadow-sm">
                    <button
                      type="button"
                      className="flex min-h-11 w-full items-center gap-2 rounded-md px-2 text-left text-sm"
                      onClick={() => {
                        logout();
                      }}
                    >
                      <LuLogOut className="h-4 w-4" /> Log out
                    </button>
                  </div>
                </details>
              </div>
              {search ? (
                <div className="px-3 pb-3 sm:px-5">
                  <label className="block text-xs font-medium text-slate-600">{search.label}
                    <input className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" value={search.value} onChange={(event) => search.onChange(event.target.value)} />
                  </label>
                </div>
              ) : null}
            </header>
            <main className="min-w-0 flex-1 px-3 py-5 sm:px-5 lg:px-8">
              <div className="mx-auto w-full max-w-6xl">
                <WorkspaceErrorBoundary resetKey={location.pathname}>
                  <Outlet />
                </WorkspaceErrorBoundary>
              </div>
            </main>
          </div>
        </div>
      </div>
    </WorkspaceContext.Provider>
  );
}
