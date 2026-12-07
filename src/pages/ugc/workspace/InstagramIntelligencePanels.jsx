import { Link } from 'react-router-dom';
import { LuArrowUpRight, LuBadgeCheck } from 'react-icons/lu';
import {
  Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer,
  Tooltip, XAxis, YAxis,
} from 'recharts';
import OriginalLinkActions, { OriginalThumb } from '../OriginalLink.jsx';
import { formatTimestamp, textValue } from '../analytics/format';
import { accountPath, number, percent } from './instagramIntelligenceFormat';

const compact = new Intl.NumberFormat(undefined, { notation: 'compact', maximumFractionDigits: 1 });
const series = ['#8162c4', '#bd4d88', '#3c8d84', '#9e702d', '#5278ab', '#8b6e96'];

const timestamp = (value, zone) => value ? formatTimestamp(value, zone) : 'Unavailable';

export function Panel({ title, detail, action, children }) {
  return (
    <section className="igx-panel">
      <header>
        <div><h2>{title}</h2>{detail && <p>{detail}</p>}</div>
        {action}
      </header>
      {children}
    </section>
  );
}

export function Empty({ children }) {
  return <p className="igx-empty">{children}</p>;
}

export function Pager({ page, pageSize, total, onPage, label }) {
  if (page <= 1 && total <= pageSize) return null;
  const pages = Math.max(1, Math.ceil(total / pageSize));
  return (
    <nav className="igx-pager" aria-label={label}>
      <span>Page {page} of {pages} · {number(total)} results</span>
      <button type="button" disabled={page <= 1} onClick={() => onPage(page - 1)}>Previous</button>
      <button type="button" disabled={page >= pages} onClick={() => onPage(page + 1)}>Next</button>
    </nav>
  );
}

export function Identity({ row, zone }) {
  const image = /^https:\/\//i.test(row.profileImage || '') ? row.profileImage : null;
  return (
    <div className="igx-identity">
      <span className="igx-avatar" aria-hidden="true">
        {row.name?.slice(0, 2).toUpperCase() || 'IG'}
        {image && <img src={image} alt="" loading="lazy" referrerPolicy="no-referrer" onError={(event) => { event.currentTarget.hidden = true; }} />}
      </span>
      <div>
        <Link to={accountPath(row.id)}>{row.name}</Link>
        {row.identityStatus === 'verified' && <LuBadgeCheck aria-label="Tracked identity verified" className="igx-verified" />}
        <small>{row.handle ? '@' + row.handle.replace(/^@/, '') : 'Handle unavailable'}</small>
        {row.followerObservedAt && zone && <small>{timestamp(row.followerObservedAt, zone)}</small>}
      </div>
    </div>
  );
}

export function AccountComparison({ accounts, zone, onPage, onExpand, preview = false }) {
  const rows = preview ? accounts.rows.slice(0, 5) : accounts.rows;
  return (
    <Panel title="Account performance" detail="Current account totals and observed performance for the selected publication window."
      action={preview && <button type="button" onClick={onExpand}>All accounts <LuArrowUpRight /></button>}>
      {!rows.length ? <Empty>No tracked accounts in this scope.</Empty> : (
        <table className="igx-table">
          <thead><tr>{['Influencer / account', 'Followers', 'Collected', 'Reported', 'Published', 'Mean engagement', 'Views', 'Latest observation', 'Analytics'].map((name) => <th scope="col" key={name}>{name}</th>)}</tr></thead>
          <tbody>{rows.map((row) => (
            <tr key={row.id}>
              <th scope="row"><Identity row={row} /></th>
              <td data-label="Followers">{number(row.followers)}</td>
              <td data-label="Collected">{number(row.collected)}</td>
              <td data-label="Reported">{number(row.reportedPosts)}</td>
              <td data-label="Published" title={row.published
                ? row.owned + ' owned · ' + row.associated + ' collaborator-associated'
                : 'No observed publications in this period'}>{number(row.published)}</td>
              <td data-label="Mean engagement" title={number(row.followerSamples) + ' eligible owned posts'}>{percent(row.followerRate)}</td>
              <td data-label="Views">{number(row.metrics.views.total)}</td>
              <td data-label="Latest observation">{timestamp(row.latestObservedAt, zone)}</td>
              <td data-label="Analytics"><Link aria-label={'Open analytics for ' + row.name} to={accountPath(row.id)}>Open <LuArrowUpRight /></Link></td>
            </tr>
          ))}</tbody>
        </table>
      )}
      {!preview && <Pager {...accounts} label="Account performance pages" onPage={onPage} />}
    </Panel>
  );
}

export function Bars({ rows, value = number, logarithmic = false, zone }) {
  const transform = (n) => logarithmic ? Math.log10(1 + n) : n;
  const max = Math.max(1, ...rows.map((row) => transform(row.value ?? 0)));
  return (
    <ul className="igx-bars">
      {rows.map((row) => {
        const description = [number(row.value), row.detail].filter(Boolean).join(' · ');
        return (
          <li key={row.id ?? row.name} title={description}>
            <div>
              <span>{row.id ? <Link to={accountPath(row.id)}>{row.name}</Link> : row.name}
                {row.handle && <small> {'@' + row.handle.replace(/^@/, '')}</small>}
              </span>
              <strong aria-label={description}>{row.value == null ? (row.missingLabel || 'Unavailable') : value(row.value)}</strong>
            </div>
            <span className="igx-track" aria-hidden="true"><i style={{ width: (row.value == null ? 0 : 100 * transform(row.value) / max) + '%' }} /></span>
            {row.detail && <small>{row.detail}</small>}
            {row.followerObservedAt && zone && <small>{timestamp(row.followerObservedAt, zone)}</small>}
          </li>
        );
      })}
    </ul>
  );
}

export function Audience({ rows, zone, sort, onSort }) {
  return (
    <Panel title="Audience distribution" detail={(onSort ? 'Current follower observations on this page.' : 'Largest current follower observations.') + ' Bar lengths use a logarithmic scale.'}
      action={onSort && <select aria-label="Sort audience distribution" value={sort} onChange={(event) => onSort(event.target.value)}><option value="followersDesc">Most followers</option><option value="followersAsc">Fewest followers</option></select>}>
      {!rows.length ? <Empty>Follower observations are unavailable.</Empty> : (
        <Bars rows={rows} logarithmic zone={zone} value={(value) => compact.format(value)} />
      )}
    </Panel>
  );
}

export function PublicationChart({ data, weekly, setWeekly, zone }) {
  return (
    <Panel title="Publishing activity" detail={'Observed publications by ' + (weekly ? 'week' : 'day') + ' · ' + zone}
      action={<select aria-label="Publishing interval" value={weekly ? 'weekly' : 'daily'} onChange={(event) => setWeekly(event.target.value === 'weekly')}><option value="daily">Daily</option><option value="weekly">Weekly</option></select>}>
      {!data.rows.length ? <Empty>No observed publications in the selected period.</Empty> : (
        <>
          <div className="igx-chart" role="region" aria-label="Observed published posts">
            <ResponsiveContainer width="100%" height={255}>
              <BarChart data={data.rows} margin={{ top: 12, right: 12, bottom: 0, left: 0 }}>
                <CartesianGrid vertical={false} stroke="var(--line)" />
                <XAxis dataKey="date" tickFormatter={(date) => date.slice(5)} tickMargin={8} minTickGap={24} />
                <YAxis width={40} allowDecimals={false} />
                <Tooltip labelFormatter={(date) => (weekly ? 'Week of ' : '') + date} />
                <Bar dataKey="count" name="Observed posts" fill="var(--igx-accent)" radius={[4, 4, 0, 0]} maxBarSize={36} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          {data.earlier > 0 && <p className="igx-footnote">Showing the latest {data.rows.length} intervals. Period totals include earlier observations.</p>}
        </>
      )}
    </Panel>
  );
}

export function Leaderboard({ top, metric, setMetric, onPage, preview, onExpand, zone }) {
  return (
    <Panel title="Top-performing content" detail="Ranked across the selected scope by stored observations."
      action={<select aria-label="Content ranking metric" value={metric} onChange={(event) => setMetric(event.target.value)}><option value="likes">Likes</option><option value="comments">Comments</option><option value="views">Views</option><option value="viewEngagement">View-based engagement</option></select>}>
      {!top.rows.length ? <Empty>No eligible content observations for this metric.</Empty> : (
        <ol className="igx-content-list">{top.rows.map((item) => (
          <li key={item.contentId}>
            <OriginalThumb thumbnail={item.thumbnail} platform="instagram" format={item.format} size="sm" />
            <div className="igx-content-copy">
              <Link to={'/ugc/admin/content/' + item.contentId}>{textValue(item.title) || textValue(item.caption) || 'Instagram post'}</Link>
              <small>{[item.creatorName, item.handle && '@' + item.handle.replace(/^@/, ''), item.format, timestamp(item.publishedAt, zone)].filter(Boolean).join(' · ')}</small>
              <OriginalLinkActions variant="text" permalink={item.permalink} platform="instagram" format={item.format} />
            </div>
            <strong title={number(item.rankValue ?? item[metric]?.value)}>
              {metric === 'viewEngagement' ? percent(item.rankValue) : number(item.rankValue ?? item[metric]?.value)}
              <small>{metric === 'viewEngagement' ? 'View engagement' : metric}</small>
            </strong>
          </li>
        ))}</ol>
      )}
      {preview && top.total > 0 && <button className="igx-more" type="button" onClick={onExpand}>View all ranked content <LuArrowUpRight /></button>}
      {!preview && <Pager {...top} onPage={onPage} label="Content ranking pages" />}
    </Panel>
  );
}

export function Formats({ formats, eligible }) {
  return (
    <Panel title="Content formats" detail="Distinct collected posts in the selected window.">
      {!formats.length ? <Empty>No collected content in this period.</Empty> : (
        <>
          <div className="igx-segments" role="img" aria-label={formats.map((row) => row.format + ' ' + row.count).join(', ')}>
            {formats.map((row, index) => <i key={row.format} style={{ flex: row.count, background: series[index % series.length] }} />)}
          </div>
          <ul className="igx-format-list">{formats.map((row, index) => (
            <li key={row.format}>
              <div><i style={{ background: series[index % series.length] }} /><strong>{row.format}</strong><span>{number(row.count)} · {percent(100 * row.count / eligible)}</span></div>
              <small>Avg. likes {number(row.averageLikes)} · Avg. views {number(row.averageViews)}</small>
            </li>
          ))}</ul>
        </>
      )}
    </Panel>
  );
}

export function Genres({ genres, counts }) {
  return (
    <Panel title="Stored genre intelligence" detail={number(counts.classified) + ' classified of ' + number(counts.eligible) + ' eligible posts · ' + percent(counts.eligible ? counts.classified / counts.eligible * 100 : null) + ' coverage'}>
      <p>{number(counts.eligible - counts.classified - counts.review)} unclassified · {number(counts.review)} requiring review</p>
      {genres.length ? <Bars rows={genres.map(({ genre, count }) => ({ name: genre, value: count }))} /> : <Empty>No stored genres available for this period.</Empty>}
      <div className="igx-links"><Link to="/ugc/admin/genres?platform=instagram">Genre Analytics</Link><Link to="/ugc/admin/genres/review?platform=instagram">Genre Review</Link></div>
    </Panel>
  );
}

export function Growth({ rows, zone }) {
  const plotted = rows.filter((row) => row.history.count > 1).slice(0, 6);
  const dates = new Map();
  for (const row of plotted) {
    for (const point of row.history.points) {
      const date = Date.parse(point.observedAt);
      if (!dates.has(date)) dates.set(date, { date });
      dates.get(date)[row.id] = point.value;
    }
  }
  const data = [...dates.values()].sort((a, b) => a.date - b.date);
  const date = new Intl.DateTimeFormat('en', { timeZone: zone, month: 'short', day: 'numeric' });
  return (
    <Panel title="Historical follower observations" detail="Showing up to six accounts on this page with sufficient history. Each point is a stored observation.">
      {data.length ? (
        <div className="igx-chart" role="region" aria-label="Historical follower counts by account">
          <ResponsiveContainer width="100%" height={270}>
            <LineChart data={data} margin={{ right: 16, top: 10 }}>
              <CartesianGrid vertical={false} stroke="var(--line)" />
              <XAxis type="number" dataKey="date" domain={['dataMin', 'dataMax']} tickFormatter={(value) => date.format(value)} minTickGap={28} />
              <YAxis width={54} tickFormatter={(value) => compact.format(value)} />
              <Tooltip labelFormatter={(value) => timestamp(value, zone)} />
              <Legend />
              {plotted.map((row, index) => <Line key={row.id} type="linear" dataKey={row.id} name={row.name + (row.handle ? ' · ' + row.handle : '')} stroke={series[index]} connectNulls dot={{ r: 3 }} isAnimationActive={false} />)}
            </LineChart>
          </ResponsiveContainer>
        </div>
      ) : <Empty>At least two follower observations are needed to calculate growth for an account.</Empty>}
      <ul className="igx-growth-list">{rows.map((row) => (
        <li key={row.id}><Identity row={row} /><span>{row.history.count} observations</span>
          <strong>{row.history.count > 1 ? number(row.history.absolute) + ' · ' + percent(row.history.percentage) : 'Insufficient history'}</strong>
        </li>
      ))}</ul>
    </Panel>
  );
}
