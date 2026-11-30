import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { getUgcAnalyticsCreator, listUgcAnalyticsContent } from '../../../utils/adminApi';
import { formatTimestamp, textValue } from './format';
import { useUgcFilters } from './filters';
import { ErrorState, FilterBar, LoadingState } from './ui';
import AccountReport from './AccountReport';

const SECTIONS = [
  ['overview', 'Overview'],
  ['content', 'Content Performance'],
  ['growth', 'Audience Growth'],
  ['engagement', 'Engagement'],
  ['posting', 'Posting Activity'],
  ['formats', 'Content Formats'],
];

export default function UgcCreatorAnalyticsPage() {
  const { creatorId } = useParams();
  const { filters, update, query, search } = useUgcFilters();
  const [report, setReport] = useState(null);
  const [content, setContent] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    getUgcAnalyticsCreator(creatorId, query()).then((result) => {
      if (!active) return;
      if (!result.success) {
        setError(result.message || 'The creator analytics could not be loaded.');
        setReport(null);
      } else {
        setError('');
        setReport(result.data);
      }
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [creatorId, filters.platform, filters.ownership, filters.format, filters.publishedFrom, filters.publishedTo, filters.observedAt, filters.sort, filters.timezone]);

  const accounts = report?.creatorOverview?.accounts || [];
  const selected = accounts.find((account) => account.accountOverview.account.id === filters.account) || accounts[0];

  useEffect(() => {
    if (!selected || filters.section !== 'content') return undefined;
    let active = true;
    listUgcAnalyticsContent(selected.accountOverview.account.id, query({}, { includePage: true })).then((result) => {
      if (active) setContent(result.success ? result.data : null);
    });
    return () => {
      active = false;
    };
  }, [selected?.accountOverview?.account?.id, filters.section, filters.page, filters.sort, filters.ownership, filters.format, filters.publishedFrom, filters.publishedTo, filters.observedAt]);

  if (loading) return <LoadingState label="Loading creator analytics" />;
  if (error) return <ErrorState message={error} />;
  if (!selected) return <ErrorState message="This creator has no active platform account." />;
  const profile = selected.accountOverview.profile;
  const description = textValue(profile.biography) || textValue(profile.description) || 'No description stored.';

  return (
    <div className="space-y-5">
      <header className="rounded-lg border border-slate-200 bg-white p-5">
        <p className="text-xs uppercase tracking-wide text-slate-500">Creator</p>
        <h2 className="mt-1 text-xl font-semibold">{report.creatorOverview.creator.displayName}</h2>
        <p className="mt-2 text-sm text-slate-600">{description}</p>
        <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
          <div><dt className="text-slate-500">Platform</dt><dd>{selected.accountOverview.account.platform}</dd></div>
          <div><dt className="text-slate-500">Identity</dt><dd>{selected.accountOverview.account.identityStatus}</dd></div>
          <div><dt className="text-slate-500">Username</dt><dd>{textValue(profile.handle) || 'Unavailable'}</dd></div>
          <div><dt className="text-slate-500">Latest observation</dt><dd>{formatTimestamp(selected.accountOverview.observation.latestObservedAt, filters.timezone)}</dd></div>
        </dl>
        {selected.accountOverview.account.profileUrl ? <a className="mt-3 inline-block text-sm underline" href={selected.accountOverview.account.profileUrl}>Platform profile</a> : null}
        <div className="mt-4 flex flex-wrap gap-2">
          {accounts.map((account) => (
            <button key={account.accountOverview.account.id} type="button" className="rounded border border-slate-300 px-3 py-1 text-sm" onClick={() => update({ account: account.accountOverview.account.id })}>
              {account.accountOverview.account.platform}
            </button>
          ))}
          <Link className="rounded border border-slate-300 px-3 py-1 text-sm" to={`/ugc/admin/accounts/${selected.accountOverview.account.id}${search ? `?${search}` : ''}`}>Open account</Link>
        </div>
      </header>
      <nav className="flex flex-wrap gap-2" aria-label="Creator analytics sections">
        {SECTIONS.map(([id, label]) => (
          <button key={id} type="button" className={filters.section === id ? 'rounded bg-slate-900 px-3 py-1.5 text-sm text-white' : 'rounded border border-slate-300 px-3 py-1.5 text-sm'} onClick={() => update({ section: id })}>
            {label}
          </button>
        ))}
      </nav>
      <FilterBar filters={filters} update={update} />
      <AccountReport report={selected} section={filters.section} timezone={filters.timezone} contentItems={content?.content?.items} search={search} />
      {filters.section === 'content' && content ? (
        <div className="flex gap-2 text-sm">
          <button type="button" className="rounded border border-slate-300 px-3 py-1" onClick={() => update({ page: String(Math.max(1, Number(filters.page) - 1)) })}>Previous</button>
          <span>Page {content.content.page} of {Math.max(1, Math.ceil(content.content.total / content.content.pageSize))}</span>
          <button type="button" className="rounded border border-slate-300 px-3 py-1" onClick={() => update({ page: String(Number(filters.page) + 1) })}>Next</button>
        </div>
      ) : null}
    </div>
  );
}
