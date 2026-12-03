import { useState } from 'react';
import { Link } from 'react-router-dom';
import { formatPercent, formatTimestamp, textValue } from './format';
import { MetricValue } from './ui';

function Caption({ metric }) {
  const text = textValue(metric);
  const [open, setOpen] = useState(false);
  if (!text) return <span className="text-slate-500">No caption</span>;
  const long = text.length > 80;
  return (
    <div>
      <p className="break-words [overflow-wrap:anywhere]">{open || !long ? text : `${text.slice(0, 80)}…`}</p>
      {long ? (
        <button type="button" className="mt-1 text-xs font-medium text-slate-700 underline" onClick={() => setOpen((value) => !value)}>
          {open ? 'Hide caption' : 'Show caption'}
        </button>
      ) : null}
    </div>
  );
}

function engagementText(item) {
  const rate = item.platform === 'youtube' ? item.engagement?.viewBased : item.engagement?.followerBased;
  const mean = rate?.meanOfIndividualRates;
  if (!mean || mean.status !== 'present' || mean.value == null) return 'Unavailable';
  return formatPercent(mean.value);
}

export default function ContentTable({ items, timezone, search = '', library = false }) {
  if (!items || items.length === 0) {
    return <p className="rounded-lg border border-slate-200 bg-white p-4 text-sm text-slate-600">No collected content matches these filters.</p>;
  }
  return (
    <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
      <table className="min-w-[920px] w-full text-left text-sm">
        <thead className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500">
          <tr>
            {['Content', ...(library ? ['Creator', 'Engagement'] : []), 'Format', 'Published', 'Duration', 'Likes', 'Comments', 'Views', 'Plays', 'Ownership', 'Observed'].map((heading) => (
              <th key={heading} className="px-3 py-2 font-medium">{heading}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {items.map((item) => {
            const title = textValue(item.title) || item.platformContentId;
            return (
              <tr key={item.contentId} className="border-b border-slate-100 align-top">
                <td className="px-3 py-3">
                  <Link className="font-medium text-slate-900 underline" to={`/ugc/admin/content/${item.contentId}${search ? `?${search}` : ''}`}>{title}</Link>
                  <p className="text-xs text-slate-500">{item.platform}</p>
                  <Caption metric={item.caption} />
                  {item.permalink?.availability === 'present' ? <a className="text-xs text-slate-700 underline" href={item.permalink.value}>Public content</a> : <p className="text-xs text-slate-500">Public link unavailable</p>}
                </td>
                {library ? <td className="px-3 py-3">{item.creator?.displayName || 'Unavailable'}</td> : null}
                {library ? <td className="px-3 py-3">{engagementText(item)}</td> : null}
                <td className="px-3 py-3">{item.format}</td>
                <td className="px-3 py-3">{formatTimestamp(item.publishedAt, timezone)}</td>
                <td className="px-3 py-3"><MetricValue metric={item.durationSeconds} /></td>
                <td className="px-3 py-3"><MetricValue metric={item.likes} /></td>
                <td className="px-3 py-3"><MetricValue metric={item.comments} /></td>
                <td className="px-3 py-3"><MetricValue metric={item.views} /></td>
                <td className="px-3 py-3"><MetricValue metric={item.plays} /></td>
                <td className="px-3 py-3">{item.relationship || 'Unavailable'}</td>
                <td className="px-3 py-3">{formatTimestamp(item.observedAt, timezone)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
