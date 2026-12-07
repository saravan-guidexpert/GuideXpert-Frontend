import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  LuArrowUpRight,
  LuBadgeCheck,
  LuClapperboard,
  LuInfo,
  LuLibrary,
  LuUsers,
} from 'react-icons/lu';
import { InstagramLogo, YouTubeLogo } from '../workspace/platformLogos';
import { getUgcAnalyticsOverview, listUgcAnalyticsCreators, listUgcContentLibrary } from '../../../utils/adminApi';
import { formatCompactNumber, formatNumber, formatPercent, formatTimestamp, metricText, textValue } from './format';
import { useUgcFilters } from './filters';
import { EmptyState, ErrorState } from './ui';
import { useUgcWorkspace } from '../workspace/ugcWorkspaceContext';
import OriginalLinkActions from '../OriginalLink.jsx';

function libraryPayload(response) {
  if (!response?.success) return { items: [], total: null };
  return {
    items: response.data?.content?.items || [],
    total: typeof response.data?.content?.total === 'number' ? response.data.content.total : null,
  };
}

function meaningfulText(value) {
  const text = String(value || '').trim();
  if (!text || text === '…' || text === '...') return '';
  return text;
}

function isNoiseTag(word) {
  const plain = word.normalize('NFKD').replace(/[^\p{L}\p{N}]+/gu, '');
  return /^(fyp+|viral\w*|shorts?|ytshorts|youtubeshorts|explore\w*|reels?|trending|foryou|bestie|feed|dancesongs?)$/i.test(plain);
}

function titleWords(chunk) {
  return String(chunk || '').split(/\s+/).flatMap((word) => {
    const clean = word
      .replace(/^[#|]+/, '')
      .replace(/[|,]+$/g, '')
      .replace(/[\p{Extended_Pictographic}\uFE0F]+/gu, '');
    if (!clean || !/[\p{L}\p{N}]/u.test(clean) || clean.length > 28 || isNoiseTag(clean) || /[\u0250-\u02AF\u1D00-\u1DBF]/u.test(clean)) return [];
    return [clean];
  });
}

function displayTitle(value) {
  const text = meaningfulText(value).replace(/\s+/g, ' ').trim();
  if (!text) return '';
  const hashtagLed = text.startsWith('#');
  const hashAt = text.search(/#\S/);
  const pipeAt = text.indexOf('|');
  let source = text;
  if (!hashtagLed && pipeAt > 0) source = text.slice(0, pipeAt);
  else if (!hashtagLed && hashAt > 12) source = text.slice(0, hashAt);
  let words = titleWords(source);
  if (words.join(' ').trim().length < 2) words = titleWords(text);
  words = words.slice(0, hashtagLed ? 4 : 10);
  const prose = words.join(' ')
    .replace(/\s+(?:from|via|with|and)\s+\S+$/i, '')
    .replace(/\s+(?:from|via|with|and)\s*$/i, '')
    .trim();
  return prose.length > 1 ? prose : '';
}

function formatLabel(format) {
  const label = String(format || '').replace(/[_-]+/g, ' ').trim();
  if (!label) return '';
  return label.charAt(0).toUpperCase() + label.slice(1);
}

function contentPresentation(item) {
  const full = meaningfulText(textValue(item.title)) || meaningfulText(textValue(item.caption));
  const cleaned = displayTitle(full);
  if (cleaned) return { label: cleaned, full, fallback: false };
  if (item.format) {
    const platform = item.platform === 'youtube' ? 'YouTube' : item.platform === 'instagram' ? 'Instagram' : '';
    const format = formatLabel(item.format).toLowerCase();
    return { label: platform ? `${platform} ${format}` : formatLabel(item.format), full, fallback: true };
  }
  return { label: item.platformContentId || 'Untitled content', full, fallback: true };
}

function formatShortDate(value, timezone = 'Asia/Kolkata') {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', timeZone: timezone }).format(date);
}

function formatCompactTimestamp(value, timezone = 'Asia/Kolkata') {
  if (!value) return 'No observation';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'No observation';
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
    timeZone: timezone,
  }).format(date);
}

function presentNumber(metric) {
  if (!metric || (metric.availability !== 'present' && metric.availability !== 'zero')) return null;
  return typeof metric.value === 'number' ? metric.value : null;
}

function audienceLabel(account) {
  const youtube = account.platform === 'youtube';
  const metric = youtube ? account.subscribers : account.followers;
  const unit = youtube ? 'subscribers' : 'followers';
  const value = presentNumber(metric);
  if (value == null) {
    const text = metricText(metric);
    return { shown: text === 'Unavailable' ? 'Unavailable' : `${text} ${unit}`, full: text };
  }
  const compact = formatCompactNumber(value);
  return { compact, unit, shown: `${compact} ${unit}`, full: `${formatNumber(value)} ${unit}` };
}

function engagementBits(item) {
  const follower = item.engagement?.followerBased?.meanOfIndividualRates;
  const view = item.engagement?.viewBased?.meanOfIndividualRates;
  if (item.platform === 'instagram' && follower?.status === 'present' && typeof follower.value === 'number') {
    return { value: formatPercent(follower.value), label: 'Follower-based mean' };
  }
  if (item.platform === 'youtube' && view?.status === 'present' && typeof view.value === 'number') {
    return { value: formatPercent(view.value), label: 'View-based mean' };
  }
  return null;
}

function engagementCaption(account) {
  if (account.platform === 'instagram') return 'Follower-based mean';
  if (account.platform === 'youtube') return 'View-based mean';
  return account.averageEngagement?.label || '';
}

function platformName(value) {
  if (value === 'instagram') return 'Instagram';
  if (value === 'youtube') return 'YouTube';
  return value || 'Unavailable';
}

function providerLine(account) {
  const total = metricText(account?.providerReportedContentCount);
  return total === 'Unavailable' ? 'Provider total unavailable' : `${total} provider-reported`;
}

const TABLE_COLUMNS = [
  { label: 'Account', width: '19%' },
  { label: 'Platform', width: '11%' },
  { label: 'Audience', width: '10%', end: true },
  { label: 'Content coverage', width: '16%', end: true },
  { label: 'Engagement', width: '15%', end: true },
  { label: 'Last observed', width: '14%' },
  { label: 'Action', width: '15%' },
];

function initials(name) {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return 'C';
  return `${parts[0][0] || ''}${parts[1]?.[0] || ''}`.toUpperCase();
}

export default function UgcOverviewPage() {
  const workspace = useUgcWorkspace();
  const { filters, update, search } = useUgcFilters();
  const [draft, setDraft] = useState(filters.q);
  const [overview, setOverview] = useState(null);
  const [directory, setDirectory] = useState(null);
  const [recent, setRecent] = useState([]);
  const [instagram, setInstagram] = useState({ items: [], total: null });
  const [youtube, setYoutube] = useState({ items: [], total: null });
  const [rankPlatform, setRankPlatform] = useState('instagram');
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
    workspace.setSearch({ label: 'Search creators', value: draft, onChange: setDraft });
    return () => workspace.setSearch(null);
  }, [workspace, draft]);

  useEffect(() => {
    const controller = new AbortController();
    const options = { signal: controller.signal };
    Promise.all([
      getUgcAnalyticsOverview(undefined, options),
      listUgcAnalyticsCreators({ q: filters.q || undefined, platform: filters.platform || undefined, page: filters.page, pageSize: '10' }, undefined, options),
      listUgcContentLibrary({ sort: 'publishedAt', page: '1', pageSize: '5' }, undefined, options),
      listUgcContentLibrary({ platform: 'instagram', sort: 'likes', page: '1', pageSize: '5' }, undefined, options),
      listUgcContentLibrary({ platform: 'youtube', sort: 'likes', page: '1', pageSize: '5' }, undefined, options),
    ]).then(([summary, creators, recentResult, instagramResult, youtubeResult]) => {
      if (controller.signal.aborted || summary.aborted) return;
      if (!summary.success || !creators.success) {
        setError(summary.message || creators.message || 'The analytics could not be loaded.');
        setOverview(null);
        setDirectory(null);
      } else {
        setError('');
        setOverview(summary.data.overview);
        setDirectory(creators.data);
        setRecent(libraryPayload(recentResult).items);
        setInstagram(libraryPayload(instagramResult));
        setYoutube(libraryPayload(youtubeResult));
        if (workspace) workspace.setObservedAt(summary.data.overview.latestObservedAt);
      }
      setLoading(false);
    });
    return () => controller.abort();
  }, [filters.q, filters.platform, filters.page]);

  if (loading) {
    return (
      <div className="ugc-stack" role="status" aria-label="Loading analytics">
        <p className="ugc-sr">Loading analytics</p>
        <div className="ugc-skel is-strip" />
        <div className="ugc-skel is-cards" />
        <div className="ugc-skel is-table" />
      </div>
    );
  }
  if (error) return <ErrorState message={error} />;
  if (!overview) return <EmptyState message="No analytics are available." />;

  const trackedAccounts = (overview.instagramAccounts || 0) + (overview.youtubeAccounts || 0);
  const filtersActive = Boolean(filters.platform || filters.q);
  const rows = (directory?.creators || []).flatMap((creator) => (
    (creator.accounts.length ? creator.accounts : [{ accountId: 'none' }]).map((account) => ({ creator, account }))
  ));
  const ranked = rankPlatform === 'youtube' ? youtube.items : instagram.items;
  const igAccount = overview.instagramAccounts === 1 ? rows.find(({ account }) => account.platform === 'instagram') : null;
  const ytAccount = overview.youtubeAccounts === 1 ? rows.find(({ account }) => account.platform === 'youtube') : null;

  return (
    <div className="ugc-stack">
      <header className="ugc-intro">
        <div>
          <h1>Creator intelligence</h1>
          <p>Monitor creator activity, audience engagement and content performance.</p>
        </div>
        <Link className="ugc-btn" to="/ugc/admin/influencers">View influencers <LuArrowUpRight size={14} aria-hidden="true" /></Link>
      </header>

      <section className="ugc-strip" aria-label="Primary metrics">
        <Metric icon={LuUsers} label="Active creators" value={formatNumber(overview.activeCreators)} detail="With an active record" hint="Creators with an active record." />
        <Metric
          icon={LuClapperboard}
          label="Tracked accounts"
          value={formatNumber(trackedAccounts)}
          detail={`${formatNumber(overview.instagramAccounts || 0)} Instagram · ${formatNumber(overview.youtubeAccounts || 0)} YouTube`}
          hint="Instagram and YouTube accounts are counted separately and never combined."
        />
        <Metric icon={LuBadgeCheck} label="Verified accounts" value={formatNumber(overview.verifiedAccounts)} detail={`of ${formatNumber(trackedAccounts)} tracked`} hint="Accounts whose identity status is verified." />
        <Metric icon={LuLibrary} label="Collected content" value={formatNumber(overview.collectedContent)} detail="Distinct linked content" hint="Distinct content items linked to tracked accounts. This is a collected sample, not complete account history." />
      </section>

      <section>
        <div className="ugc-section-head">
          <h2>Platform overview</h2>
        </div>
        <div className="ugc-platforms">
          <PlatformModule
            kind="ig"
            icon={InstagramLogo}
            title="Instagram"
            noun="account"
            count={overview.instagramAccounts}
            collected={instagram.total}
            href="/ugc/admin/instagram"
            action="Instagram analytics"
            record={igAccount}
            audienceUnit="Followers"
          />
          <PlatformModule
            kind="yt"
            icon={YouTubeLogo}
            title="YouTube"
            noun="channel"
            count={overview.youtubeAccounts}
            collected={youtube.total}
            href="/ugc/admin/youtube"
            action="YouTube analytics"
            record={ytAccount}
            audienceUnit="Subscribers"
          />
        </div>
      </section>

      <section className="ugc-grid-card">
        <div className="ugc-toolbar">
          <div>
            <h2>Creator performance</h2>
            <p>Tracked accounts and observed metrics.</p>
          </div>
          <div className="ugc-toolbar-controls">
            <span className="ugc-count" title={typeof directory?.total === 'number' ? `${formatNumber(directory.total)} creators match` : undefined}>
              {formatNumber(rows.length)} {rows.length === 1 ? 'account' : 'accounts'}
              {typeof directory?.total === 'number' && directory.total > (directory.creators || []).length ? ` · ${formatNumber((directory.creators || []).length)} of ${formatNumber(directory.total)} creators` : ''}
            </span>
            <label className="ugc-field">
              <span className="ugc-sr">Platform</span>
              <select value={filters.platform} onChange={(event) => update({ platform: event.target.value })}>
                <option value="">All platforms</option>
                <option value="instagram">Instagram</option>
                <option value="youtube">YouTube</option>
              </select>
            </label>
            {filtersActive ? (
              <button type="button" className="ugc-btn" onClick={() => { setDraft(''); update({ platform: '', q: '' }); }}>Clear filters</button>
            ) : null}
            <Link className="ugc-btn" to="/ugc/admin/influencers">View all influencers <LuArrowUpRight size={14} aria-hidden="true" /></Link>
          </div>
        </div>
        {workspace ? null : (
          <label className="ugc-field" style={{ display: 'block', marginBottom: 12 }}>
            Search creators
            <input style={{ display: 'block', width: '100%', marginTop: 4, height: 40, borderRadius: 10, border: '1px solid #e5e7eb', padding: '0 12px' }} value={draft} onChange={(event) => setDraft(event.target.value)} />
          </label>
        )}
        {rows.length ? (
          <div className="ugc-table-wrap">
            <table className="ugc-table">
              <colgroup>
                {TABLE_COLUMNS.map((column) => <col key={column.label} style={{ width: column.width }} />)}
              </colgroup>
              <thead>
                <tr>{TABLE_COLUMNS.map((column) => <th key={column.label} className={column.end ? 'ugc-end' : undefined}>{column.label}</th>)}</tr>
              </thead>
              <tbody>
                {rows.map(({ creator, account }) => {
                  const audience = audienceLabel(account);
                  const platformClass = account.platform === 'youtube' ? 'is-yt' : account.platform === 'instagram' ? 'is-ig' : '';
                  return (
                    <tr key={`${creator.creatorId}-${account.accountId}`}>
                      <td>
                        <div className="ugc-creator">
                          <span className="ugc-avatar" aria-hidden="true">{initials(creator.displayName)}</span>
                          <span>
                            <strong title={creator.displayName}>{creator.displayName}</strong>
                            <span className="ugc-clip">{account.handle ? metricText(account.handle) : 'Account'}</span>
                          </span>
                        </div>
                      </td>
                      <td>
                        <span className={`ugc-platform-cell ${platformClass}`}>
                          {account.platform === 'youtube' ? <YouTubeLogo size={14} /> : account.platform === 'instagram' ? <InstagramLogo size={14} /> : null}
                          {platformName(account.platform)}
                        </span>
                      </td>
                      <td className="ugc-end ugc-nowrap">
                        {audience.compact ? (
                          <span className="ugc-stack-metric" title={audience.full}>
                            <strong>{audience.compact}</strong>
                            <span className="ugc-unit">{audience.unit}</span>
                            <span className="ugc-sr">{audience.shown}</span>
                          </span>
                        ) : audience.shown}
                      </td>
                      <td className="ugc-end ugc-nowrap">
                        {account.collected == null ? 'Unavailable' : (
                          <>
                            <span className="ugc-num">{formatNumber(account.collected)} collected</span>
                            <span className="ugc-sub">{providerLine(account)}</span>
                          </>
                        )}
                      </td>
                      <td className="ugc-end ugc-nowrap">
                        {account.averageEngagement?.value == null ? 'Unavailable' : (
                          <>
                            <span className="ugc-num">{formatPercent(account.averageEngagement.value)}</span>
                            <span className="ugc-sub">{engagementCaption(account)}</span>
                          </>
                        )}
                      </td>
                      <td className="ugc-nowrap"><span title={account.lastObservedAt ? formatTimestamp(account.lastObservedAt, filters.timezone) : undefined}>{formatCompactTimestamp(account.lastObservedAt, filters.timezone)}</span></td>
                      <td>
                        <Link className="ugc-action" to={`/ugc/admin/creators/${creator.creatorId}${search ? `?${search}` : ''}`}>
                          View analytics <LuArrowUpRight size={14} aria-hidden="true" />
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : <EmptyState message="No tracked creators match this search." />}
      </section>

      <div className="ugc-split">
        <section className="ugc-panel">
          <div className="ugc-section-head">
            <div>
              <h2>Recent content</h2>
              <p>Latest content collected from tracked accounts.</p>
            </div>
            <Link className="ugc-inline-link" to="/ugc/admin/content">View content library <LuArrowUpRight size={14} aria-hidden="true" /></Link>
          </div>
          <ContentFeed items={recent} timezone={filters.timezone} empty="No collected content is available." />
        </section>
        <section className="ugc-panel">
          <div className="ugc-section-head">
            <div>
              <h2>Top-performing content</h2>
              <p>Ranked by likes within the collected sample.</p>
            </div>
            <div className="ugc-tabs" role="tablist" aria-label="Ranking platform">
              <button type="button" role="tab" aria-selected={rankPlatform === 'instagram'} onClick={() => setRankPlatform('instagram')}>Instagram</button>
              <button type="button" role="tab" aria-selected={rankPlatform === 'youtube'} onClick={() => setRankPlatform('youtube')}>YouTube</button>
            </div>
          </div>
          <RankedFeed items={ranked} timezone={filters.timezone} empty={rankPlatform === 'youtube' ? 'No collected YouTube content is available.' : 'No collected Instagram content is available.'} />
        </section>
      </div>

      <section className="ugc-coverage">
        {overview.coverage?.complete === false ? <p>Showing collected content, not complete account history.</p> : null}
        <details>
          <summary><LuInfo size={16} aria-hidden="true" /> About these analytics</summary>
          <p>{overview.audience?.note} {overview.coverage?.note}</p>
          <ul>
            <li>Collected content is not complete account history.</li>
            <li>Provider-reported content totals can represent lifetime counts.</li>
            <li>Instagram followers and YouTube subscribers remain separate.</li>
            <li>Instagram engagement is a follower-based mean. YouTube engagement is a view-based mean.</li>
            <li>Historical trends require sufficient observations.</li>
            <li>A missing metric is not a zero.</li>
          </ul>
        </details>
      </section>
    </div>
  );
}

function Metric({ icon, label, value, detail, hint }) {
  return (
    <article title={hint}>
      <div className="ugc-metric-label">
        <span className="ugc-metric-icon" aria-hidden="true">{icon({ size: 16 })}</span>
        <span>{label}</span>
      </div>
      <strong>{value}</strong>
      {detail ? <em>{detail}</em> : null}
    </article>
  );
}

function PlatformModule({ kind, icon, title, noun, count, collected, href, action, record, audienceUnit }) {
  const account = record?.account;
  const audience = account ? audienceLabel(account) : null;
  const engagement = account?.averageEngagement?.value == null ? null : formatPercent(account.averageEngagement.value);
  const tracked = `${formatNumber(count)} tracked ${noun}${count === 1 ? '' : 's'}`;
  const collectedText = collected == null ? 'Collected content unavailable' : `${formatNumber(collected)} collected item${collected === 1 ? '' : 's'}`;
  const handle = account?.handle ? metricText(account.handle) : record?.creator?.displayName;
  return (
    <article className={`ugc-platform is-${kind}`}>
      <header>
        <span className="ugc-platform-icon" aria-hidden="true">{icon({ size: 16 })}</span>
        <h3>{title}</h3>
        <Link className="ugc-inline-link" to={href} aria-label={action}>Analytics <LuArrowUpRight size={14} aria-hidden="true" /></Link>
      </header>
      {account ? (
        <>
          <div className="ugc-primary">
            <div title={audience.full}>
              <strong>{audience.compact || audience.shown}</strong>
              <span>{audienceUnit}</span>
            </div>
            <div>
              <strong>{engagement || 'Unavailable'}</strong>
              <span>{engagementCaption(account)}</span>
            </div>
          </div>
          <div className="ugc-platform-foot">
            <span>{tracked} · {collectedText}</span>
            <span>{handle ? `${handle} · ` : ''}{providerLine(account)}</span>
          </div>
        </>
      ) : (
        <>
          <div className="ugc-primary">
            <div>
              <strong>{formatNumber(count)}</strong>
              <span>Tracked {noun}s</span>
            </div>
            <div>
              <strong>{collected == null ? 'Unavailable' : formatNumber(collected)}</strong>
              <span>Collected content</span>
            </div>
          </div>
          <div className="ugc-platform-foot">
            <span>Audience and engagement are reported per account below.</span>
          </div>
        </>
      )}
    </article>
  );
}

function ContentFeed({ items, timezone, empty }) {
  if (!items.length) return <p className="ugc-empty">{empty}</p>;
  return (
    <ul className="ugc-feed">
      {items.map((item) => <ContentRow key={item.contentId} item={item} timezone={timezone} />)}
    </ul>
  );
}

function RankedFeed({ items, timezone, empty }) {
  if (!items.length) return <p className="ugc-empty">{empty}</p>;
  return (
    <ol className="ugc-feed">
      {items.map((item, index) => <ContentRow key={item.contentId} item={item} timezone={timezone} rank={index + 1} first={index === 0} />)}
    </ol>
  );
}

function ContentRow({ item, timezone, rank, first }) {
  const tone = item.platform === 'youtube' ? 'yt' : item.platform === 'instagram' ? 'ig' : '';
  const name = platformName(item.platform);
  const icon = item.platform === 'youtube' ? YouTubeLogo : InstagramLogo;
  const likes = presentNumber(item.likes);
  const engagement = engagementBits(item);
  const published = formatShortDate(item.publishedAt, timezone);
  const observed = item.observedAt ? formatTimestamp(item.observedAt, timezone) : '';
  const presentation = contentPresentation(item);
  const label = presentation.fallback && published ? `${presentation.label} · ${published}` : presentation.label;
  const meta = [item.creator?.displayName || 'Creator unavailable', name, presentation.fallback ? '' : published, engagement?.value].filter(Boolean).join(' · ');
  const details = [presentation.full, observed ? `Observed ${observed}` : '', engagement ? `${engagement.value} ${engagement.label}` : ''].filter(Boolean).join(' · ');
  return (
    <li>
      <Link className={`ugc-media-row${rank ? ' is-rank' : ''}${first ? ' is-first' : ''}`} to={`/ugc/admin/content/${item.contentId}`} title={details || undefined}>
        {rank ? <i className="ugc-rank-no">{rank}</i> : null}
        <span className={`ugc-thumb is-${tone}`} aria-hidden="true">{icon({ size: 16 })}</span>
        <span className="ugc-feed-copy">
          <span className={`ugc-caption${presentation.fallback ? ' is-fallback' : ''}`}>{label}</span>
          <span className="ugc-meta">{meta}</span>
        </span>
        <span className="ugc-media-stat">
          {likes == null ? <em>Unavailable</em> : (
            <>
              <strong>{formatNumber(likes)}</strong>
              <span>likes</span>
            </>
          )}
        </span>
      </Link>
      <p className="ugc-orig-rank">
        <OriginalLinkActions variant="text" permalink={item.permalink} platform={item.platform} format={item.format} />
      </p>
    </li>
  );
}
