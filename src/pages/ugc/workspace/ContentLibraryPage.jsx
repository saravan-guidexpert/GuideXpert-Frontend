import { useEffect, useState } from 'react';
import { listUgcContentLibrary } from '../../../utils/adminApi';
import { useUgcFilters } from '../analytics/filters';
import { ErrorState, FilterBar, LoadingState } from '../analytics/ui';
import ContentTable from '../analytics/ContentTable';
import { useUgcWorkspace } from './ugcWorkspaceContext';

export default function ContentLibraryPage() {
  const workspace = useUgcWorkspace();
  const { filters, update, query } = useUgcFilters();
  const [draft, setDraft] = useState(filters.q);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => {
      if (draft !== filters.q) update({ q: draft });
    }, 300);
    return () => clearTimeout(timer);
  }, [draft]);

  useEffect(() => {
    if (!workspace) return undefined;
    workspace.setSearch({ label: 'Search title or caption', value: draft, onChange: setDraft });
    return () => workspace.setSearch(null);
  }, [workspace, draft]);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    listUgcContentLibrary(query({
      q: filters.q || undefined,
      creatorId: filters.creator || undefined,
      accountId: filters.account || undefined,
    }, { includePage: true }), undefined, { signal: controller.signal }).then((response) => {
      if (controller.signal.aborted || response.aborted) return;
      if (!response.success) {
        setError(response.message || 'The content library could not be loaded.');
        setResult(null);
      } else {
        setError('');
        setResult(response.data);
      }
      setLoading(false);
    });
    return () => controller.abort();
  }, [filters.q, filters.platform, filters.creator, filters.account, filters.ownership, filters.format, filters.publishedFrom, filters.publishedTo, filters.sort, filters.page, filters.timezone]);

  return (
    <div className="space-y-4">
      <FilterBar filters={filters} update={update} />
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="text-xs font-medium text-slate-600">Creator id
          <input className="mt-1 w-full rounded border border-slate-300 px-2 py-1.5 text-sm" value={filters.creator} onChange={(event) => update({ creator: event.target.value })} />
        </label>
        <label className="text-xs font-medium text-slate-600">Account id
          <input className="mt-1 w-full rounded border border-slate-300 px-2 py-1.5 text-sm" value={filters.account} onChange={(event) => update({ account: event.target.value })} />
        </label>
      </div>
      {result?.truncated ? <p className="text-sm text-slate-600">This library is limited to the stored sample of {result.sampleLimit} associations.</p> : null}
      {loading ? <LoadingState label="Loading content library" /> : null}
      {!loading && error ? <ErrorState message={error} /> : null}
      {!loading && !error ? <ContentTable items={result?.content?.items || []} timezone={filters.timezone} search="" library /> : null}
      {!loading && result?.content ? (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <button type="button" className="min-h-11 rounded border border-slate-300 px-3" onClick={() => update({ page: String(Math.max(1, Number(filters.page) - 1)) })}>Previous</button>
          <span>Page {result.content.page} of {Math.max(1, Math.ceil(result.content.total / result.content.pageSize))}</span>
          <button type="button" className="min-h-11 rounded border border-slate-300 px-3" onClick={() => update({ page: String(Number(filters.page) + 1) })}>Next</button>
        </div>
      ) : null}
    </div>
  );
}
