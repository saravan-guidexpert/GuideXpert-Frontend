import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { getUgcAnalyticsAccount, listUgcAnalyticsContent } from '../../../utils/adminApi';
import { formatTimestamp, textValue } from './format';
import { useUgcFilters } from './filters';
import { ErrorState, FilterBar, LoadingState } from './ui';
import AccountReport from './AccountReport';

export default function UgcAccountAnalyticsPage() {
  const { accountId } = useParams();
  const { filters, update, query, search } = useUgcFilters();
  const [report, setReport] = useState(null);
  const [content, setContent] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    getUgcAnalyticsAccount(accountId, query()).then((result) => {
      if (!active) return;
      if (!result.success) setError(result.message || 'The account analytics could not be loaded.');
      else {
        setError('');
        setReport(result.data);
      }
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [accountId, filters.ownership, filters.format, filters.publishedFrom, filters.publishedTo, filters.observedAt, filters.sort, filters.timezone, filters.platform]);

  useEffect(() => {
    let active = true;
    listUgcAnalyticsContent(accountId, query({}, { includePage: true })).then((result) => {
      if (active && result.success) setContent(result.data);
    });
    return () => {
      active = false;
    };
  }, [accountId, filters.page, filters.ownership, filters.format, filters.publishedFrom, filters.publishedTo, filters.observedAt, filters.sort, filters.timezone]);

  if (loading) return <LoadingState label="Loading account analytics" />;
  if (error) return <ErrorState message={error} />;
  if (!report) return <ErrorState message="The account analytics could not be loaded." />;
  const profile = report.accountOverview.profile;

  return (
    <div className="space-y-5">
      <header className="rounded-lg border border-slate-200 bg-white p-5">
        <p className="text-xs uppercase tracking-wide text-slate-500">{report.accountOverview.account.platform} account</p>
        <h2 className="mt-1 text-xl font-semibold">{textValue(profile.displayName) || report.accountOverview.creator.displayName}</h2>
        <p className="mt-1 text-sm text-slate-600">{textValue(profile.handle) || 'Username unavailable'}</p>
        <p className="mt-2 text-sm text-slate-600">Last observed {formatTimestamp(report.accountOverview.observation.latestObservedAt, filters.timezone)}. Account snapshot {formatTimestamp(report.accountOverview.observation.accountObservedAt, filters.timezone)}.</p>
      </header>
      <FilterBar filters={filters} update={update} />
      <AccountReport report={report} section="overview" timezone={filters.timezone} search={search} />
      <AccountReport report={report} section="content" timezone={filters.timezone} contentItems={content?.content?.items} search={search} />
    </div>
  );
}
