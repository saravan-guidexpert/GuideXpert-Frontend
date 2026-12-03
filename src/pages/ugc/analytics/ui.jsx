import { availableCount, coverageCount, metricText } from './format';

export function LoadingState({ label = 'Loading analytics' }) {
  return (
    <div className="animate-pulse rounded-lg border border-slate-200 bg-white p-6 text-sm text-slate-500" role="status">
      {label}
    </div>
  );
}

export function ErrorState({ message }) {
  return (
    <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800">
      {message || 'The analytics could not be loaded.'}
    </div>
  );
}

export function EmptyState({ message }) {
  return <p className="rounded-lg border border-slate-200 bg-white p-6 text-sm text-slate-600">{message}</p>;
}

export function Kpi({ label, value, detail }) {
  return (
    <article className="rounded-lg border border-slate-200 bg-white p-4">
      <p className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</p>
      <p className="mt-2 text-xl font-semibold text-slate-900">{value}</p>
      {detail ? <p className="mt-1 text-xs text-slate-500">{detail}</p> : null}
    </article>
  );
}

export function MetricValue({ metric }) {
  const text = metricText(metric);
  const unavailable = text === 'Unavailable' || text === 'Hidden' || text === 'Unsupported';
  return <span className={unavailable ? 'text-slate-500' : 'text-slate-900'}>{text}</span>;
}

export function QualityNotes({ report }) {
  if (!report) return null;
  const quality = report.dataQuality;
  const views = quality?.metrics?.views;
  const notes = [];
  if (quality?.partialCollection) notes.push('Showing collected content, not complete account history.');
  if (quality?.truncated) notes.push('This sample is truncated at the most recently published collected items.');
  if (views) notes.push(`Views available for ${availableCount(views)} of ${coverageCount(views)} collected items.`);
  if (quality?.historicalSufficiency?.followers === 'insufficient_data' && report.accountOverview?.account?.platform === 'instagram') {
    const count = report.growth?.account?.followers?.observations ?? 0;
    notes.push(count <= 1 ? 'Historical growth unavailable: only one observation.' : 'Historical growth unavailable.');
  }
  if (quality?.historicalSufficiency?.subscribers === 'insufficient_data' && report.accountOverview?.account?.platform === 'youtube') {
    const count = report.growth?.account?.subscribers?.observations ?? 0;
    notes.push(count <= 1 ? 'Historical growth unavailable: only one observation.' : 'Historical growth unavailable.');
  }
  if (report.formats?.shortsClassification?.availability === 'unsupported') notes.push('Shorts classification unavailable.');
  if (quality?.excludedWithoutObservation) notes.push('Content without an observation at the cutoff is excluded from totals.');
  if (quality?.ownershipLimitation) notes.push(quality.ownershipLimitation);
  return (
    <ul className="space-y-1 text-sm text-slate-600">
      {notes.map((note) => <li key={note}>{note}</li>)}
    </ul>
  );
}

export function FilterBar({ filters, update, formats }) {
  return (
    <form className="grid gap-3 rounded-lg border border-slate-200 bg-white p-4 sm:grid-cols-2 lg:grid-cols-4" onSubmit={(event) => event.preventDefault()}>
      <label className="text-xs font-medium text-slate-600">
        Platform
        <select className="mt-1 w-full rounded border border-slate-300 px-2 py-1.5 text-sm" value={filters.platform} onChange={(event) => update({ platform: event.target.value })}>
          <option value="">All platforms</option>
          <option value="instagram">Instagram</option>
          <option value="youtube">YouTube</option>
        </select>
      </label>
      <label className="text-xs font-medium text-slate-600">
        Ownership
        <select className="mt-1 w-full rounded border border-slate-300 px-2 py-1.5 text-sm" value={filters.ownership} onChange={(event) => update({ ownership: event.target.value })}>
          <option value="associated">All associated</option>
          <option value="owned">Owned</option>
          <option value="collaborator">Collaborator-associated</option>
        </select>
      </label>
      <label className="text-xs font-medium text-slate-600">
        Format
        <select className="mt-1 w-full rounded border border-slate-300 px-2 py-1.5 text-sm" value={filters.format} onChange={(event) => update({ format: event.target.value })}>
          <option value="">All formats</option>
          {(formats || ['image', 'carousel', 'video', 'reel']).map((format) => <option key={format} value={format}>{format}</option>)}
        </select>
      </label>
      <label className="text-xs font-medium text-slate-600">
        Sort
        <select className="mt-1 w-full rounded border border-slate-300 px-2 py-1.5 text-sm" value={filters.sort} onChange={(event) => update({ sort: event.target.value })}>
          <option value="likes">Likes</option>
          <option value="comments">Comments</option>
          <option value="views">Views</option>
          <option value="publishedAt">Publication date</option>
        </select>
      </label>
      <label className="text-xs font-medium text-slate-600">
        Published from
        <input className="mt-1 w-full rounded border border-slate-300 px-2 py-1.5 text-sm" type="date" value={filters.publishedFrom.slice(0, 10)} onChange={(event) => update({ publishedFrom: event.target.value })} />
      </label>
      <label className="text-xs font-medium text-slate-600">
        Published to
        <input className="mt-1 w-full rounded border border-slate-300 px-2 py-1.5 text-sm" type="date" value={filters.publishedTo.slice(0, 10)} onChange={(event) => update({ publishedTo: event.target.value })} />
      </label>
      <label className="text-xs font-medium text-slate-600">
        Observation cutoff
        <input className="mt-1 w-full rounded border border-slate-300 px-2 py-1.5 text-sm" type="date" value={filters.observedAt.slice(0, 10)} onChange={(event) => update({ observedAt: event.target.value })} />
      </label>
      <label className="text-xs font-medium text-slate-600">
        Timezone
        <input className="mt-1 w-full rounded border border-slate-300 px-2 py-1.5 text-sm" value={filters.timezone} onChange={(event) => update({ timezone: event.target.value })} />
      </label>
    </form>
  );
}
