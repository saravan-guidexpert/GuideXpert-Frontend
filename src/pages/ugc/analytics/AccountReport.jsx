import { formatNumber, formatPercent, formatTimestamp, metricText } from './format';
import { DistributionChart, ObservationChart, PerformanceBars } from './charts';
import { Kpi, QualityNotes } from './ui';
import ContentTable from './ContentTable';
import YouTubePolicyNotice from './YouTubePolicyNotice';

function rateCard(title, engagement) {
  const mean = engagement?.meanOfIndividualRates;
  const aggregate = engagement?.aggregateRatio;
  return (
    <article className="rounded-lg border border-slate-200 bg-white p-4">
      <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
      <p className="mt-2 text-xl font-semibold">{mean?.status === 'present' ? formatPercent(mean.value) : metricText({ availability: engagement?.status || 'missing' })}</p>
      <p className="mt-1 text-xs text-slate-500">Mean of individual rates. Each item has equal weight.</p>
      <p className="mt-2 text-sm text-slate-700">
        Cumulative ratio: {aggregate?.status === 'present' ? formatPercent(aggregate.value) : 'Unavailable'}
        {aggregate?.numerator != null ? ` (${formatNumber(aggregate.numerator)} / ${formatNumber(aggregate.denominator)})` : ''}
      </p>
    </article>
  );
}

export default function AccountReport({ report, section, timezone, contentItems, search }) {
  const overview = report.accountOverview;
  const platform = overview.account.platform;
  const provider = overview.providerReported;
  const collected = overview.collected;
  if (section === 'content') {
    return (
      <div className="space-y-4">
        <QualityNotes report={report} />
        <ContentTable items={contentItems || report.content?.items || []} timezone={timezone} search={search} />
      </div>
    );
  }
  const pending = report.policy?.derivedAnalytics === 'approval_pending';
  if (section === 'growth') {
    if (pending || report.growth?.status === 'withheld') {
      return <p className="text-sm text-slate-600">Historical charts are unavailable until YouTube approves derived analytics.</p>;
    }
    const accountGrowth = report.growth.account;
    const series = platform === 'youtube' ? accountGrowth.subscribers : accountGrowth.followers;
    const label = platform === 'youtube' ? 'Subscribers' : 'Followers';
    return (
      <div className="grid gap-4 lg:grid-cols-2">
        <ObservationChart title={`${label} history`} points={(series.series || []).map((point) => ({ ...point, availability: 'present' }))} label={label} timezone={timezone} />
        <QualityNotes report={report} />
      </div>
    );
  }
  if (section === 'posting') {
    if (pending || report.posting?.status === 'withheld') {
      return <p className="text-sm text-slate-600">Posting analysis is unavailable until YouTube approves derived analytics.</p>;
    }
    return (
      <div className="space-y-4">
        <p className="text-sm text-slate-600">
          {report.posting.label === 'observed_sample' ? 'Observed sample. This is not the complete posting history.' : 'The collected publications match the provider-reported count.'}
          {' '}Latest publication: {formatTimestamp(report.posting.latestPublishedAt, timezone)}.
        </p>
        <div className="grid gap-4 lg:grid-cols-2">
          <DistributionChart title="Publication weekday" rows={report.posting.weekdayDistribution} label="Posts" />
          <DistributionChart title="Publication hour" rows={report.posting.hourDistribution} label="Posts" />
        </div>
      </div>
    );
  }
  if (section === 'engagement') {
    if (pending) return <p className="text-sm text-slate-600">Engagement ratios are unavailable until YouTube approves derived analytics.</p>;
    return (
      <div className="grid gap-3 lg:grid-cols-2">
        {platform === 'instagram' ? rateCard('Follower-based engagement', report.engagement.followerBased) : null}
        {rateCard('View-based engagement', report.engagement.viewBased)}
        {platform === 'youtube' ? rateCard('Subscriber-based interaction', report.engagement.subscriberBased) : null}
      </div>
    );
  }
  if (section === 'formats') {
    if (pending) return <p className="text-sm text-slate-600">Format shares and averages are unavailable until YouTube approves derived analytics.</p>;
    return (
      <div className="space-y-4">
        <p className="text-sm text-slate-600">Shorts classification unavailable. A format is not a genre.</p>
        <DistributionChart title="Content format distribution" rows={report.formats.items.map((item) => ({ format: item.format, count: item.count }))} label="Content" />
        <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="text-xs uppercase text-slate-500"><tr>{['Format', 'Count', 'Share', 'Average likes', 'Average views'].map((heading) => <th key={heading} className="px-3 py-2">{heading}</th>)}</tr></thead>
            <tbody>
              {report.formats.items.map((item) => (
                <tr key={item.format} className="border-t border-slate-100">
                  <td className="px-3 py-2">{item.format}</td>
                  <td className="px-3 py-2">{item.count}</td>
                  <td className="px-3 py-2">{item.percentage == null ? 'Unavailable' : formatPercent(item.percentage)}</td>
                  <td className="px-3 py-2">{item.likes?.average == null ? 'Unavailable' : formatNumber(item.likes.average)}</td>
                  <td className="px-3 py-2">{item.views?.average == null ? 'Unavailable' : formatNumber(item.views.average)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }
  return (
    <div className="space-y-4">
      {platform === 'youtube' ? <YouTubePolicyNotice policy={report.policy || report.youtubePolicy} /> : null}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {platform === 'instagram' ? (
          <>
            <Kpi label="Followers" value={metricText(provider.followers)} detail="Provider-reported" />
            <Kpi label="Following" value={metricText(provider.following)} detail="Provider-reported" />
            <Kpi label="Provider-reported posts" value={metricText(provider.contentCount)} detail="Lifetime total" />
            <Kpi label="Collected posts" value={formatNumber(collected.tracked)} detail={`${collected.owned} owned, ${collected.collaboratorAssociated} collaborator-associated`} />
          </>
        ) : (
          <>
            <Kpi label="Subscribers" value={metricText(provider.subscribers)} detail="Provider-reported" />
            <Kpi label="Lifetime channel views" value={metricText(provider.totalViews)} detail="Provider-reported" />
            <Kpi label="Provider-reported videos" value={metricText(provider.contentCount)} detail="Lifetime total" />
            <Kpi label="Collected videos" value={formatNumber(collected.tracked)} detail="Collected sample" />
          </>
        )}
        {pending ? null : <Kpi label="Observed likes" value={formatNumber(report.performance.likes.sum)} detail={`Average ${formatNumber(report.performance.likes.average)}`} />}
        {pending ? null : <Kpi label="Observed comments" value={formatNumber(report.performance.comments.sum)} detail={`Average ${formatNumber(report.performance.comments.average)}`} />}
        {pending ? null : <Kpi label="Observed views" value={formatNumber(report.performance.views.sum)} detail={report.performance.views.contributingCount ? `Average ${formatNumber(report.performance.views.average)} from ${report.performance.views.contributingCount} items` : 'Partial coverage'} />}
      </div>
      {pending ? <p className="text-sm text-slate-600">Calculated averages, engagement ratios, and rankings stay hidden until YouTube approves them. The figures above are provider-reported counts.</p> : null}
      <div className="grid gap-3 lg:grid-cols-2">
        {!pending && platform === 'instagram' ? rateCard('Follower-based engagement', report.engagement.followerBased) : null}
        {!pending ? rateCard('View-based engagement', report.engagement.viewBased) : null}
        {!pending && platform === 'youtube' ? rateCard('Subscriber-based interaction', report.engagement.subscriberBased) : null}
      </div>
      {report.engagement.denominatorAlignment?.aligned === false ? (
        <p className="text-sm text-slate-600">The account observation time does not match the content observation time.</p>
      ) : null}
      <QualityNotes report={report} />
      {pending ? null : <PerformanceBars items={report.performance.topPerforming.items} />}
    </div>
  );
}
