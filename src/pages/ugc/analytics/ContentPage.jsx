import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { getUgcAnalyticsContent } from '../../../utils/adminApi';
import { formatPercent, formatTimestamp, metricText, textValue } from './format';
import { useUgcFilters } from './filters';
import { ObservationChart } from './charts';
import { ErrorState, Kpi, LoadingState, MetricValue } from './ui';

export default function UgcContentAnalyticsPage() {
  const { contentId } = useParams();
  const { filters } = useUgcFilters();
  const [detail, setDetail] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    getUgcAnalyticsContent(contentId, { observedAt: filters.observedAt || undefined, timezone: filters.timezone }).then((result) => {
      if (!active) return;
      if (!result.success) setError(result.message || 'The content analytics could not be loaded.');
      else {
        setError('');
        setDetail(result.data);
      }
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [contentId, filters.observedAt, filters.timezone]);

  if (loading) return <LoadingState label="Loading content analytics" />;
  if (error) return <ErrorState message={error} />;
  if (!detail) return <ErrorState message="The content analytics could not be loaded." />;
  const content = detail.content;
  const title = textValue(content.title) || textValue(content.caption) || content.platformContentId;
  const mean = detail.engagement.viewBased?.meanOfIndividualRates;

  return (
    <div className="space-y-5">
      <header className="overflow-hidden rounded-lg border border-slate-200 bg-white p-5">
        <p className="text-xs uppercase tracking-wide text-slate-500">{content.platform} {content.format}</p>
        <h2 className="mt-1 break-words text-xl font-semibold [overflow-wrap:anywhere]">{title}</h2>
        <p className="mt-2 break-words text-sm text-slate-600 [overflow-wrap:anywhere]">{textValue(content.caption) || textValue(content.description) || 'No caption stored.'}</p>
        <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
          <div><dt className="text-slate-500">Published</dt><dd>{formatTimestamp(content.publishedAt, filters.timezone)}</dd></div>
          <div><dt className="text-slate-500">Observed</dt><dd>{formatTimestamp(content.observedAt, filters.timezone)}</dd></div>
          <div><dt className="text-slate-500">Ownership</dt><dd>{content.relationship}</dd></div>
          <div><dt className="text-slate-500">Evidence</dt><dd>{content.relationshipEvidence || 'Unavailable'}</dd></div>
        </dl>
        {content.permalink?.availability === 'present' ? <a className="mt-3 inline-block text-sm underline" href={content.permalink.value}>Original public content</a> : <p className="mt-3 text-sm text-slate-500">Public link unavailable</p>}
        <p className="mt-3 text-sm text-slate-600">{detail.dataQuality.ownershipLimitation}</p>
        <Link className="mt-3 inline-block text-sm underline" to={`/ugc/admin/accounts/${detail.account.id}`}>Back to account</Link>
      </header>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi label="Likes" value={<MetricValue metric={content.likes} />} />
        <Kpi label="Comments" value={<MetricValue metric={content.comments} />} />
        <Kpi label="Views" value={<MetricValue metric={content.views} />} />
        <Kpi label="Plays" value={<MetricValue metric={content.plays} />} />
      </div>
      <p className="text-sm text-slate-600">
        View-based engagement: {mean?.status === 'present' ? formatPercent(mean.value) : metricText({ availability: detail.engagement.viewBased?.status || 'missing' })}.
        {detail.dataQuality.historicalSufficiency !== 'present' ? ' Historical growth unavailable: only one observation.' : ''}
      </p>
      <div className="grid gap-4 lg:grid-cols-2">
        <ObservationChart title="Likes history" points={detail.history.likes} label="Likes" timezone={filters.timezone} />
        <ObservationChart title="Comments history" points={detail.history.comments} label="Comments" color="#9a3412" timezone={filters.timezone} />
        <ObservationChart title="Views history" points={detail.history.views} label="Views" color="#0f766e" timezone={filters.timezone} />
      </div>
    </div>
  );
}
