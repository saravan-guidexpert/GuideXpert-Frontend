import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  LuClapperboard,
  LuGalleryHorizontal,
  LuImage,
  LuVideo,
} from 'react-icons/lu';
import { formatNumber, formatPercent, formatTimestamp, metricText, textValue } from './format';
import {
  CollectionSyncSection,
  ConnectedAccountsSection,
  CreatorSettingsSection,
} from './CreatorManagementPanels';
import InfluencerOnboarding from '../InfluencerOnboarding';
import OriginalLinkActions from '../OriginalLink.jsx';
import { resolveThumbnail } from '../originalLink.js';
import { FALLBACK_GENRES, genreName, shortDate, stateLabel } from './genre/constants';
import GenreIntelligenceTab from './profile/GenreIntelligenceTab';
import ProfileFilterBar from './profile/ProfileFilterBar';
import ProfileHeroHeader from './profile/ProfileHeroHeader';
import ProfileNavTabs from './profile/ProfileNavTabs';
import ProfileOverviewGrid from './profile/ProfileOverviewGrid';
import './creatorIntelligence.css';
import './profile/creatorProfileV3.css';

const ANALYTICS_SECTIONS = new Set(['overview', 'content', 'growth', 'engagement', 'posting', 'formats', 'genres']);
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function formatLabel(format) {
  const label = String(format || '').replace(/[_-]+/g, ' ').trim();
  if (!label || label === 'unknown') return 'Unknown format';
  return label.charAt(0).toUpperCase() + label.slice(1);
}

const GENRE_TAXONOMY = FALLBACK_GENRES.map(([id, name]) => ({ id, name }));

function postTitle(item) {
  const classification = item.classification?.availability === 'present' ? item.classification : null;
  const classified = classification?.contentTitle ? String(classification.contentTitle).trim() : '';
  if (classified) return { text: classified, source: 'classification' };
  const stored = textValue(item.title);
  if (stored && !/^[a-f0-9]{24}$/i.test(stored)) return { text: stored, source: 'stored' };
  const caption = textValue(item.caption).replace(/\s+/g, ' ').trim();
  if (caption) return { text: caption.length > 90 ? `${caption.slice(0, 87).trim()}…` : caption, source: 'caption' };
  const format = item.format && item.format !== 'unknown' ? formatLabel(item.format) : '';
  const when = item.publishedAt ? shortDate(item.publishedAt) : '';
  return { text: [format, when].filter(Boolean).join(' · ') || 'Untitled content', source: 'fallback' };
}

function classificationWord(item) {
  const row = item.classification;
  if (!row) return 'Unclassified';
  if (row.status === 'queued' || row.reason === 'queued') return 'Queued';
  if (row.status === 'processing' || row.reason === 'classifying') return 'Classifying';
  if (row.status === 'budget_blocked' || row.reason === 'budget_blocked') return 'Queued';
  if (row.availability !== 'present') return 'Unclassified';
  return stateLabel(row.status || 'classified');
}

function genreWord(item) {
  const row = item.classification;
  if (!row || row.availability !== 'present' || !row.primaryGenre || row.primaryGenre === 'unclassified') return '';
  return genreName(GENRE_TAXONOMY, row.primaryGenre) || '';
}

function recordNote(item) {
  if (item.classification?.reason === 'queued' || item.classification?.status === 'queued') {
    return 'This post is queued for video genre classification. The genre screen shows the live status.';
  }
  if (item.classification?.reason === 'classifying' || item.classification?.status === 'processing') {
    return 'Video genre classification is in progress.';
  }
  if (item.classification?.reason === 'budget_blocked' || item.classification?.status === 'budget_blocked') {
    return 'This post is queued for genre classification and is processed automatically.';
  }
  if (item.classification?.reason === 'awaiting_historical_classification') {
    return 'This historical post is waiting to join the video genre queue.';
  }
  if (!item.classification || item.classification.availability !== 'present') return 'No stored genre classification for this post.';
  return '';
}

function relationshipLabel(value) {
  if (value === 'owned') return 'Owned';
  if (value === 'collaborator') return 'Collaborator-associated';
  return 'Unavailable';
}

function rateText(engagement) {
  const mean = engagement?.meanOfIndividualRates;
  if (mean?.status === 'present' && typeof mean.value === 'number') return formatPercent(mean.value);
  return metricText({ availability: engagement?.status || mean?.status || 'missing' });
}

function filtersModified(filters) {
  return Boolean(
    filters.platform
    || filters.ownership !== 'associated'
    || filters.format
    || filters.publishedFrom
    || filters.publishedTo
    || filters.observedAt
    || filters.sort !== 'likes'
    || filters.timezone !== 'Asia/Kolkata',
  );
}

function FormatIcon({ format }) {
  const props = { size: 14, 'aria-hidden': true };
  if (format === 'carousel') return <LuGalleryHorizontal {...props} />;
  if (format === 'reel') return <LuClapperboard {...props} />;
  if (format === 'video') return <LuVideo {...props} />;
  return <LuImage {...props} />;
}

function EngagementCard({ report }) {
  const follower = report.engagement?.followerBased;
  const view = report.engagement?.viewBased;
  const youtube = report.accountOverview.account.platform === 'youtube';
  const primary = youtube ? report.engagement?.subscriberBased : follower;
  const primaryLabel = youtube ? 'Subscriber-based mean' : 'Follower-based mean';
  return (
    <section className="ugc-studio-card ugc-ci-rates">
      <h2>Engagement intelligence</h2>
      <p>Mean of individual rates. Each item has equal weight.</p>
      <div>
        <article>
          <strong>{rateText(primary)}</strong>
          <span>{primaryLabel}</span>
        </article>
        <article>
          <strong>{rateText(view)}</strong>
          <span>View-based mean</span>
        </article>
      </div>
    </section>
  );
}

function SortSwitch({ sort, onChange }) {
  return (
    <div className="ugc-studio-switch" role="group" aria-label="Ranking metric">
      {['likes', 'comments', 'views'].map((metric) => (
        <button key={metric} type="button" className={sort === metric ? 'is-selected' : ''} aria-pressed={sort === metric} onClick={() => onChange({ sort: metric })}>
          {metric.charAt(0).toUpperCase() + metric.slice(1)}
        </button>
      ))}
    </div>
  );
}

function PostThumb({ item }) {
  const src = resolveThumbnail(item.thumbnail);
  const [broken, setBroken] = useState(false);
  if (!src || broken) {
    return (
      <span className="ugc-ci-thumb is-empty">
        <FormatIcon format={item.format} />
        <em>Preview unavailable</em>
      </span>
    );
  }
  return <img className="ugc-ci-thumb" src={src} alt="" onError={() => setBroken(true)} />;
}

function ContentRow({ item, timezone, selected, onSelect }) {
  const title = postTitle(item);
  const genre = genreWord(item);
  return (
    <button
      type="button"
      className={selected ? 'ugc-ci-row is-selected' : 'ugc-ci-row'}
      aria-pressed={selected}
      onClick={onSelect}
    >
      <PostThumb item={item} />
      <span className="ugc-ci-copy">
        <strong title={title.text}>{title.text}</strong>
        {title.source === 'classification' ? <em>Stored classification title</em> : null}
        <span>{[formatLabel(item.format), shortDate(item.publishedAt, timezone), classificationWord(item), genre].filter((part) => part && part !== 'Unknown format').join(' · ')}</span>
      </span>
      <span className="ugc-ci-metrics">
        <span><b>{metricText(item.likes)}</b><em>Likes</em></span>
        <span><b>{metricText(item.comments)}</b><em>Comments</em></span>
        <span><b>{metricText(item.views)}</b><em>Views</em></span>
      </span>
    </button>
  );
}

function HistoryChart({ points, timezone, label }) {
  const usable = (points || []).filter((point) => Number.isFinite(Number(point.value)));
  if (usable.length < 2) {
    return (
      <section className="ugc-studio-card">
        <h2>{label} history</h2>
        <p>Insufficient historical observations.</p>
        <p>{usable.length === 1 ? `Current ${label.toLowerCase()}: ${formatNumber(Number(usable[0].value))}.` : 'No stored audience observations.'}</p>
        <p>Stored observations: {formatNumber(usable.length)}. Audience growth becomes available after multiple valid account snapshots have been collected.</p>
      </section>
    );
  }
  const values = usable.map((point) => Number(point.value));
  const min = Math.min(...values);
  const max = Math.max(...values);
  const width = 640;
  const height = 180;
  const coords = values.map((value, index) => {
    const x = values.length === 1 ? width / 2 : (index / (values.length - 1)) * width;
    const y = max === min ? height / 2 : height - 16 - ((value - min) / (max - min)) * (height - 32);
    return `${x},${y}`;
  }).join(' ');
  return (
    <section className="ugc-studio-card">
      <h2>{label} history</h2>
      <p>Each point is a stored observation. Missing days are not filled in.</p>
      <svg className="ugc-studio-line" viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`${label} history`}>
        <polyline points={coords} />
      </svg>
      <ul className="ugc-sr">
        {usable.map((point) => <li key={point.observedAt}>{label} {formatNumber(Number(point.value))} at {formatTimestamp(point.observedAt, timezone)}</li>)}
      </ul>
    </section>
  );
}

function Distribution({ title, rows, timezoneLabel }) {
  const max = rows.reduce((peak, row) => Math.max(peak, row.count || 0), 0);
  if (!rows.length) return <section className="ugc-studio-card"><h2>{title}</h2><p className="ugc-studio-empty">No observed publications in this sample.</p></section>;
  return (
    <section className="ugc-studio-card">
      <h2>{title}</h2>
      {timezoneLabel ? <p>{timezoneLabel}</p> : <p>Counts describe the collected sample only.</p>}
      <div className={rows.length > 12 ? 'ugc-studio-hours' : 'ugc-studio-week'}>
        {rows.map((row) => (
          <div key={row.label} title={`${row.label}: ${row.count}`}>
            <span><b style={{ height: `${max ? Math.max(row.count ? 8 : 0, (row.count / max) * 100) : 0}%` }} /></span>
            <em>{row.axis || ''}</em>
            <strong>{row.count}</strong>
          </div>
        ))}
      </div>
    </section>
  );
}

function FormatTable({ report }) {
  const items = report.formats?.items || [];
  const visible = items.filter((item) => item.count > 0);
  const total = visible.reduce((sum, item) => sum + item.count, 0);
  return (
    <section className="ugc-studio-card">
      <h2>Format performance</h2>
      <p>Averages use stored observations for that format. A missing average is not zero. Reel, image, carousel, and video describe format, not genre.</p>
      {total > 0 ? <div className="ugc-studio-segment" style={{ background: `linear-gradient(90deg, ${visible.reduce((segments, item, index) => {
        const start = segments.cursor;
        const next = start + (item.count / total) * 100;
        return { cursor: next, parts: [...segments.parts, `${index % 2 === 0 ? '#3459e6' : '#92a5e8'} ${start}% ${next}%`] };
      }, { cursor: 0, parts: [] }).parts.join(', ')})` }} /> : null}
      <div className="overflow-x-auto">
        <table className="ugc-studio-table">
          <caption className="ugc-sr">Content format performance</caption>
          <thead>
            <tr>{['Format', 'Content count', 'Share', 'Average likes', 'Average views'].map((heading) => <th key={heading} scope="col">{heading}</th>)}</tr>
          </thead>
          <tbody>
            {items.map((item) => (
              <tr key={item.format}>
                <th scope="row"><FormatIcon format={item.format} /> {formatLabel(item.format)}</th>
                <td>{formatNumber(item.count)}</td>
                <td>{item.percentage == null ? 'Unavailable' : formatPercent(item.percentage)}</td>
                <td>{item.likes?.average == null ? 'Unavailable' : formatNumber(item.likes.average)}</td>
                <td>{item.views?.average == null ? 'Unavailable' : formatNumber(item.views.average)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function Inspector({ item, timezone }) {
  if (!item) return <section className="ugc-studio-card"><h2>Selected content</h2><p>No collected content matches these filters.</p></section>;
  const title = postTitle(item);
  const genre = genreWord(item);
  const row = item.classification?.availability === 'present' ? item.classification : null;
  const caption = textValue(item.caption);
  const note = recordNote(item);
  return (
    <section className="ugc-studio-card ugc-ci-inspector" aria-label="Selected content">
      <h2>Selected content</h2>
      <div className="ugc-ci-preview"><PostThumb item={item} /></div>
      <h3 title={title.text}>{title.text}</h3>
      {title.source === 'classification' ? <p>Stored classification title, not the original provider title.</p> : null}
      <p>{[formatLabel(item.format), relationshipLabel(item.relationship)].filter((part) => part && part !== 'Unknown format').join(' · ')}</p>
      <dl>
        <div><dt>Published</dt><dd>{formatTimestamp(item.publishedAt, timezone)}</dd></div>
        <div><dt>Observed</dt><dd>{formatTimestamp(item.observedAt, timezone)}</dd></div>
        <div><dt>Likes</dt><dd>{metricText(item.likes)}</dd></div>
        <div><dt>Comments</dt><dd>{metricText(item.comments)}</dd></div>
        <div><dt>Views</dt><dd>{metricText(item.views)}</dd></div>
        <div><dt>Classification</dt><dd>{classificationWord(item)}{genre ? ` · ${genre}` : ''}</dd></div>
        {row?.secondaryGenres?.length ? <div><dt>Secondary genres</dt><dd>{row.secondaryGenres.map((id) => genreName(GENRE_TAXONOMY, id) || id).join(', ')}</dd></div> : null}
        {row?.detailedGenre ? <div><dt>Detailed genre</dt><dd>{row.detailedGenre}</dd></div> : null}
        {row?.contentIntent ? <div><dt>Content intent</dt><dd>{row.contentIntent}</dd></div> : null}
        {row?.reviewStatus ? <div><dt>Review</dt><dd>{stateLabel(row.reviewStatus)}</dd></div> : null}
      </dl>
      {note ? <p>{note}</p> : null}
      {caption ? <details><summary>Caption</summary><p>{caption}</p></details> : <p>No caption stored.</p>}
      <div className="ugc-detail-account-actions">
        <OriginalLinkActions variant="pills" permalink={item.permalink} platform={item.platform} format={item.format} />
        {item.contentId ? <Link className="ugc-studio-btn" to={`/ugc/admin/content/${item.contentId}`}>Content intelligence</Link> : null}
      </div>
    </section>
  );
}

function ContentWorkspace({ content, timezone, onChange }) {
  const page = content?.content;
  const items = page?.items || [];
  const [picked, setPicked] = useState('');
  const selectedId = items.some((item) => item.contentId === picked) ? picked : (items[0]?.contentId || '');
  const selected = items.find((item) => item.contentId === selectedId) || null;
  if (!page) return <p className="ugc-studio-empty">Loading collected content.</p>;
  const pageCount = Math.max(1, Math.ceil((page.total || 0) / (page.pageSize || 1)));
  const sampleNote = 'Ranked within the analyzed sample, at most 500 posts. This is not a lifetime ranking.';
  return (
    <div className="ugc-ci-performance">
      <div className="ugc-ci-performance-head">
        <div>
          <h2>Content performance</h2>
          <p>{formatNumber(page.total)} collected items in this sample. {sampleNote}</p>
        </div>
        <SortSwitch sort={page.sort || 'likes'} onChange={onChange} />
      </div>
      <p className="ugc-studio-note">Historical posts are queued for video genre classification. The genre screen shows Queued, Classifying, and Classified as each video is processed automatically. Nothing on this page starts a classification.</p>
      <div className="ugc-ci-workspace">
        <section className="ugc-studio-card ugc-ci-list" aria-label="Collected posts">
          {items.length ? items.map((item) => (
            <ContentRow
              key={item.contentId || item.platformContentId}
              item={item}
              timezone={timezone}
              selected={item.contentId === selectedId}
              onSelect={() => setPicked(item.contentId || '')}
            />
          )) : <p>No collected content matches these filters.</p>}
          {page.total > 0 ? (
            <div className="ugc-studio-pager">
              <button type="button" onClick={() => onChange({ page: String(Math.max(1, Number(page.page) - 1)) })}>Previous</button>
              <span>Page {page.page} of {pageCount}</span>
              <button type="button" onClick={() => onChange({ page: String(Number(page.page) + 1) })}>Next</button>
            </div>
          ) : null}
        </section>
        <Inspector item={selected} timezone={timezone} />
      </div>
    </div>
  );
}

function Coverage({ report }) {
  const quality = report.dataQuality || {};
  const follower = report.engagement?.followerBased?.aggregateRatio;
  const view = report.engagement?.viewBased?.aggregateRatio;
  return (
    <section className="ugc-studio-coverage">
      <p>{quality.partialCollection ? 'Showing collected content, not complete account history.' : 'Collected publications match the stored sample.'}</p>
      <details>
        <summary>Data coverage &amp; methodology</summary>
        <ul>
          <li>The mean gives every contributing item equal weight. The cumulative ratio divides one summed numerator by one denominator. A cumulative ratio above 100% is not a share of unique followers.</li>
          <li>Cumulative follower-based ratio: {follower?.status === 'present' ? formatPercent(follower.value) : 'Unavailable'}{follower?.numerator != null ? ` (${formatNumber(follower.numerator)} / ${formatNumber(follower.denominator)})` : ''}.</li>
          <li>Cumulative view-based ratio: {view?.status === 'present' ? formatPercent(view.value) : 'Unavailable'}{view?.numerator != null ? ` (${formatNumber(view.numerator)} / ${formatNumber(view.denominator)})` : ''}.</li>
          <li>Missing likes, comments, and views are excluded. They are not counted as zero.</li>
          <li>{quality.ownershipLimitation || 'A different owner id is evidence of an ownership difference. It is not proof of an official collaboration.'}</li>
          {report.formats?.shortsClassification?.availability === 'unsupported' ? <li>Classification is unavailable. Content format is not genre.</li> : null}
        </ul>
      </details>
    </section>
  );
}

function Posting({ report, timezone }) {
  const posting = report.posting || {};
  const weekSource = posting.weekdayDistribution || [];
  const weekdays = weekSource.length ? WEEKDAYS.map((name) => weekSource.find((row) => row.weekday === name) || { weekday: name, count: 0 }) : [];
  const hourSource = posting.hourDistribution || [];
  const hours = hourSource.length ? Array.from({ length: 24 }, (_, hour) => hourSource.find((row) => row.hour === hour) || { hour, count: 0 }) : [];
  return (
    <div className="ugc-studio-stack">
      <p className="ugc-studio-note">
        {posting.label === 'observed_sample' ? 'Collected sample, not complete posting history.' : 'The collected publications match the provider-reported count.'}
        {' '}Latest publication: {formatTimestamp(posting.latestPublishedAt, timezone)}. Times use {posting.timezone || timezone}.
      </p>
      <div className="ugc-studio-row-1">
        <Distribution title="Publication weekday" rows={weekdays.map((row) => ({ label: row.weekday, axis: row.weekday, count: row.count }))} />
        <Distribution title="Publication hour" timezoneLabel={`Hour of publication in ${posting.timezone || timezone}. Equal counts use equal heights.`} rows={hours.map((row) => ({ label: `${row.hour}:00`, axis: row.hour % 6 === 0 ? String(row.hour).padStart(2, '0') : '', count: row.count }))} />
      </div>
      <Coverage report={report} />
    </div>
  );
}

export default function CreatorStudio({
  loading,
  error,
  creatorName,
  creatorRecord = null,
  accounts,
  selected,
  influencerRows = [],
  operationsAccounts = [],
  syncHistory = [],
  genrePortfolio,
  filters,
  search,
  content,
  contentError,
  onChange,
  onReset,
  onRefresh,
}) {
  const [linkingAccount, setLinkingAccount] = useState(false);
  const requested = filters.section || 'overview';
  const managementSections = new Set(['accounts', 'collection', 'settings']);
  const canRenderWithoutAnalytics = Boolean(creatorRecord && (managementSections.has(requested) || !selected));
  const section = (!selected && creatorRecord && requested !== 'genres' && !managementSections.has(requested)) ? 'accounts' : requested;
  const effectiveName = creatorName || creatorRecord?.displayName || 'Influencer';

  const sectionMeta = {
    overview: ['Performance overview', 'Stored observations across collected posts'],
    content: ['Performance filters', 'Filter collected content performance'],
    growth: ['Audience filters', 'Filter audience observation snapshots'],
    engagement: ['Engagement filters', 'Filter rate calculations'],
    posting: ['Posting activity filters', 'Filter weekday and hourly distribution'],
    formats: ['Format filters', 'Filter collected media format counts'],
    genres: ['Genre intelligence.', 'Content categories and audience performance.'],
  };
  const [filterHeading, filterSub] = sectionMeta[section] || sectionMeta.overview;
  const genreActive = section === 'genres';

  return (
    <div className="ugc-studio ugc-profile-v3">
      {loading && !creatorRecord && !selected ? (
        <div className="ugc-p3-skel-wrap" role="status" aria-label="Loading creator analytics">
          <div className="ugc-p3-skel-hero" />
          <div className="ugc-p3-skel-tabs" />
          <div className="ugc-p3-bento">
            <div className="ugc-p3-col-7 ugc-p3-skel-box" />
            <div className="ugc-p3-col-5 ugc-p3-skel-box" />
          </div>
        </div>
      ) : null}
      {!loading && error && !creatorRecord ? (
        <section className="ugc-studio-card" role="alert">
          <h1>Unable to load creator analytics</h1>
          <p>{error}</p>
        </section>
      ) : null}
      {!loading && !error && !selected && !creatorRecord ? (
        <section className="ugc-studio-card" role="alert"><h1>This creator has no active platform account.</h1></section>
      ) : null}
      {(selected || canRenderWithoutAnalytics) ? (
        <>
          <ProfileHeroHeader
            creatorName={effectiveName}
            creatorRecord={creatorRecord}
            selected={selected}
            accounts={accounts}
            influencerRows={influencerRows}
            operationsAccounts={operationsAccounts}
            search={search}
            onChange={onChange}
            onLinkAccount={() => setLinkingAccount(true)}
          />
          <ProfileNavTabs section={section} onChange={onChange} />

          {ANALYTICS_SECTIONS.has(section) && (selected || genreActive) ? (
            <ProfileFilterBar
              heading={filterHeading}
              subtitle={filterSub}
              filters={filters}
              modified={filtersModified(filters)}
              onChange={onChange}
              onReset={onReset}
              variant={genreActive ? 'genre' : 'default'}
            />
          ) : null}

          {section === 'accounts' ? (
            <ConnectedAccountsSection
              creator={creatorRecord}
              influencerRows={influencerRows}
              operationsAccounts={operationsAccounts}
              onLinkAccount={() => setLinkingAccount(true)}
              onRefresh={onRefresh}
            />
          ) : null}

          {section === 'collection' ? (
            <CollectionSyncSection
              creator={creatorRecord || { id: selected?.accountOverview?.account?.creatorId, displayName: effectiveName, accounts: selected ? [{ id: selected.accountOverview.account.id, platform: selected.accountOverview.account.platform, handle: textValue(selected.accountOverview.profile?.handle), identityStatus: selected.accountOverview.account.identityStatus, status: 'active' }] : [] }}
              selectedAccountId={selected?.accountOverview?.account?.id}
              influencerRows={influencerRows}
              operationsAccounts={operationsAccounts}
              syncHistory={syncHistory}
              onRefresh={onRefresh}
            />
          ) : null}

          {genreActive ? (
            <GenreIntelligenceTab data={genrePortfolio?.data} error={genrePortfolio?.error} loading={!genrePortfolio} creatorId={creatorRecord?.id} filters={filters} />
          ) : null}

          {section === 'settings' ? (
            <CreatorSettingsSection
              key={creatorRecord?.id || 'settings'}
              creator={creatorRecord}
              onRefresh={onRefresh}
            />
          ) : null}

          {section === 'overview' && selected ? (
            <ProfileOverviewGrid
              report={selected}
              timezone={filters.timezone}
              onChange={onChange}
              coverageNode={<Coverage report={selected} />}
            />
          ) : null}
          {section === 'content' && selected ? (
            contentError ? <p className="ugc-studio-warn" role="alert">{contentError}</p> : (
              <ContentWorkspace content={content} timezone={filters.timezone} onChange={onChange} />
            )
          ) : null}
          {section === 'growth' && selected ? (
            <HistoryChart
              points={selected.accountOverview.account.platform === 'youtube' ? selected.growth?.account?.subscribers?.series : selected.growth?.account?.followers?.series}
              timezone={filters.timezone}
              label={selected.accountOverview.account.platform === 'youtube' ? 'Subscribers' : 'Followers'}
            />
          ) : null}
          {section === 'engagement' && selected ? (
            <div className="ugc-studio-stack">
              <EngagementCard report={selected} />
              <section className="ugc-studio-card">
                <h2>Cumulative ratios</h2>
                <p>These divide one summed numerator by one denominator. They are not the mean rates above.</p>
                <Coverage report={selected} />
              </section>
            </div>
          ) : null}
          {section === 'posting' && selected ? <Posting report={selected} timezone={filters.timezone} /> : null}
          {section === 'formats' && selected ? (
            <div className="ugc-studio-stack">
              <FormatTable report={selected} />
              <Coverage report={selected} />
            </div>
          ) : null}

          {linkingAccount && creatorRecord ? (
            <InfluencerOnboarding
              initialCreator={creatorRecord}
              onClose={(committed) => {
                setLinkingAccount(false);
                if (committed) onRefresh?.();
              }}
            />
          ) : null}
        </>
      ) : null}
    </div>
  );
}
