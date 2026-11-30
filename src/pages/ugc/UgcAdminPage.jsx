import { useEffect, useState } from 'react';
import { NavLink, Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import { getUgcStatus } from '../../utils/adminApi';
import { canAccessUgc } from '../../utils/ugcAccess';

function Panel({ title, children }) {
  return (
    <section className="rounded-lg border border-slate-200 bg-white p-6">
      <h2 className="text-base font-semibold text-slate-900">{title}</h2>
      <div className="mt-3 text-sm text-slate-600">{children}</div>
    </section>
  );
}

export function UgcAdminGate() {
  const { isAuthenticated, user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [result, setResult] = useState(null);

  useEffect(() => {
    if (!isAuthenticated || !canAccessUgc(user)) return undefined;
    let active = true;
    getUgcStatus().then((response) => {
      if (active) {
        setResult(response);
        setLoading(false);
      }
    });
    return () => {
      active = false;
    };
  }, [isAuthenticated, user]);

  if (!isAuthenticated) return <Navigate to="/admin/login" replace />;
  if (!canAccessUgc(user)) {
    return (
      <main className="min-h-screen bg-slate-50 px-6 py-16 text-slate-900">
        <Panel title="UGC Analytics">
          <p>You do not have access to UGC Analytics.</p>
        </Panel>
      </main>
    );
  }

  const enabled = result?.success && result.data?.enabled === true;
  return (
    <main className="min-h-screen bg-slate-50 text-slate-900">
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <p className="text-xs font-medium uppercase tracking-wide text-slate-500">GuideXpert</p>
        <h1 className="mt-2 text-2xl font-semibold">UGC Analytics</h1>
        {enabled ? (
          <nav className="mt-6 flex flex-wrap gap-4 border-b border-slate-200 pb-3 text-sm" aria-label="UGC">
            <NavLink to="/ugc-admin" end className={({ isActive }) => (isActive ? 'font-medium text-slate-900' : 'text-slate-500')}>Overview</NavLink>
            <NavLink to="/ugc-admin/manage" className={({ isActive }) => (isActive ? 'font-medium text-slate-900' : 'text-slate-500')}>Creator records</NavLink>
          </nav>
        ) : null}
        <div className="mt-6">
          {loading && <Panel title="Overview"><p>Loading module status.</p></Panel>}
          {!loading && result?.status === 403 && <Panel title="Overview"><p>You do not have access to UGC Analytics.</p></Panel>}
          {!loading && result && result.status !== 403 && !result.success && (
            <Panel title="Overview"><p>{result.message || 'The module status could not be loaded.'}</p></Panel>
          )}
          {!loading && result?.success && result.data?.enabled === false && (
            <Panel title="Overview">
              <p>UGC Analytics is disabled. Metadata-only development stays unavailable until the module is enabled on the server.</p>
            </Panel>
          )}
          {!loading && enabled ? <Outlet /> : null}
        </div>
      </div>
    </main>
  );
}
