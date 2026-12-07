import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { LuClock3, LuInfo } from 'react-icons/lu';
import { getUgcInstagramAnalytics, listUgcInstagramAccounts } from '../../../utils/adminApi';
import { formatTimestamp } from '../analytics/format';
import {
  AccountComparison, Audience, Bars, Empty, Formats, Genres, Growth, Leaderboard,
  Pager, Panel, PublicationChart,
} from './InstagramIntelligencePanels';
import { accountPath, number, percent } from './instagramIntelligenceFormat';
import { InstagramLogo } from './platformLogos';
import { useUgcWorkspace } from './ugcWorkspaceContext';
import './instagramIntelligence.css';

const sections = ['Overview', 'Accounts', 'Content', 'Audience Growth', 'Engagement', 'Publishing Activity'];
const ranges = { '7d': 'Last 7 days', '30d': 'Last 30 days', '90d': 'Last 90 days', month: 'This month', custom: 'Custom range', all: 'All time' };
const interactions = { likes: 'Likes', comments: 'Comments', views: 'Views' };
const rankingMetrics = { ...interactions, viewEngagement: 'View-based engagement' };
const engagementMetrics = {
  followerRate: 'Follower-based mean', viewRate: 'View-based mean',
  likes: 'Average likes', comments: 'Average comments', views: 'Average views',
};

function Choice({ label, value, options, onChange, showLabel = false }) {
  return (
    <label className="igx-choice">
      {showLabel && <span>{label}</span>}
      <select aria-label={label} value={value} onChange={(event) => onChange(event.target.value)}>
        {Object.entries(options).map(([key, name]) => <option key={key} value={key}>{name}</option>)}
      </select>
    </label>
  );
}

function AccountPicker({ picker, labels, selected, onChange, search, onSearch, onPage, onToggle }) {
  const next = (id, checked) => onChange(checked ? [...selected, id] : selected.filter((value) => value !== id));
  return (
    <details className="igx-picker" onToggle={(event) => onToggle(event.currentTarget.open)}>
      <summary>
        <span>Account scope</span>
        <strong>{selected.length === 1 ? (labels?.[0]?.handle || labels?.[0]?.name || '1 account') : selected.length ? selected.length + ' accounts' : 'All Instagram accounts'}</strong>
      </summary>
      <div className="igx-picker-menu">
        <label htmlFor="igx-account-search">Find accounts</label>
        <input id="igx-account-search" type="search" value={search} maxLength={80} placeholder="Creator or handle" onChange={(event) => onSearch(event.target.value)} />
        <button type="button" onClick={() => onChange([])} disabled={!selected.length}>Use all accounts</button>
        <div className="igx-picker-items">
          {picker?.rows.map((row) => (
            <label key={row.id}><input type="checkbox" checked={selected.includes(row.id)} disabled={selected.length >= 100 && !selected.includes(row.id)} onChange={(event) => next(row.id, event.target.checked)} />
              <span>{row.name}{row.handle && <small>{' · ' + row.handle}</small>}</span>
            </label>
          ))}
          {picker && !picker.rows.length && <p>No matching accounts.</p>}
        </div>
        {picker && <Pager {...picker} pageSize={20} onPage={onPage} label="Account scope pages" />}
      </div>
    </details>
  );
}

function Summary({ data }) {
  const { summary, counts, metrics } = data;
  const primary = [
    ['Instagram accounts', summary.accounts, number(summary.creators) + ' creators · ' + number(summary.verified) + ' verified'],
    ['Combined followers', summary.followers.value, number(summary.followers.coverage) + ' contributing accounts'],
    ['Reported posts', summary.reported.value, 'Account-reported lifetime totals'],
    ['Collected posts', summary.collected, 'Distinct posts across this scope'],
    ['Accounts with content', summary.withContent, 'At least one collected post'],
    ['Accounts without content', summary.withoutContent, 'Zero stored posts in this scope'],
  ];
  const performance = [
    ['Observed likes', number(metrics.likes.total), metrics.likes.available + ' of ' + counts.eligible + ' posts with likes'],
    ['Observed comments', number(metrics.comments.total), metrics.comments.available + ' of ' + counts.eligible + ' posts with comments'],
    ['Observed views', number(metrics.views.total), metrics.views.available + ' of ' + counts.eligible + ' posts with views'],
    ['Observed publications', number(counts.published), summary.publishingAccounts + ' publishing accounts'],
    ['Creators who published', number(summary.publishingCreators), 'Distinct creators associated with dated posts'],
    ['Mean account engagement', percent(summary.meanAccountEngagement), summary.engagementAccounts + ' eligible accounts · follower-based'],
  ];
  return (
    <>
      <dl className="igx-kpis">{primary.map(([label, value, note]) => (
        <div key={label}><dt>{label}</dt><dd>{number(value)}</dd><small>{note}</small></div>
      ))}</dl>
      <dl className="igx-performance">{performance.map(([label, value, note]) => (
        <div key={label}><dt>{label}</dt><dd>{value}</dd><small>{note}</small></div>
      ))}</dl>
    </>
  );
}

function Engagement({ accounts, onPage, preview }) {
  const [metric, setMetric] = useState('followerRate');
  const [interaction, setInteraction] = useState('likes');
  const rows = preview ? accounts.rows.slice(0, 5) : accounts.rows;
  const isRate = metric === 'followerRate' || metric === 'viewRate';
  const engagement = rows.map((row) => {
    const group = row.metrics[metric];
    const size = isRate ? row[metric === 'followerRate' ? 'followerSamples' : 'viewSamples'] : group.available;
    const eligible = metric === 'followerRate' ? row.periodOwned : row.periodContent;
    return {
      ...row, value: isRate ? row[metric] : size ? group.total / size : null,
      detail: size + ' of ' + eligible + ' eligible observations',
    };
  });
  const observed = rows.map((row) => {
    const group = row.metrics[interaction];
    const missingLabel = row.periodContent === 0 ? 'No period content'
      : group.unsupported === row.periodContent ? 'Unsupported' : 'Unavailable';
    return { ...row, value: group.total, missingLabel, detail: group.available + ' of ' + row.periodContent + ' posts with a value' };
  });
  return (
    <>
      <div className="igx-grid">
        <Panel title="Engagement comparison" detail="Mean rates give each eligible post equal weight."
          action={<Choice label="Engagement metric" value={metric} options={engagementMetrics} onChange={setMetric} />}>
          {engagement.length ? <Bars rows={engagement} value={isRate ? percent : number} /> : <Empty>No accounts to compare.</Empty>}
        </Panel>
        <Panel title="Account interactions" detail="Account totals can overlap when a post is associated with multiple accounts."
          action={<Choice label="Interaction metric" value={interaction} options={interactions} onChange={setInteraction} />}>
          {observed.length ? <Bars rows={observed} /> : <Empty>No accounts to compare.</Empty>}
        </Panel>
      </div>
      {!preview && <Pager {...accounts} onPage={onPage} label="Engagement accounts" />}
    </>
  );
}

function PublishingPatterns({ data, zone }) {
  return (
    <>
      <div className="igx-grid">
        <Panel title="Weekday distribution" detail="Publication frequency · local time">
          {data.counts.published ? <Bars rows={data.patterns.weekdays.map(({ weekday: name, count: value }) => ({ name, value }))} /> : <Empty>No observed publications.</Empty>}
        </Panel>
        <Panel title="Hour of day" detail={'Latest observed publication · ' + (data.latestPublication ? formatTimestamp(data.latestPublication, zone) : 'Unavailable')}>
          {data.counts.published ? (
            <ul className="igx-hours">{data.patterns.hours.map(({ hour, count }) => (
              <li key={hour} title={number(count) + ' observed publications'} style={{ '--heat': count ? Math.max(14, count / Math.max(...data.patterns.hours.map((row) => row.count)) * 100) + '%' : '0%' }}>
                <span>{String(hour).padStart(2, '0')}:00</span><strong>{count}</strong>
              </li>
            ))}</ul>
          ) : <Empty>No observed publications.</Empty>}
        </Panel>
      </div>
      <Panel title="Publishing by account" detail="Up to 12 accounts by observed publication count. The Accounts view includes every account in scope.">
        {data.publishingAccounts.length ? <Bars rows={data.publishingAccounts.map((row) => ({
          ...row, detail: row.value ? [
            row.owned + ' owned', row.associated + ' collaborator-associated', formatTimestamp(row.latestPublication, zone),
          ].join(' · ') : 'No observed publications in the selected period',
        }))} /> : <Empty>No accounts in scope.</Empty>}
      </Panel>
    </>
  );
}

function Attention({ data }) {
  return (
    <Panel title="Accounts requiring attention" detail="Conditions recorded in account and collection data."
      action={<Link to="/ugc/admin/sync">Synchronization details</Link>}>
      <div className="igx-attention-summary">
        {Object.entries(data.attention.counts).map(([label, count]) => <span key={label}><strong>{number(count)}</strong> {label}</span>)}
      </div>
      {data.attention.rows.length ? <ul className="igx-attention">{data.attention.rows.map((row) => (
        <li key={row.id}><Link to={accountPath(row.id)}>{row.name}</Link><span>{row.conditions.join(' · ')}</span></li>
      ))}</ul> : <Empty>No recorded attention conditions.</Empty>}
      <Link to="/ugc/admin/influencers">Influencer management</Link>
    </Panel>
  );
}

function Methodology({ data }) {
  return (
    <details className="igx-method">
      <summary><LuInfo /> Data coverage and methodology</summary>
      <ul>
        <li>Account totals use the latest valid stored value for each account. Combined followers can include overlapping audiences. Verification counts refer to tracked identity verification.</li>
        <li>Collected and account coverage counts use distinct stored content across the scope at the observation cutoff. Historical collection can be incomplete.</li>
        <li>Publishing uses actual publication timestamps. The date filter limits the content performance population, and interaction counts are cumulative observations of those posts. All time includes undated collected posts in content performance.</li>
        <li>Follower mean is the average of (likes + comments) ÷ followers × 100 for eligible owned posts. It uses the latest account snapshot at the cutoff; content observations and follower observations can have different timestamps. The summary weights each eligible account equally. Rates can exceed 100%.</li>
        <li>View mean is the mean of (likes + comments) ÷ views × 100 across posts with recorded interactions and positive views. Missing values are excluded. Per-account results can overlap for associated posts. Platform totals count each post once.</li>
        <li>Follower growth compares the first and last valid stored values inside the selected period. Charts show up to 120 latest observations per plotted account. {number(data.summary.growthAccounts)} accounts have two or more observations.</li>
        <li>Genre coverage uses stored active classifications. Posts requiring review are counted in a separate category. There are {number(data.counts.eligible)} eligible posts in this scope.</li>
      </ul>
    </details>
  );
}

function Skeleton() {
  return (
    <div className="igx-skeleton" role="status" aria-label="Loading Instagram overview">
      <div>{Object.keys(ranges).map((key) => <span className="ugc-skel" key={key} />)}</div>
      <span className="ugc-skel is-strip" /><div><span className="ugc-skel is-table" /><span className="ugc-skel is-table" /></div>
      <span className="ugc-skel is-table" />
    </div>
  );
}

export default function InstagramIntelligence() {
  const workspace = useUgcWorkspace();
  const [params, setParams] = useSearchParams();
  const [result, setResult] = useState(null);
  const [retry, setRetry] = useState(0);
  const [search, setSearch] = useState('');
  const [pickerSearch, setPickerSearch] = useState('');
  const [pickerPage, setPickerPage] = useState(1);
  const [picker, setPicker] = useState(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [weekly, setWeekly] = useState(false);
  const [topPage, setTopPage] = useState(1);
  const [accountPage, setAccountPage] = useState(1);
  const [audienceSort, setAudienceSort] = useState('followersDesc');
  const from = params.get('from') || '';
  const to = params.get('to') || '';
  const range = params.get('range') || (from || to ? 'custom' : '30d');
  const accountIds = params.get('account') || '';
  const selected = accountIds.split(',').filter(Boolean);
  const metric = Object.hasOwn(rankingMetrics, params.get('sort')) ? params.get('sort') : 'likes';
  const section = sections.find((name) => name.toLowerCase().replaceAll(' ', '-') === params.get('section')) || 'Overview';
  const timezone = params.get('tz') || 'Asia/Kolkata';
  const observedAt = params.get('cutoff') || '';
  const ownership = params.get('ownership') || 'associated';
  const request = JSON.stringify({
    accountIds, range, publishedFrom: range === 'custom' ? from : undefined, publishedTo: range === 'custom' ? to : undefined,
    timezone, observedAt, ownership, page: accountPage, pageSize: 10, sort: metric, topPage,
    accountSort: section === 'Audience Growth' ? audienceSort : undefined,
  });
  const key = request + ':' + retry;
  const loading = result?.key !== key;

  useEffect(() => {
    const timer = setTimeout(() => {
      setPickerSearch(search.trim());
      setPickerPage(1);
    }, 250);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    const controller = new AbortController();
    const settle = (data, message) => {
      if (!controller.signal.aborted) setResult((previous) => ({ key, data: data || previous?.data, error: message }));
    };
    getUgcInstagramAnalytics(JSON.parse(request), undefined, { signal: controller.signal }).then(
      (response) => response.success
        ? settle(response.data, '')
        : settle(null, response.message || 'Instagram analytics could not be retrieved.'),
      () => settle(null, 'Instagram analytics could not be retrieved.'),
    );
    return () => controller.abort();
  }, [key, request]);

  useEffect(() => {
    if (!pickerOpen) return undefined;
    const controller = new AbortController();
    listUgcInstagramAccounts({ q: pickerSearch, page: pickerPage }, undefined, { signal: controller.signal }).then((response) => {
      if (!controller.signal.aborted && response.success) setPicker(response.data);
    });
    return () => controller.abort();
  }, [pickerOpen, pickerSearch, pickerPage]);

  const data = result?.data;
  const latestObservation = data?.latestObservation;

  useEffect(() => {
    workspace?.setObservedAt(latestObservation || null);
  }, [workspace, latestObservation]);

  function update(patch) {
    const next = new URLSearchParams(params);
    for (const [key, value] of Object.entries(patch)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    setParams(next);
    if (!Object.hasOwn(patch, 'section')) {
      setAccountPage(1);
      setTopPage(1);
    }
  }

  function navigate(name) {
    setAccountPage(1);
    setTopPage(1);
    update({ section: name.toLowerCase().replaceAll(' ', '-') });
  }

  const zone = data?.scope.timezone || timezone;
  const overview = section === 'Overview';
  const publishing = section === 'Publishing Activity';
  const error = !loading && result?.error;

  return (
    <div className="igx">
      <header className="igx-heading">
        <div>
          <p className="igx-eyebrow"><InstagramLogo size={16} /> Instagram / Platform intelligence</p>
          <h1>Instagram overview.</h1>
          <p>Monitor audience, creator activity, publishing patterns and content performance across tracked Instagram accounts.</p>
        </div>
        <div className="igx-controls">
          <AccountPicker picker={picker} labels={data?.selectedAccounts} onToggle={setPickerOpen} selected={selected} onChange={(ids) => update({ account: ids.join(',') })} search={search} onSearch={setSearch} onPage={setPickerPage} />
          <Choice showLabel label="Publication period" value={range} options={ranges} onChange={(value) => update({ range: value, from: value === 'custom' ? from : '', to: value === 'custom' ? to : '' })} />
          {range === 'custom' && <div className="igx-date-fields">
            <label>From <input type="date" value={from} max={to || undefined} onChange={(event) => update({ from: event.target.value })} /></label>
            <label>Through <input type="date" value={to} min={from || undefined} onChange={(event) => update({ to: event.target.value })} /></label>
          </div>}
          <p className="igx-stamp"><LuClock3 /> {latestObservation ? 'Observed ' + formatTimestamp(latestObservation, zone) : 'Observation unavailable'} · {zone}</p>
        </div>
      </header>

      <nav className="igx-nav" aria-label="Instagram intelligence">
        {sections.map((name) => <button type="button" key={name} aria-current={section === name ? 'page' : undefined} onClick={() => navigate(name)}>{name}</button>)}
      </nav>
      {loading && data && <div className="igx-refresh" role="status">Refreshing stored observations…</div>}
      {error && <div className="igx-error" role="alert"><div><strong>Unable to load Instagram analytics</strong><p>{result.error}{data && ' Previous results are shown below.'}</p></div>
        <button type="button" onClick={() => setRetry(retry + 1)}>Try again</button>
      </div>}
      {loading && !data && <Skeleton />}
      {data && (
        <div className="igx-body" aria-busy={loading}>
          {overview && <Summary data={data} />}
          {!data.summary.accounts ? <Panel title="No tracked Instagram accounts"><Empty>No accounts are available in this scope.</Empty></Panel> : (
            <>
              {(overview || publishing) && (
                <div className={overview ? 'igx-grid igx-grid-main' : undefined}>
                  <PublicationChart data={weekly ? data.weekly : data.daily} weekly={weekly} setWeekly={setWeekly} zone={zone} />
                  {overview && <Audience rows={data.audience.slice(0, 6)} zone={zone} />}
                </div>
              )}
              {(overview || section === 'Accounts') && <AccountComparison accounts={data.accounts} zone={zone} onPage={setAccountPage} preview={overview} onExpand={() => navigate('Accounts')} />}
              {(overview || section === 'Engagement') && <Engagement accounts={data.accounts} preview={overview} onPage={setAccountPage} />}
              {(overview || section === 'Content') && (
                <div className="igx-grid igx-grid-main">
                  <Leaderboard top={data.top} metric={metric} setMetric={(value) => update({ sort: value })} onPage={setTopPage} preview={overview} onExpand={() => navigate('Content')} zone={zone} />
                  <Formats formats={data.formats} eligible={data.counts.eligible} />
                </div>
              )}
              {section === 'Audience Growth' && <>
                <Audience rows={data.accounts.rows.map((row) => ({ ...row, value: row.followers }))} zone={zone}
                  onSort={(value) => { setAudienceSort(value); setAccountPage(1); }} sort={audienceSort} />
                <Growth rows={data.accounts.rows} zone={zone} />
                <Pager {...data.accounts} onPage={setAccountPage} label="Audience accounts" />
              </>}
              {publishing && <PublishingPatterns data={data} zone={zone} />}
              {(overview || section === 'Content') && <Genres genres={data.genres} counts={data.counts} />}
              {section === 'Accounts' && <Attention data={data} />}
              <Methodology data={data} />
            </>
          )}
        </div>
      )}
    </div>
  );
}
