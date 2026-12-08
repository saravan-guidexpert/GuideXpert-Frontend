import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  LuArrowRight,
  LuArrowUpRight,
  LuCalendar,
  LuChevronLeft,
  LuChevronRight,
  LuClapperboard,
  LuEllipsis,
  LuEye,
  LuFilm,
  LuHeart,
  LuImage,
  LuInstagram,
  LuLayers,
  LuLayoutGrid,
  LuList,
  LuMessageCircle,
  LuSearch,
  LuSlidersHorizontal,
  LuTable,
  LuTag,
  LuUsers,
  LuX,
  LuYoutube,
} from 'react-icons/lu';
import { formatCompactNumber, formatNumber, formatPercent, formatTimestamp, textValue } from '../analytics/format';
import OriginalLinkActions from '../OriginalLink.jsx';
import { resolveThumbnail } from '../originalLink.js';
import ContentPublishingCalendar, { ContentActivity, PublicationRangeCalendars } from './ContentPublishingCalendar';
import { publicationPreset } from './contentStudioDates';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

const COLUMN_KEY = 'ugc-content-library-columns';
const COLUMN_FIELDS = [
  ['format', 'Format'],
  ['duration', 'Duration'],
  ['plays', 'Plays'],
  ['ownership', 'Ownership'],
  ['observed', 'Observation time'],
  ['providerId', 'Provider content ID'],
];

const CLASSIFICATION_LABELS = {
  classified: 'Classified',
  review_required: 'Review required',
  insufficient_evidence: 'Insufficient evidence',
  not_classified: 'Unclassified',
};

const ACTIVITY_DEFS = [
  ['published', 'New publication'],
  ['collected', 'Newly collected'],
  ['updated', 'Metrics updated'],
  ['classified', 'Newly classified'],
  ['awaiting', 'Awaiting classification'],
];

function readColumns() {
  const base = Object.fromEntries(COLUMN_FIELDS.map(([key]) => [key, false]));
  try {
    const stored = JSON.parse(localStorage.getItem(COLUMN_KEY) || '{}');
    COLUMN_FIELDS.forEach(([key]) => {
      if (typeof stored[key] === 'boolean') base[key] = stored[key];
    });
  } catch {
    return base;
  }
  return base;
}

function handleText(handle) {
  if (!handle) return '';
  if (typeof handle === 'string') return handle;
  return textValue(handle);
}

function formatLabel(value) {
  if (!value) return '';
  if (value === 'carousel') return 'Carousel';
  if (value === 'reel') return 'Reel';
  if (value === 'video') return 'Video';
  if (value === 'image') return 'Image';
  return 'Content';
}

function artKind(format) {
  if (format === 'reel' || format === 'video' || format === 'carousel' || format === 'image') return format;
  return 'unknown';
}

function shortDate(value, timezone) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: timezone }).format(date);
}

function stampParts(value, timezone) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return {
    day: new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: timezone }).format(date),
    time: new Intl.DateTimeFormat('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: timezone }).format(date),
    full: formatTimestamp(value, timezone),
  };
}

function readableTitle(value) {
  const text = String(value || '').replace(/#[^\s#]+/g, ' ').replace(/\s+/g, ' ').trim();
  const words = text.replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  if (words.length < 2) return '';
  return text;
}

function contentLabel(item, timezone) {
  const aiTitle = item.classification?.availability === 'present' ? item.classification.contentTitle : null;
  if (typeof aiTitle === 'string' && aiTitle.trim()) {
    return { label: aiTitle.trim(), source: aiTitle, ai: true };
  }
  const stored = textValue(item.title) || textValue(item.caption);
  const full = readableTitle(stored);
  const words = full.split(/\s+/).filter(Boolean);
  const storedLength = String(stored || '').trim().length;
  const mostlyHashtags = storedLength > 0 && full.length / storedLength < 0.45;
  const thinFragment = words.length < 3 && full.length < 28;
  if (full && !(mostlyHashtags && thinFragment)) return { label: full, source: stored };
  const format = formatLabel(item.format);
  const date = shortDate(item.publishedAt, timezone);
  if (format && date) return { label: `${format} · ${date}`, source: stored };
  if (format) return { label: format, source: stored };
  return { label: 'Untitled content', source: stored };
}

function labelFromKey(value) {
  if (!value) return '';
  if (CLASSIFICATION_LABELS[value]) return CLASSIFICATION_LABELS[value];
  if (value === 'education_learning') return 'Education & learning';
  if (value === 'entertainment_comedy') return 'Entertainment & comedy';
  if (value === 'music_dance') return 'Music & dance';
  if (value === 'technology_ai') return 'Technology & AI';
  if (value === 'business_startups') return 'Business & startups';
  return value[0].toUpperCase() + value.slice(1).replaceAll('_', ' ');
}

function classificationDisplay(item) {
  const cls = item.classification;
  if (item.platform === 'youtube') {
    return {
      statusLabel: `YouTube category: ${item.officialCategory?.label || 'Category unavailable'}`,
      tone: 'muted',
      genreLabel: null,
    };
  }
  if (!cls || cls.availability === 'withheld') return { statusLabel: null, tone: 'muted', genreLabel: null };
  if (cls.availability === 'unavailable') return { statusLabel: 'Unclassified', tone: 'muted', genreLabel: null };
  const rawStatus = cls.status || (cls.primaryGenre ? 'classified' : 'not_classified');
  const statusLabel = CLASSIFICATION_LABELS[rawStatus] || labelFromKey(rawStatus);
  const tone = rawStatus === 'classified' ? 'ok' : rawStatus === 'review_required' ? 'warn' : 'muted';
  const genreLabel = cls.primaryGenre ? labelFromKey(cls.primaryGenre) : null;
  return { statusLabel, tone, genreLabel };
}

function activitySummaryForItem(item, preferredKey) {
  if (!item.activity) return null;
  const matches = ACTIVITY_DEFS.filter(([key]) => Boolean(item.activity[key]));
  if (!matches.length) return null;
  const prioritized = (preferredKey && matches.find(([key]) => key === preferredKey)) || matches[0];
  const extras = matches.filter(([key]) => key !== prioritized[0]).map(([, label]) => label);
  return { label: prioritized[1], extraCount: extras.length, extraTitle: extras.length ? `Also: ${extras.join(', ')}` : prioritized[1] };
}

function activityLabel(item) {
  return activitySummaryForItem(item)?.label || '';
}

function metricState(metric) {
  if (!metric) return { kind: 'missing', text: '—' };
  if (metric.availability === 'present' || metric.availability === 'zero') {
    if (typeof metric.value === 'number') return { kind: metric.availability, text: formatNumber(metric.value) };
    return { kind: 'missing', text: '—' };
  }
  if (metric.availability === 'unsupported') return { kind: 'unsupported', text: '—' };
  if (metric.availability === 'hidden') return { kind: 'hidden', text: '—' };
  return { kind: 'missing', text: '—' };
}

function metricReason(kind) {
  if (kind === 'unsupported') return 'Unsupported';
  if (kind === 'hidden') return 'Hidden';
  if (kind === 'zero') return 'Observed zero';
  if (kind === 'present') return '';
  return 'Unavailable';
}

function engagementView(item) {
  const follower = item.engagement?.followerBased?.meanOfIndividualRates;
  const view = item.engagement?.viewBased?.meanOfIndividualRates;
  const subscriber = item.engagement?.subscriberBased?.meanOfIndividualRates;
  const pick = (rate, basis) => (rate?.status === 'present' && typeof rate.value === 'number' ? { value: formatPercent(rate.value), basis } : null);
  if (item.platform === 'youtube') return pick(view, 'View-based') || pick(subscriber, 'Subscriber-based');
  return pick(follower, 'Follower-based') || pick(view, 'View-based');
}

function relationshipLabel(value) {
  if (value === 'owned') return 'Owned';
  if (value === 'collaborator') return 'Collaborator-associated';
  if (value === 'appeared') return 'Appeared';
  return value || 'Unavailable';
}

function mediaSrc(item) {
  return resolveThumbnail(item?.thumbnail) || resolveThumbnail(item?.thumbnailUrl) || resolveThumbnail(item?.media?.thumbnailUrl) || '';
}

function filtersModified(filters, draft) {
  return Boolean(
    draft || filters.q || filters.platform || filters.creator || filters.account || filters.format
    || filters.publishedFrom || filters.publishedTo || filters.observedAt || filters.libraryDay
    || filters.minLikes || filters.maxLikes || filters.minViews || filters.minComments
    || filters.detailedGenre || filters.contentIntent || filters.evidenceMode || filters.undated
    || (filters.ownership && filters.ownership !== 'associated')
    || (filters.sort && filters.sort !== 'publishedAt')
    || (filters.timezone && filters.timezone !== 'Asia/Kolkata')
    || filters.primaryGenre || filters.secondaryGenre || filters.topic || filters.language
    || filters.classificationStatus || filters.reviewStatus || filters.activity,
  );
}

function advancedCount(filters) {
  let count = 0;
  if (filters.account) count += 1;
  if (filters.ownership && filters.ownership !== 'associated') count += 1;
  if (filters.format) count += 1;
  if (filters.observedAt) count += 1;
  if (filters.timezone && filters.timezone !== 'Asia/Kolkata') count += 1;
  if (filters.officialCategory) count += 1;
  if (filters.primaryGenre) count += 1;
  if (filters.secondaryGenre) count += 1;
  if (filters.topic) count += 1;
  if (filters.language) count += 1;
  if (filters.classificationStatus) count += 1;
  if (filters.reviewStatus) count += 1;
  if (filters.detailedGenre) count += 1;
  if (filters.contentIntent) count += 1;
  if (filters.evidenceMode) count += 1;
  if (filters.minLikes) count += 1;
  if (filters.maxLikes) count += 1;
  if (filters.minViews) count += 1;
  if (filters.minComments) count += 1;
  if (filters.undated) count += 1;
  return count;
}

function directoryReady(creators) {
  return Array.isArray(creators);
}

function plain(value) {
  if (typeof value === 'string') return value.trim();
  return textValue(value);
}

function creatorOptionLabel(creator, creators) {
  const name = plain(creator.displayName) || 'Creator';
  const organization = plain(creator.organizationName);
  const shared = creators.filter((item) => (plain(item.displayName) || 'Creator') === name).length > 1;
  const handle = shared ? handleText(creator.accounts?.[0]?.handle) : '';
  return [name, organization, handle ? `@${String(handle).replace(/^@/, '')}` : ''].filter(Boolean).join(' · ');
}

function accountOptionLabel(account) {
  const platform = account.platform === 'instagram' ? 'Instagram' : account.platform === 'youtube' ? 'YouTube' : (account.platform || 'Account');
  const handle = handleText(account.handle);
  return handle ? `${platform} · @${String(handle).replace(/^@/, '')}` : platform;
}

function platformName(platform) {
  if (platform === 'youtube') return 'YouTube';
  if (platform === 'instagram') return 'Instagram';
  return platform || 'Platform';
}

function identityDisplay(item) {
  const handle = handleText(item.account?.handle);
  const name = item.creator?.displayName || '';
  if (handle) {
    const cleanHandle = String(handle).replace(/^@/, '');
    const primary = name && name.toLowerCase() !== cleanHandle.toLowerCase() ? name : cleanHandle;
    const secondary = primary === cleanHandle ? '' : `@${cleanHandle}`;
    return { primary, secondary, avatarText: primary.slice(0, 2).toUpperCase() };
  }
  const fallback = name || 'Creator unavailable';
  return { primary: fallback, secondary: '', avatarText: fallback.slice(0, 2).toUpperCase() };
}

function identityLine(item, timezone) {
  const handle = handleText(item.account?.handle);
  const who = handle ? `@${String(handle).replace(/^@/, '')}` : (item.creator?.displayName || 'Account unavailable');
  const date = shortDate(item.publishedAt, timezone);
  return { who, date };
}

function dateLabel(filters) {
  if (!filters.publishedFrom && !filters.publishedTo) return 'Date range';
  return `${filters.publishedFrom || 'Start'} – ${filters.publishedTo || 'Now'}`;
}

function FormatGlyph({ format, size = 13 }) {
  const kind = artKind(format);
  if (kind === 'reel') return <LuClapperboard size={size} aria-hidden="true" />;
  if (kind === 'video') return <LuFilm size={size} aria-hidden="true" />;
  if (kind === 'carousel') return <LuLayers size={size} aria-hidden="true" />;
  return <LuImage size={size} aria-hidden="true" />;
}

function paginationSequence(current, pageCount) {
  if (pageCount <= 7) return Array.from({ length: pageCount }, (_, i) => i + 1);
  const pages = [1];
  const left = Math.max(2, current - 1);
  const right = Math.min(pageCount - 1, current + 1);
  if (left > 2) pages.push('ellipsis-left');
  for (let p = left; p <= right; p += 1) pages.push(p);
  if (right < pageCount - 1) pages.push('ellipsis-right');
  pages.push(pageCount);
  return pages;
}

export default function ContentLibraryStudio({
  loading,
  error,
  result,
  filters,
  draft,
  creators,
  onDraft,
  onChange,
  onReset,
  calendar,
  refreshed,
  onRefresh,
  directorySearch,
  onDirectorySearch,
}) {
  const { view } = calendar;
  const [columns, setColumns] = useState(readColumns);
  const [drawerId, setDrawerId] = useState(null);
  const [advanced, setAdvanced] = useState(false);
  const page = result?.content;
  const items = page?.items || [];
  const drawnIndex = items.findIndex((item) => item.contentId === drawerId);
  const drawn = items[drawnIndex];
  const directory = Array.isArray(creators) ? creators : null;

  function chooseView(next) {
    onChange({ libraryView: next });
  }

  function toggleColumn(key) {
    setColumns((current) => {
      const next = { ...current, [key]: !current[key] };
      try { localStorage.setItem(COLUMN_KEY, JSON.stringify(next)); } catch { /* presentation only */ }
      return next;
    });
  }

  function resetColumns() {
    const next = Object.fromEntries(COLUMN_FIELDS.map(([key]) => [key, false]));
    setColumns(next);
    try { localStorage.removeItem(COLUMN_KEY); } catch { /* presentation only */ }
  }

  function openItem(id) {
    setAdvanced(false);
    setDrawerId(id);
  }

  function selectPlatform(platform) {
    const accounts = (directory || []).flatMap((creator) => (creator.accounts || []).map((account) => ({ ...account, creatorId: creator.id })));
    const patch = { platform };
    if (platform === 'youtube') {
      Object.assign(patch, {
        activity: '',
        libraryDay: '',
        minLikes: '',
        maxLikes: '',
        minViews: '',
        minComments: '',
        ...(filters.sort.startsWith('growth') ? { librarySort: 'publishedAt' } : {}),
      });
    }
    const current = accounts.find((account) => account.id === filters.account);
    if (current && platform && current.platform !== platform) patch.account = '';
    onChange(patch);
  }

  const dayRow = (result?.studio?.days || []).find((row) => row.date === calendar.selectedDate);
  const dayTotal = dayRow?.count != null ? dayRow.count : (page?.total ?? items.length);

  return (
    <div className="ugc-lib ugc-studio-v2" data-view={view}>
      <Masthead view={view} onView={chooseView} />
      <Summary summary={result?.studio?.summary} loading={loading} platform={filters.platform} />
      <Command
        filters={filters}
        draft={draft}
        creators={directory}
        advanced={advanced}
        onDraft={onDraft}
        onChange={onChange}
        onReset={onReset}
        onAdvanced={setAdvanced}
        today={calendar.today}
        onPlatform={selectPlatform}
        directorySearch={directorySearch}
        onDirectorySearch={onDirectorySearch}
        officialCategories={result?.studio?.officialCategories}
      />
      {result?.truncated ? (
        <p className="ugc-lib-note">
          This library is limited to the stored sample of {formatNumber(result.sampleLimit)} associations.
        </p>
      ) : null}
      <ContentActivity
        filters={filters}
        onChange={onChange}
        totals={result?.studio?.activity}
        loading={loading}
        onRefresh={onRefresh}
        refreshed={refreshed}
      />

      {loading && view !== 'calendar' ? <LoadingState view={view} /> : null}

      {!error && view === 'calendar' ? (
        <ContentPublishingCalendar
          calendar={calendar}
          days={result?.studio?.days}
          filters={filters}
          onChange={onChange}
          loading={loading}
          agendaHeader={dayTotal > 0 && calendar.scale !== 'day' ? (
            <button
              type="button"
              className="cs-view-all-btn"
              onClick={() => onChange({ libraryView: 'gallery', libraryDay: calendar.selectedDate })}
            >
              <span>View all</span>
              <LuArrowRight size={13} aria-hidden="true" />
            </button>
          ) : null}
        >
          <AgendaContent
            loading={loading}
            items={items}
            page={page}
            dayTotal={dayTotal}
            calendar={calendar}
            filters={filters}
            draft={draft}
            onOpen={openItem}
            onChange={onChange}
            onReset={onReset}
          />
        </ContentPublishingCalendar>
      ) : null}

      {!loading && !error && view === 'gallery' ? (
        items.length ? (
          <section className="cs-gallery-stage" aria-label="Content gallery">
            <div className="cs-gallery">
              {items.map((item) => (
                <MediaCard
                  key={item.contentId}
                  item={item}
                  timezone={filters.timezone}
                  preferredActivity={filters.activity}
                  onOpen={openItem}
                />
              ))}
            </div>
            <Pager page={page} onChange={onChange} />
          </section>
        ) : (
          <EmptyState
            message="No collected content matches these filters."
            showReset={filtersModified(filters, draft)}
            onReset={onReset}
          />
        )
      ) : null}

      {!loading && error ? <p className="ugc-lib-error" role="alert">{error}</p> : null}

      {!loading && !error && view === 'studio' ? (
        <Explorer
          items={items}
          page={page}
          filters={filters}
          draft={draft}
          timezone={filters.timezone}
          onOpen={openItem}
          onChange={onChange}
          onReset={onReset}
        />
      ) : null}

      {!loading && !error && items.length === 0 && view === 'table' ? (
        <EmptyState
          message="No collected content matches these filters."
          showReset={filtersModified(filters, draft)}
          onReset={onReset}
        />
      ) : null}

      {!loading && !error && items.length > 0 && view === 'table' ? (
        <div className="ugc-lib-stage" key="table">
          <div className="ugc-lib-tablebar">
            <h2 className="ugc-lib-section">Content table</h2>
            <Columns columns={columns} onToggle={toggleColumn} onReset={resetColumns} />
          </div>
          <LibraryTable items={items} columns={columns} filters={filters} timezone={filters.timezone} onChange={onChange} onOpen={openItem} />
        </div>
      ) : null}

      {!loading && !error && view === 'table' && page ? <Pager page={page} onChange={onChange} /> : null}

      <Methodology />

      {drawn ? (
        <Details
          item={drawn}
          timezone={filters.timezone}
          onClose={() => setDrawerId(null)}
          onPrevious={drawnIndex > 0 ? () => setDrawerId(items[drawnIndex - 1].contentId) : null}
          onNext={drawnIndex < items.length - 1 ? () => setDrawerId(items[drawnIndex + 1].contentId) : null}
        />
      ) : null}
    </div>
  );
}

function AgendaContent({ loading, items, page, dayTotal, calendar, filters, draft, onOpen, onChange, onReset }) {
  if (loading) {
    return (
      <div className="cs-agenda-skeleton" role="status" aria-label="Loading selected date agenda">
        <div className="cs-skel-summary" />
        <div className="cs-skel-row" />
        <div className="cs-skel-row" />
        <div className="cs-skel-row" />
      </div>
    );
  }

  const totalCount = page?.total ?? dayTotal ?? items.length;
  const completeDateSet = items.length > 0 && items.length >= totalCount;
  const instagramAllowed = filters.platform !== 'youtube';

  let creatorCount = null;
  let totalViews = null;
  let totalLikes = null;

  if (completeDateSet) {
    creatorCount = new Set(items.map((item) => item.creator?.id || item.account?.id || item.creator?.displayName).filter(Boolean)).size;
    if (instagramAllowed) {
      const viewValues = items.map((item) => item.views?.value).filter((v) => typeof v === 'number');
      const likeValues = items.map((item) => item.likes?.value).filter((v) => typeof v === 'number');
      if (viewValues.length) totalViews = viewValues.reduce((sum, v) => sum + v, 0);
      if (likeValues.length) totalLikes = likeValues.reduce((sum, v) => sum + v, 0);
    }
  }

  const headingByMode = {
    published: `Posts on this date (${formatNumber(totalCount)})`,
    collected: `Collected on this date (${formatNumber(totalCount)})`,
    updated: `Updated on this date (${formatNumber(totalCount)})`,
    classified: `Classified on this date (${formatNumber(totalCount)})`,
  };

  const emptyByMode = {
    published: 'No observed publications',
    collected: 'No observed collections',
    updated: 'No observed metric updates',
    classified: 'No stored classifications',
  };

  if (!items.length) {
    const canReset = filtersModified(filters, draft);
    return (
      <div className="cs-empty-date">
        <span className="cs-empty-icon"><LuCalendar size={20} aria-hidden="true" /></span>
        <strong>{emptyByMode[calendar.mode] || 'No observed publications'}</strong>
        <p>No collected posts match your filters for this date.</p>
        <div className="cs-empty-actions">
          {canReset ? <button type="button" onClick={onReset}>Clear filters</button> : null}
          {calendar.selectedDate !== calendar.today ? (
            <button
              type="button"
              className="is-accent"
              onClick={() => onChange({ anchor: calendar.today, libraryDay: calendar.today })}
            >
              Return to Today
            </button>
          ) : null}
        </div>
      </div>
    );
  }

  return (
    <div className="cs-agenda-body">
      <div className="cs-daily-metrics" aria-label="Selected date summary">
        <div className="cs-daily-tile">
          <span className="cs-daily-val">
            <LuCalendar size={13} aria-hidden="true" />
            <strong>{formatNumber(dayTotal)}</strong>
          </span>
          <span className="cs-daily-label">Posts</span>
        </div>
        {creatorCount != null ? (
          <div className="cs-daily-tile">
            <span className="cs-daily-val">
              <LuUsers size={13} aria-hidden="true" />
              <strong>{formatNumber(creatorCount)}</strong>
            </span>
            <span className="cs-daily-label">Creators</span>
          </div>
        ) : null}
        {totalViews != null ? (
          <div className="cs-daily-tile" title="Observed views on matching posts">
            <span className="cs-daily-val">
              <LuEye size={13} aria-hidden="true" />
              <strong>{formatCompactNumber(totalViews)}</strong>
            </span>
            <span className="cs-daily-label">Views</span>
          </div>
        ) : null}
        {totalLikes != null ? (
          <div className="cs-daily-tile" title="Observed likes on matching posts">
            <span className="cs-daily-val">
              <LuHeart size={13} aria-hidden="true" />
              <strong>{formatCompactNumber(totalLikes)}</strong>
            </span>
            <span className="cs-daily-label">Likes</span>
          </div>
        ) : null}
      </div>

      <div className="cs-agenda-listhead">
        <h3>{headingByMode[calendar.mode] || `Posts on this date (${formatNumber(totalCount)})`}</h3>
      </div>

      <div className="cs-agenda-items">
        {items.map((item) => (
          <AgendaRow key={item.contentId} item={item} timezone={filters.timezone} onOpen={onOpen} />
        ))}
      </div>
      <Pager page={page} onChange={onChange} compact />
    </div>
  );
}

function MediaPreview({ item, size = 'card' }) {
  const src = mediaSrc(item);
  const [brokenSrc, setBrokenSrc] = useState('');
  const [portraitByImage, setPortraitByImage] = useState(null);
  const photo = Boolean(src) && brokenSrc !== src;
  const isPortrait = portraitByImage != null ? portraitByImage : item.format === 'reel';
  const badgeText = formatLabel(item.format);

  return (
    <div className={`cs-thumb-box is-${size}${photo ? (isPortrait ? ' is-portrait' : ' is-landscape') : ' is-fallback'}`}>
      {photo ? (
        <>
          {isPortrait ? <img className="cs-thumb-backdrop" src={src} alt="" aria-hidden="true" /> : null}
          <img
            className="cs-thumb-img"
            src={src}
            alt=""
            loading="lazy"
            onLoad={(event) => {
              const img = event.currentTarget;
              if (img.naturalWidth && img.naturalHeight) {
                setPortraitByImage(img.naturalHeight > img.naturalWidth);
              }
            }}
            onError={() => setBrokenSrc(src)}
          />
        </>
      ) : (
        <FormatArt format={item.format} density={size === 'agenda' ? 'stream' : 'stage'} />
      )}
      {size === 'card' ? (
        <span className="cs-format-corner" title={badgeText || 'Content'}>
          <FormatGlyph format={item.format} size={13} />
        </span>
      ) : null}
    </div>
  );
}

function AgendaRow({ item, timezone, onOpen }) {
  const presentation = contentLabel(item, timezone);
  const creatorName = item.creator?.displayName || handleText(item.account?.handle) || 'Creator';
  const views = metricState(item.views);
  const likes = metricState(item.likes);
  const published = stampParts(item.publishedAt, timezone);

  return (
    <article className="cs-agenda-row">
      <button
        type="button"
        className="cs-agenda-hit"
        aria-label={`Inspect ${presentation.label}`}
        onClick={() => onOpen(item.contentId)}
      />
      <MediaPreview item={item} size="agenda" />
      <div className="cs-agenda-copy">
        <h4 title={presentation.label}>{presentation.label}</h4>
        <p>
          <span>{creatorName}</span>
          <span> · {platformName(item.platform)}</span>
          {published ? <span> · {published.time}</span> : null}
        </p>
      </div>
      <div className="cs-agenda-stats">
        <span title={views.kind === 'present' ? `${views.text} views` : metricReason(views.kind)}>
          <LuEye size={12} aria-hidden="true" />
          <strong>{item.views?.value != null && views.kind === 'present' ? formatCompactNumber(item.views.value) : views.text}</strong>
        </span>
        <span title={likes.kind === 'present' ? `${likes.text} likes` : metricReason(likes.kind)}>
          <LuHeart size={12} aria-hidden="true" />
          <strong>{item.likes?.value != null && likes.kind === 'present' ? formatCompactNumber(item.likes.value) : likes.text}</strong>
        </span>
      </div>
    </article>
  );
}

function MediaCard({ item, timezone, preferredActivity, onOpen }) {
  const presentation = contentLabel(item, timezone);
  const who = identityDisplay(item);
  const when = stampParts(item.publishedAt, timezone);
  const cls = classificationDisplay(item);
  const activity = activitySummaryForItem(item, preferredActivity);
  const statusChip = cls.genreLabel || cls.statusLabel;

  return (
    <article className="cs-media">
      <button
        type="button"
        className="cs-media-hit"
        aria-label={`Inspect ${presentation.label}`}
        onClick={() => onOpen(item.contentId)}
      />
      <MediaPreview item={item} size="card" />

      <div className="cs-media-body">
        <div className="cs-card-creator">
          <span className="cs-card-avatar" aria-hidden="true">{who.avatarText}</span>
          {item.creator?.id ? (
            <Link
              to={`/ugc/admin/creators/${item.creator.id}`}
              className="cs-card-creator-link"
              title={who.secondary ? `${who.primary} (${who.secondary})` : who.primary}
            >
              {who.secondary ? who.secondary.replace(/^@/, '') : who.primary}
            </Link>
          ) : (
            <span className="cs-card-creator-name">{who.primary}</span>
          )}
        </div>

        <h3 className="cs-card-title" title={presentation.label}>
          {presentation.label}
        </h3>

        <div className="cs-card-meta">
          <span>
            {item.platform === 'youtube' ? (
              <LuYoutube size={13} className="is-yt" aria-hidden="true" />
            ) : (
              <LuInstagram size={13} className="is-ig" aria-hidden="true" />
            )}
            <span>{platformName(item.platform)} · {formatLabel(item.format) || 'Post'}</span>
          </span>
          <span>
            <LuCalendar size={12} aria-hidden="true" />
            <span>{when ? `${when.day} · ${when.time}` : 'Publication unavailable'}</span>
          </span>
        </div>

        {activity || statusChip ? (
          <div className="cs-card-badges">
            {activity ? (
              <span className="cs-activity-badge" title={activity.extraTitle}>
                {activity.label}
                {activity.extraCount > 0 ? ` +${activity.extraCount}` : ''}
              </span>
            ) : null}
            {statusChip ? (
              <span
                className={`cs-class-badge is-${cls.tone}${item.platform === 'youtube' ? ' is-youtube' : ''}`}
                title={cls.statusLabel && cls.genreLabel ? `${cls.genreLabel} · ${cls.statusLabel}` : statusChip}
              >
                {statusChip}
              </span>
            ) : null}
          </div>
        ) : null}
      </div>

      <footer className="cs-card-footer">
        <CardStat icon={LuHeart} label="Likes" metric={item.likes} />
        <CardStat icon={LuMessageCircle} label="Comments" metric={item.comments} />
        <CardStat icon={LuEye} label="Views" metric={item.views} />
      </footer>
    </article>
  );
}

function CardStat({ icon, label, metric }) {
  const StatIcon = icon;
  const state = metricState(metric);
  const valid = state.kind === 'present' || state.kind === 'zero';
  const compact = state.kind === 'present' && typeof metric?.value === 'number'
    ? formatCompactNumber(metric.value)
    : null;
  const shown = valid ? (compact || state.text) : '—';
  const title = valid ? (shown !== state.text ? `${state.text} ${label.toLowerCase()}` : `${state.text} ${label.toLowerCase()}`) : metricReason(state.kind);

  return (
    <div className="cs-card-stat" title={title}>
      <span className="cs-card-stat-top">
        <StatIcon size={12} aria-hidden="true" />
        <strong className={valid ? undefined : 'is-muted'} aria-label={title}>{shown}</strong>
      </span>
      <span className="cs-card-stat-label">{label}</span>
    </div>
  );
}

function MetricTrend({ item, timezone }) {
  if (item.platform !== 'instagram') return null;
  const observations = item.observations || [];
  const [previous, latest] = observations;
  const definitions = [
    ['likeCount', 'Likes', '#7652B5'],
    ['commentCount', 'Comments', '#0284C7'],
    ['viewCount', 'Views', '#059669'],
  ];
  const value = (row, field) => ['present', 'zero'].includes(row[field]?.availability) && Number.isFinite(row[field].value) ? row[field].value : null;
  const comparable = previous && latest && Date.parse(previous.observedAt) < Date.parse(latest.observedAt)
    ? definitions.filter(([key]) => value(previous, key) != null && value(latest, key) != null) : [];
  if (!comparable.length) return <p className="cs-inspector-note">Performance history requires two comparable observations.</p>;
  const data = observations.map((row) => Object.fromEntries([['at', row.observedAt], ...comparable.map(([key]) => [key, value(row, key)])]));
  return (
    <section className="cs-metric-trend" aria-label="Performance change">
      <div className="cs-trend-head">
        <h3>Performance change</h3>
        <span className="cs-trend-window">{formatTimestamp(previous.observedAt, timezone)} – {formatTimestamp(latest.observedAt, timezone)}</span>
      </div>
      <dl className="cs-trend-deltas">
        {comparable.map(([key, label, color]) => {
          const first = value(previous, key);
          const change = value(latest, key) - first;
          const tone = change > 0 ? 'is-up' : change < 0 ? 'is-down' : 'is-flat';
          return (
            <div key={key}>
              <dt><i style={{ background: color }} aria-hidden="true" />{label}</dt>
              <dd className={tone}>
                {change > 0 && '+'}{formatNumber(change)}
                {first > 0 ? <span> ({formatPercent(change / first * 100)})</span> : null}
              </dd>
            </div>
          );
        })}
      </dl>
      <div className="cs-trend-chart">
        <ResponsiveContainer width="100%" height={132}>
          <LineChart data={data} margin={{ top: 6, right: 6, left: -12, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--studio-border)" />
            <XAxis dataKey="at" hide />
            <YAxis width={48} tick={{ fontSize: 10.5, fill: 'var(--studio-muted)' }} axisLine={false} tickLine={false} />
            <Tooltip
              labelFormatter={(at) => formatTimestamp(at, timezone)}
              contentStyle={{
                background: 'var(--studio-surface)',
                border: '1px solid var(--studio-border)',
                borderRadius: 8,
                fontSize: 12,
                boxShadow: 'var(--studio-shadow-sm)',
              }}
            />
            {comparable.map(([key, name, color]) => (
              <Line
                key={key}
                type="monotone"
                dataKey={key}
                name={name}
                stroke={color}
                strokeWidth={1.75}
                dot={false}
                activeDot={{ r: 3.5 }}
                isAnimationActive={false}
              />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}

function Masthead({ view, onView }) {
  const views = [
    ['calendar', 'Calendar', LuCalendar],
    ['gallery', 'Gallery', LuLayoutGrid],
    ['studio', 'Explorer', LuList],
    ['table', 'Table', LuTable],
  ];

  return (
    <header className="ugc-x-mast">
      <div className="ugc-x-mast-top">
        <div>
          <p className="ugc-x-kicker">Content intelligence</p>
          <h1>Content studio<span>.</span></h1>
          <p className="ugc-x-deck">Discover publications and stored performance across your tracked creators.</p>
        </div>
        <div className="ugc-x-switch" role="group" aria-label="Content view">
          {views.map(([key, title, ViewIcon]) => {
            const TabIcon = ViewIcon;
            return (
              <button
                key={key}
                type="button"
                aria-pressed={view === key}
                className={view === key ? 'is-selected' : ''}
                onClick={() => onView(key)}
              >
                <TabIcon size={14} aria-hidden="true" />
                <span>{title}</span>
              </button>
            );
          })}
        </div>
      </div>
    </header>
  );
}

function Summary({ summary, loading, platform }) {
  const value = (key) => (summary ? formatNumber(summary[key] || 0) : 'Unavailable');
  const stats = [
    ['Matching content', value('matching'), 'Across matching records', LuLayers, 'accent'],
    ['Instagram', value('instagram'), 'Distinct stored posts', LuInstagram, 'instagram'],
    ['YouTube', value('youtube'), 'Distinct retained videos', LuYoutube, 'youtube'],
    // These three count Instagram only, so the YouTube view leaves them out.
    ...(platform === 'youtube' ? [] : [
      ['Published in period', value('published'), 'Dated Instagram posts', LuCalendar, 'accent'],
      ['Publishing creators', value('publishingCreators'), 'Distinct Instagram publishers', LuUsers, 'accent'],
      ['Classified content', value('classified'), 'Stored classifications', LuTag, 'accent'],
    ]),
  ];

  return (
    <section className={`cs-kpis${platform === 'youtube' ? ' is-youtube' : ''}`} aria-label="Content summary" aria-busy={loading ? 'true' : 'false'}>
      {stats.map(([label, metricValue, scope, StatIcon, tone]) => {
        const CardIcon = StatIcon;
        return (
          <article className="cs-kpi" key={label}>
            <div className="cs-kpi-top">
              <span className={`cs-kpi-icon is-${tone}`} aria-hidden="true">
                <CardIcon size={16} />
              </span>
              <strong>{metricValue}</strong>
            </div>
            <span className="cs-kpi-label">{label}</span>
            <span className="cs-kpi-sub">{scope}</span>
          </article>
        );
      })}
    </section>
  );
}

function Command({
  filters,
  draft,
  creators,
  advanced,
  onDraft,
  onChange,
  onReset,
  onAdvanced,
  onPlatform,
  today,
  directorySearch,
  onDirectorySearch,
  officialCategories,
}) {
  const popRef = useRef(null);
  const dateRef = useRef(null);
  const [dates, setDates] = useState(false);
  const [preview, setPreview] = useState(['', '']);
  const accounts = (creators || []).flatMap((creator) => (creator.accounts || []).map((account) => ({ ...account, creatorId: creator.id, creatorName: creator.displayName })));
  const accountChoices = accounts.filter((account) => {
    if (filters.creator && account.creatorId !== filters.creator) return false;
    if (filters.platform && account.platform !== filters.platform) return false;
    return true;
  });
  const inverted = filters.publishedFrom && filters.publishedTo && filters.publishedFrom > filters.publishedTo;
  const extra = advancedCount(filters);
  const chips = [];
  for (const [key, label] of [
    ['minLikes', 'Min likes'], ['maxLikes', 'Max likes'], ['minViews', 'Min views'], ['minComments', 'Min comments'],
    ['detailedGenre', 'Detailed genre'], ['contentIntent', 'Intent'], ['evidenceMode', 'Evidence'],
    ['undated', 'Undated'], ['libraryDay', 'Calendar date'],
  ]) {
    if (filters[key]) chips.push({ id: key, label: key === 'undated' ? label : `${label} ${filters[key]}`, clear: { [key]: '' } });
  }
  if (filters.platform) chips.push({ id: 'platform', label: filters.platform === 'youtube' ? 'YouTube' : 'Instagram', clear: { platform: '' } });
  if (filters.creator) chips.push({ id: 'creator', label: creators?.find((creator) => creator.id === filters.creator)?.displayName || 'Selected creator', clear: { creator: '', account: '' } });
  if (filters.account) chips.push({ id: 'account', label: handleText(accountChoices.find((account) => account.id === filters.account)?.handle) || 'Selected account', clear: { account: '' } });
  if (filters.ownership && filters.ownership !== 'associated') chips.push({ id: 'ownership', label: relationshipLabel(filters.ownership), clear: { ownership: 'associated' } });
  if (filters.format) chips.push({ id: 'format', label: formatLabel(filters.format), clear: { format: '' } });
  if (filters.publishedFrom || filters.publishedTo) chips.push({ id: 'published', label: `${filters.publishedFrom || 'Start'} – ${filters.publishedTo || 'Now'}`, clear: { publishedFrom: '', publishedTo: '' } });
  if (filters.observedAt) chips.push({ id: 'cutoff', label: `Cutoff ${filters.observedAt}`, clear: { observedAt: '' } });
  if (filters.timezone && filters.timezone !== 'Asia/Kolkata') chips.push({ id: 'timezone', label: filters.timezone, clear: { timezone: 'Asia/Kolkata' } });
  if (filters.officialCategory) chips.push({ id: 'officialCategory', label: `YouTube category ${filters.officialCategory}`, clear: { officialCategory: '' } });
  if (filters.primaryGenre) chips.push({ id: 'primaryGenre', label: `Genre ${labelFromKey(filters.primaryGenre)}`, clear: { primaryGenre: '' } });
  if (filters.secondaryGenre) chips.push({ id: 'secondaryGenre', label: `Secondary ${labelFromKey(filters.secondaryGenre)}`, clear: { secondaryGenre: '' } });
  if (filters.topic) chips.push({ id: 'topic', label: `Topic ${filters.topic}`, clear: { topic: '' } });
  if (filters.language) chips.push({ id: 'language', label: `Language ${filters.language}`, clear: { language: '' } });
  if (filters.classificationStatus) chips.push({ id: 'classificationStatus', label: labelFromKey(filters.classificationStatus), clear: { classificationStatus: '' } });
  if (filters.reviewStatus) chips.push({ id: 'reviewStatus', label: `Review ${labelFromKey(filters.reviewStatus)}`, clear: { reviewStatus: '' } });
  if (draft || filters.q) chips.push({ id: 'q', label: `Search "${draft || filters.q}"`, clearSearch: true });

  useEffect(() => {
    if (!advanced && !dates) return undefined;
    const root = advanced ? popRef.current : dateRef.current;
    const panel = root?.querySelector('.ugc-lib-pop-panel, .ugc-x-dates');
    panel?.querySelector('select, input, button')?.focus();
    function onPointer(event) {
      if (!root?.contains(event.target)) {
        if (advanced) onAdvanced(false);
        if (dates) setDates(false);
      }
    }
    function onKey(event) {
      if (event.key !== 'Escape') return;
      if (advanced) onAdvanced(false);
      if (dates) setDates(false);
      root?.querySelector('button')?.focus();
    }
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [advanced, dates, onAdvanced]);

  function changeCreator(id) {
    const patch = { creator: id };
    const current = accounts.find((account) => account.id === filters.account);
    if (current && id && current.creatorId !== id) patch.account = '';
    onChange(patch);
  }

  return (
    <div className="ugc-x-command">
      <div className="ugc-x-toolbar">
        <label className="ugc-x-search">
          <LuSearch size={15} aria-hidden="true" />
          <span className="ugc-sr">Search title or caption</span>
          <input
            aria-label="Search title or caption"
            value={draft}
            placeholder="Search posts, creators or keywords..."
            onChange={(event) => onDraft(event.target.value)}
          />
          {draft ? (
            <button
              type="button"
              className="cs-search-clear"
              aria-label="Clear search"
              onClick={() => { onDraft(''); onChange({ q: '' }); }}
            >
              <LuX size={13} aria-hidden="true" />
            </button>
          ) : null}
        </label>

        <label className="ugc-x-control">
          <span className="ugc-sr">Platform</span>
          <select aria-label="Platform" value={filters.platform} onChange={(event) => onPlatform(event.target.value)}>
            <option value="">All platforms</option>
            <option value="instagram">Instagram</option>
            <option value="youtube">YouTube</option>
          </select>
        </label>

        {directoryReady(creators) ? (
          <label className="ugc-x-control">
            <span className="ugc-sr">Creator</span>
            <select aria-label="Creator" value={filters.creator} onChange={(event) => changeCreator(event.target.value)}>
              <option value="">All creators</option>
              {creators.map((creator) => (
                <option key={creator.id} value={creator.id}>{creatorOptionLabel(creator, creators)}</option>
              ))}
              {filters.creator && !creators.some((creator) => creator.id === filters.creator) ? <option value={filters.creator}>Selected creator</option> : null}
            </select>
          </label>
        ) : null}

        <div className="ugc-x-pop" ref={dateRef}>
          <button
            type="button"
            className={`ugc-x-btn${filters.publishedFrom || filters.publishedTo ? ' is-set' : ''}`}
            aria-expanded={dates}
            onClick={() => {
              onAdvanced(false);
              setPreview([filters.publishedFrom.slice(0, 10), filters.publishedTo.slice(0, 10)]);
              setDates((open) => !open);
            }}
          >
            <LuCalendar size={14} aria-hidden="true" />
            <span>{dateLabel(filters)}</span>
          </button>
          {dates ? (
            <div className="ugc-x-dates" role="dialog" aria-label="Publication dates">
              <label>
                Date presets
                <select aria-label="Publication range preset" defaultValue="" onChange={(event) => setPreview(publicationPreset(event.target.value, today))}>
                  {Object.entries({ '': 'Custom range', today: 'Today', yesterday: 'Yesterday', 7: 'Last 7 days', 30: 'Last 30 days', 90: 'Last 90 days', week: 'This week', month: 'This month', lastMonth: 'Last month', all: 'All time' })
                    .map(([key, label]) => <option key={key} value={key}>{label}</option>)}
                </select>
              </label>
              <div className="cs-date-inputs">
                <label>Published from<input aria-label="Published from" type="date" value={preview[0]} onChange={(event) => setPreview([event.target.value, preview[1]])} /></label>
                <label>Published through<input aria-label="Published to" type="date" value={preview[1]} onChange={(event) => setPreview([preview[0], event.target.value])} /></label>
              </div>
              <PublicationRangeCalendars value={preview} onChange={setPreview} today={today} />
              <div className="cs-dates-foot">
                <button type="button" className="cs-ghost-btn" onClick={() => { setPreview(['', '']); onChange({ publishedFrom: '', publishedTo: '' }); setDates(false); }}>
                  Clear
                </button>
                <button
                  type="button"
                  className="cs-primary-btn"
                  disabled={Boolean(preview[0] && preview[1] && preview[0] > preview[1])}
                  onClick={() => {
                    onChange({ publishedFrom: preview[0], publishedTo: preview[1], libraryDay: '' });
                    setDates(false);
                    dateRef.current?.querySelector('button')?.focus();
                  }}
                >
                  Apply dates
                </button>
              </div>
            </div>
          ) : null}
        </div>

        <div className="ugc-lib-pop" ref={popRef}>
          <button
            type="button"
            className={`ugc-x-btn${extra ? ' is-set' : ''}`}
            aria-expanded={advanced}
            aria-controls="ugc-lib-filter-panel"
            onClick={() => { setDates(false); onAdvanced((open) => !open); }}
          >
            <LuSlidersHorizontal size={14} aria-hidden="true" />
            <span>Filters</span>
            {extra ? <strong className="cs-filter-badge">{extra}</strong> : null}
          </button>
          {advanced ? (
            <Advanced
              id="ugc-lib-filter-panel"
              filters={filters}
              creators={creators}
              officialCategories={officialCategories}
              directorySearch={directorySearch}
              onDirectorySearch={onDirectorySearch}
              onChange={onChange}
              onClose={() => { onAdvanced(false); popRef.current?.querySelector('button')?.focus(); }}
              onReset={() => { onReset(); onAdvanced(false); }}
            />
          ) : null}
        </div>

        <label className="ugc-x-sort">
          <span>Sort</span>
          <select aria-label="Sort" value={filters.sort} onChange={(event) => onChange({ librarySort: event.target.value })}>
            <option value="publishedAt">Latest published</option>
            <option value="oldest">Oldest published</option>
            <option value="observed">Latest observed</option>
            <option value="likes">Likes</option>
            <option value="comments">Comments</option>
            <option value="views">Views</option>
            <option value="growthLikes" disabled={filters.platform === 'youtube'}>Most new likes</option>
            <option value="growthComments" disabled={filters.platform === 'youtube'}>Most new comments</option>
            <option value="growthViews" disabled={filters.platform === 'youtube'}>Most new views</option>
            <option value="growthViewsPercent" disabled={filters.platform === 'youtube'}>Highest view growth (%)</option>
          </select>
        </label>

        {filtersModified(filters, draft) ? (
          <button type="button" className="ugc-x-text" onClick={onReset}>Reset</button>
        ) : null}
      </div>

      {filters.sort.startsWith('growth') ? (
        <p className="ugc-lib-note">Growth compares each eligible post’s latest two observations. Observation intervals can differ.</p>
      ) : null}
      {inverted ? <p className="ugc-lib-error" role="alert">The publication end date is earlier than the start date.</p> : null}
      {chips.length ? (
        <ul className="ugc-lib-chips">
          {chips.map((chip) => (
            <li key={chip.id}>
              <button type="button" onClick={() => { if (chip.clearSearch) { onDraft(''); onChange({ q: '' }); } else onChange(chip.clear); }}>
                <span>{chip.label}</span>
                <LuX size={12} aria-hidden="true" />
                <span className="ugc-sr">Remove filter</span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

function Advanced({ id, filters: applied, creators, onChange: apply, onClose, onReset, directorySearch, onDirectorySearch, officialCategories = [] }) {
  const [filters, setFilters] = useState(applied);
  const onChange = (patch) => setFilters((current) => ({ ...current, ...patch }));
  const accounts = (creators || []).flatMap((creator) => (creator.accounts || []).map((account) => ({ ...account, creatorId: creator.id })));
  const choices = accounts.filter((account) => {
    if (filters.creator && account.creatorId !== filters.creator) return false;
    if (filters.platform && account.platform !== filters.platform) return false;
    return true;
  });
  const pendingCount = advancedCount(filters);

  return (
    <div id={id} className="ugc-lib-pop-panel cs-filter-drawer" role="dialog" aria-label="Filters">
      <div className="ugc-lib-pop-head">
        <div>
          <strong>Advanced filters</strong>
          <small>{pendingCount ? `${pendingCount} active filters` : 'Refine stored content discovery'}</small>
        </div>
        <button type="button" aria-label="Close filters" onClick={onClose}>
          <LuX size={15} aria-hidden="true" />
          <span>Close</span>
        </button>
      </div>

      <div className="cs-filter-groups">
        <fieldset className="cs-filter-group">
          <legend>Account scope</legend>
          <label>
            Find a creator
            <input type="search" value={directorySearch || ''} maxLength={80} onChange={(event) => onDirectorySearch(event.target.value)} placeholder="Search creator names" />
          </label>
          <label>
            Creator
            <select value={filters.creator} onChange={(event) => onChange({ creator: event.target.value, account: '' })}>
              <option value="">All creators</option>
              {(creators || []).map((creator) => <option key={creator.id} value={creator.id}>{creatorOptionLabel(creator, creators)}</option>)}
              {filters.creator && !(creators || []).some((creator) => creator.id === filters.creator) ? <option value={filters.creator}>Selected creator</option> : null}
            </select>
          </label>
          {directoryReady(creators) ? (
            <label>
              Account
              <select aria-label="Account" value={filters.account} onChange={(event) => onChange({ account: event.target.value })}>
                <option value="">All accounts</option>
                {choices.map((account) => <option key={account.id} value={account.id}>{accountOptionLabel(account)}</option>)}
                {filters.account && !choices.some((account) => account.id === filters.account) ? <option value={filters.account}>Selected account</option> : null}
              </select>
            </label>
          ) : (
            <div className="cs-filter-pair">
              <label>Creator id<input aria-label="Creator id" value={filters.creator} onChange={(event) => onChange({ creator: event.target.value })} /></label>
              <label>Account id<input aria-label="Account id" value={filters.account} onChange={(event) => onChange({ account: event.target.value })} /></label>
            </div>
          )}
          <label>
            Ownership
            <select aria-label="Ownership" value={filters.ownership} onChange={(event) => onChange({ ownership: event.target.value })}>
              <option value="associated">All associated</option>
              <option value="owned">Owned</option>
              <option value="collaborator">Collaborator-associated</option>
            </select>
          </label>
        </fieldset>

        <fieldset className="cs-filter-group">
          <legend>Content attributes</legend>
          <label>YouTube category
            <select aria-label="YouTube category" value={filters.officialCategory || ''} onChange={(event) => onChange({ officialCategory: event.target.value })}>
              <option value="">All categories</option>
              {[...new Set([...officialCategories, 'Category unavailable', filters.officialCategory].filter(Boolean))]
                .map((label) => <option key={label} value={label}>{label}</option>)}
            </select>
          </label>
          <div className="cs-filter-pair">
            <label>
              Format
              <select aria-label="Format" value={filters.format} onChange={(event) => onChange({ format: event.target.value })}>
                <option value="">All formats</option>
                {['image', 'carousel', 'video', 'reel'].map((format) => <option key={format} value={format}>{formatLabel(format)}</option>)}
              </select>
            </label>
            <label>
              Language
              <input aria-label="Language" value={filters.language || ''} onChange={(event) => onChange({ language: event.target.value })} placeholder="e.g. English" />
            </label>
          </div>
          <div className="cs-filter-pair">
            <label>
              Primary genre
              <input aria-label="Primary genre" value={filters.primaryGenre || ''} onChange={(event) => onChange({ primaryGenre: event.target.value })} />
            </label>
            <label>
              Secondary genre
              <input aria-label="Secondary genre" value={filters.secondaryGenre || ''} onChange={(event) => onChange({ secondaryGenre: event.target.value })} />
            </label>
          </div>
          <div className="cs-filter-pair">
            <label>
              Detailed genre
              <input value={filters.detailedGenre || ''} onChange={(event) => onChange({ detailedGenre: event.target.value })} />
            </label>
            <label>
              Content intent
              <input value={filters.contentIntent || ''} onChange={(event) => onChange({ contentIntent: event.target.value })} />
            </label>
          </div>
          <label>
            Topic
            <input aria-label="Topic" value={filters.topic || ''} onChange={(event) => onChange({ topic: event.target.value })} />
          </label>
        </fieldset>

        <fieldset className="cs-filter-group">
          <legend>Classification</legend>
          <div className="cs-filter-pair">
            <label>
              Classification status
              <select aria-label="Classification status" value={filters.classificationStatus || ''} onChange={(event) => onChange({ classificationStatus: event.target.value })}>
                <option value="">Any status</option>
                <option value="classified">Classified</option>
                <option value="insufficient_evidence">Insufficient evidence</option>
                <option value="review_required">Review required</option>
                <option value="not_classified">Unclassified</option>
              </select>
            </label>
            <label>
              Human review status
              <select aria-label="Human review status" value={filters.reviewStatus || ''} onChange={(event) => onChange({ reviewStatus: event.target.value })}>
                <option value="">Any review</option>
                <option value="unreviewed">Unreviewed</option>
                <option value="approved">Approved</option>
                <option value="corrected">Corrected</option>
                <option value="rejected">Rejected</option>
                <option value="insufficient">Insufficient</option>
              </select>
            </label>
          </div>
          <label>
            Evidence level
            <input value={filters.evidenceMode || ''} onChange={(event) => onChange({ evidenceMode: event.target.value })} />
          </label>
        </fieldset>

        <fieldset className="cs-filter-group">
          <legend>Performance</legend>
          <div className="cs-filter-pair">
            {Object.entries({ minLikes: 'Minimum likes', maxLikes: 'Maximum likes', minViews: 'Minimum views', minComments: 'Minimum comments' }).map(([key, label]) => (
              <label key={key}>
                {label}
                <input
                  value={filters[key] || ''}
                  type="number"
                  min={0}
                  disabled={filters.platform === 'youtube'}
                  onChange={(event) => onChange({ [key]: event.target.value })}
                />
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset className="cs-filter-group">
          <legend>Observation</legend>
          <div className="cs-filter-pair">
            <label>
              Observation cutoff
              <input aria-label="Observation cutoff" type="date" value={(filters.observedAt || '').slice(0, 10)} onChange={(event) => onChange({ observedAt: event.target.value })} />
            </label>
            <label>
              Undated content
              <select value={filters.undated} onChange={(event) => onChange({ undated: event.target.value })}>
                <option value="">Include dated content</option>
                <option value="true">Undated only</option>
              </select>
            </label>
          </div>
          <label>
            Timezone
            <input aria-label="Timezone" value={filters.timezone} onChange={(event) => onChange({ timezone: event.target.value })} />
          </label>
          <p>
            Timezone · {filters.timezone || 'Asia/Kolkata'}. Cutoff limits which metric observation is used, not publication date.
          </p>
        </fieldset>
      </div>

      <div className="ugc-lib-pop-actions">
        <button type="button" onClick={onReset}>Clear all</button>
        <button
          type="button"
          className="is-primary"
          onClick={() => {
            apply(Object.fromEntries(Object.entries(filters).filter(([key, value]) => value !== applied[key])));
            onClose();
          }}
        >
          Apply filters
        </button>
      </div>
    </div>
  );
}

function EmptyState({ message, showReset, onReset }) {
  return (
    <div className="cs-empty-panel">
      <p>{message}</p>
      {showReset ? <button type="button" onClick={onReset}>Clear filters</button> : null}
    </div>
  );
}

function LoadingState({ view }) {
  if (view === 'gallery') {
    return (
      <div className="cs-gallery cs-gallery-skeleton" role="status" aria-label="Loading content library">
        {Array.from({ length: 8 }, (_, idx) => (
          <div className="cs-skel-card" key={idx}>
            <div className="cs-skel-media" />
            <div className="cs-skel-body">
              <span className="cs-skel-line is-sm" />
              <span className="cs-skel-line is-lg" />
              <span className="cs-skel-line is-md" />
              <span className="cs-skel-line is-sm" />
            </div>
          </div>
        ))}
      </div>
    );
  }
  return (
    <div className="ugc-x-workspace is-solo" role="status" aria-label="Loading content library">
      <div className="ugc-x-browser">
        <div className="ugc-x-ph is-bar" />
        <div className="ugc-x-ph is-row" />
        <div className="ugc-x-ph is-row" />
        <div className="ugc-x-ph is-row" />
        <div className="ugc-x-ph is-row" />
      </div>
    </div>
  );
}

function MetricValue({ metric, compact = false }) {
  const state = metricState(metric);
  if (state.kind !== 'present' && state.kind !== 'zero') {
    const reason = metricReason(state.kind);
    return <strong className="is-muted" title={reason} aria-label={reason}>—</strong>;
  }
  const exact = state.text;
  const compactText = compact && state.kind === 'present' && typeof metric?.value === 'number' ? formatCompactNumber(metric.value) : null;
  const shown = compactText || exact;
  const different = shown !== exact;
  return (
    <strong title={state.kind === 'zero' ? 'Observed zero' : (different ? exact : undefined)} aria-label={state.kind === 'zero' ? 'Observed zero' : (different ? exact : undefined)}>
      {shown}
    </strong>
  );
}

function Performance({ item, compact = false }) {
  return (
    <div className="cs-inspector-metrics" aria-label="Observed performance">
      <div><span>Likes</span><MetricValue metric={item.likes} compact={compact} /></div>
      <div><span>Comments</span><MetricValue metric={item.comments} compact={compact} /></div>
      <div><span>Views</span><MetricValue metric={item.views} compact={compact} /></div>
    </div>
  );
}

function Engage({ item }) {
  if (item.platform !== 'instagram') return null;
  const rows = [['followerBased', 'Follower-based'], ['viewBased', 'View-based']]
    .map(([key, label]) => {
      const rate = item.engagement?.[key]?.meanOfIndividualRates;
      if (rate?.status !== 'present' || !Number.isFinite(rate.value)) return null;
      return { key, label, value: formatPercent(rate.value) };
    })
    .filter(Boolean);
  if (!rows.length) return null;
  return (
    <div className="cs-inspector-engage" aria-label="Engagement rates">
      {rows.map(({ key, label, value }) => (
        <div key={key}>
          <span>{label}</span>
          <b>{value}</b>
        </div>
      ))}
    </div>
  );
}

function Who({ item, timezone, linked = true, rate = false }) {
  const { who, date } = identityLine(item, timezone);
  const engagement = rate ? engagementView(item) : null;
  const body = linked && item.creator?.id
    ? <Link to={`/ugc/admin/creators/${item.creator.id}`}>{who}</Link>
    : <span>{who}</span>;
  return (
    <p className="ugc-lib-who">
      {body}
      {date ? <span> · {date}</span> : <span> · Publication unavailable</span>}
      {engagement ? <span> · {engagement.value}</span> : null}
    </p>
  );
}

function rowMeta(item, timezone) {
  const handle = handleText(item.account?.handle);
  const who = handle ? `@${String(handle).replace(/^@/, '')}` : (item.creator?.displayName || 'Account unavailable');
  const date = shortDate(item.publishedAt, timezone);
  return [platformName(item.platform), who, date || 'Publication unavailable'].join(' · ');
}

function Explorer({ items, page, filters, draft, timezone, onOpen, onChange, onReset }) {
  return (
    <div className="ugc-x-workspace is-solo">
      <section className="ugc-x-browser" aria-label="Content browser">
        {items.length ? (
          <>
            <div className="ugc-x-cols" aria-hidden="true">
              <span>Content</span>
              <span>Likes</span>
              <span>Views</span>
            </div>
            <ol className="ugc-x-list">
              {items.map((item) => (
                <StreamRow
                  key={item.contentId}
                  item={item}
                  timezone={timezone}
                  onOpen={onOpen}
                />
              ))}
            </ol>
          </>
        ) : (
          <div className="ugc-x-empty">
            <p>No collected content matches these filters.</p>
            {filtersModified(filters, draft) ? <button type="button" onClick={onReset}>Reset filters</button> : null}
          </div>
        )}
        {page ? <Pager page={page} onChange={onChange} /> : null}
      </section>
    </div>
  );
}

function StreamRow({ item, timezone, onOpen }) {
  const presentation = contentLabel(item, timezone);
  const cls = classificationDisplay(item);
  return (
    <li className="ugc-x-row">
      <button type="button" className="ugc-x-hit" aria-label={`Inspect ${presentation.label}`} onClick={() => onOpen(item.contentId)} />
      <RowThumb item={item} />
      <span className="ugc-x-copy">
        <span className="ugc-x-title" title={presentation.label}>{presentation.label}</span>
        <span className="ugc-x-meta">
          {rowMeta(item, timezone)}
          {cls.genreLabel ? ` · ${cls.genreLabel}` : ''}
          {cls.statusLabel ? ` · ${cls.statusLabel}` : ''}
          {activityLabel(item) ? ` · ${activityLabel(item)}` : ''}
        </span>
      </span>
      <span className="ugc-x-num"><MetricValue metric={item.likes} compact /></span>
      <span className="ugc-x-num"><MetricValue metric={item.views} compact /></span>
      <LuChevronRight className="ugc-x-chev" size={16} aria-hidden="true" />
    </li>
  );
}

function PlatformMark({ platform }) {
  const name = platformName(platform);
  return <span className="ugc-lib-plat"><i className={platform === 'youtube' ? 'is-yt' : 'is-ig'} aria-hidden="true" />{name}</span>;
}

function Artwork({ item, size, label, onOpen }) {
  const src = mediaSrc(item);
  const [brokenSrc, setBrokenSrc] = useState('');
  const [portraitByImage, setPortraitByImage] = useState(null);
  const photo = Boolean(src) && brokenSrc !== src;
  const isPortrait = portraitByImage != null ? portraitByImage : item.format === 'reel';
  const showNote = !photo && (size === 'stage' || size === 'inspect');
  const frame = (
    <span className={`ugc-art-frame is-${size} is-${artKind(item.format)}${photo ? ' has-photo' : ''}${photo && isPortrait && size === 'inspect' ? ' is-portrait-blur' : ''}`}>
      {photo ? (
        <>
          {isPortrait && size === 'inspect' ? <img className="cs-inspect-backdrop" src={src} alt="" aria-hidden="true" /> : null}
          <img
            src={src}
            alt=""
            onLoad={(event) => {
              const img = event.currentTarget;
              if (img.naturalWidth && img.naturalHeight) setPortraitByImage(img.naturalHeight > img.naturalWidth);
            }}
            onError={() => setBrokenSrc(src)}
          />
        </>
      ) : (
        <FormatArt format={item.format} density={size === 'stream' || size === 'table' ? size : 'stage'} />
      )}
    </span>
  );
  return (
    <div className={`ugc-art-block is-${size}`}>
      {onOpen ? (
        <button type="button" className="ugc-art-hit" aria-label={photo ? `Inspect ${label}` : `Inspect ${label}. Format artwork, preview unavailable`} onClick={() => onOpen(item.contentId)}>
          {frame}
        </button>
      ) : frame}
      {showNote ? <p className="ugc-art-note" aria-hidden="true">Format artwork · Preview unavailable</p> : null}
    </div>
  );
}

function RowThumb({ item }) {
  const src = mediaSrc(item);
  const [broken, setBroken] = useState('');
  const photo = Boolean(src) && broken !== src;
  if (photo) return <img className="ugc-x-thumb" src={src} alt="" onError={() => setBroken(src)} />;
  return <span className={`ugc-x-thumb is-${artKind(item.format)}`} aria-hidden="true"><ThumbMark kind={artKind(item.format)} /></span>;
}

function ThumbMark({ kind }) {
  if (kind === 'video') {
    return (
      <svg viewBox="0 0 42 42" aria-hidden="true">
        <rect x="8" y="12" width="22" height="14" rx="2" fill="none" stroke="#8AA0B8" />
        <rect x="13" y="16" width="20" height="14" rx="2" fill="#F7F7F4" stroke="#161719" strokeWidth="0.8" />
        <path d="M21 20.5l5 3-5 3z" fill="#161719" />
      </svg>
    );
  }
  if (kind === 'carousel') {
    return (
      <svg viewBox="0 0 42 42" aria-hidden="true">
        <rect x="8" y="12" width="16" height="18" rx="2" fill="#EAE3F8" stroke="#161719" strokeWidth="0.7" />
        <rect x="14" y="10" width="16" height="18" rx="2" fill="#fff" stroke="#161719" strokeWidth="0.7" />
      </svg>
    );
  }
  if (kind === 'image') {
    return (
      <svg viewBox="0 0 42 42" aria-hidden="true">
        <rect x="9" y="11" width="24" height="18" fill="#fff" stroke="#161719" strokeWidth="0.8" />
        <circle cx="16" cy="17" r="2.5" fill="#E5EBEF" />
        <path d="M9 29l7-7 4 4 4-5 9 8H9z" fill="#EAE3F8" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 42 42" aria-hidden="true">
      <circle cx="21" cy="20" r="9" fill="none" stroke="#7652B5" strokeWidth="0.8" />
      <circle cx="21" cy="20" r="5" fill="none" stroke="#161719" strokeWidth="0.7" opacity="0.45" />
      <path d="M19.5 17.2l5 2.8-5 2.8z" fill="#161719" />
    </svg>
  );
}

function FormatArt({ format, density }) {
  const kind = artKind(format);
  if (density === 'table') return <MarkArt kind={kind} />;
  if (density === 'stream') return <StreamArt kind={kind} />;
  if (kind === 'reel') return <ReelArt />;
  if (kind === 'video') return <VideoArt />;
  if (kind === 'carousel') return <CarouselArt />;
  if (kind === 'unknown') return <UnknownArt />;
  return <ImageArt />;
}

function ReelArt() {
  return (
    <svg className="ugc-art ugc-art-reel" viewBox="0 0 360 220" aria-hidden="true">
      <rect width="360" height="220" fill="#F0EBFA" />
      <circle className="ring ring-a" cx="240" cy="100" r="76" fill="none" stroke="#D9C9F0" strokeWidth="1.25" />
      <circle className="ring ring-b" cx="240" cy="100" r="46" fill="none" stroke="#7652B5" strokeWidth="1.25" opacity="0.5" />
      <path className="play" d="M232 88l22 12-22 12z" fill="#7652B5" />
      <text x="24" y="186" fill="#52525B" fontFamily="Satoshi, sans-serif" fontSize="28" fontWeight="600" letterSpacing="-0.5">REEL</text>
    </svg>
  );
}

function VideoArt() {
  return (
    <svg className="ugc-art ugc-art-video" viewBox="0 0 360 220" aria-hidden="true">
      <rect width="360" height="220" fill="#EFF4FF" />
      <rect x="86" y="42" width="188" height="114" rx="10" fill="#FFFFFF" stroke="#D1D5DB" strokeWidth="1.2" />
      <path className="play" d="M170 84l24 15-24 15z" fill="#52525B" />
      <text x="24" y="192" fill="#52525B" fontFamily="Satoshi, sans-serif" fontSize="24" fontWeight="600" letterSpacing="-0.5">VIDEO</text>
    </svg>
  );
}

function CarouselArt() {
  return (
    <svg className="ugc-art ugc-art-carousel" viewBox="0 0 360 220" aria-hidden="true">
      <rect width="360" height="220" fill="#F5F3FA" />
      <rect x="96" y="34" width="120" height="140" rx="8" fill="#E9E2F8" stroke="#D9C9F0" strokeWidth="1.2" transform="rotate(-6 156 104)" />
      <rect x="144" y="34" width="120" height="140" rx="8" fill="#FFFFFF" stroke="#D4D4D8" strokeWidth="1.2" transform="rotate(4 204 104)" />
      <text x="24" y="194" fill="#52525B" fontFamily="Satoshi, sans-serif" fontSize="22" fontWeight="600" letterSpacing="-0.5">CAROUSEL</text>
    </svg>
  );
}

function ImageArt() {
  return (
    <svg className="ugc-art ugc-art-image" viewBox="0 0 360 220" aria-hidden="true">
      <rect width="360" height="220" fill="#F4F4F6" />
      <rect x="96" y="34" width="168" height="122" rx="8" fill="#FFFFFF" stroke="#D4D4D8" strokeWidth="1.2" />
      <circle cx="136" cy="70" r="12" fill="#E4EDFF" />
      <path d="M96 156l44-44 26 24 30-34 68 54H96z" fill="#F0EBFA" />
      <text x="24" y="192" fill="#52525B" fontFamily="Satoshi, sans-serif" fontSize="24" fontWeight="600">IMAGE</text>
    </svg>
  );
}

function UnknownArt() {
  return (
    <svg className="ugc-art ugc-art-unknown" viewBox="0 0 360 220" aria-hidden="true">
      <rect width="360" height="220" fill="#F4F4F6" />
      <circle cx="150" cy="96" r="36" fill="none" stroke="#D4D4D8" strokeWidth="1.25" />
      <rect x="198" y="68" width="60" height="60" rx="8" fill="none" stroke="#D9C9F0" strokeWidth="1.25" />
      <text x="24" y="192" fill="#52525B" fontFamily="Satoshi, sans-serif" fontSize="22" fontWeight="600">CONTENT</text>
    </svg>
  );
}

function StreamArt({ kind }) {
  if (kind === 'video') {
    return (
      <svg className="ugc-art ugc-art-video" viewBox="0 0 52 68" aria-hidden="true">
        <rect width="52" height="68" fill="#EFF4FF" />
        <rect x="10" y="14" width="32" height="22" rx="3" fill="#FFFFFF" stroke="#9EB7E4" strokeWidth="1" />
        <path className="play" d="M23 20l8 5-8 5z" fill="#52525B" />
        <text x="6" y="56" fill="#52525B" fontFamily="Satoshi, sans-serif" fontSize="9" fontWeight="600">VIDEO</text>
      </svg>
    );
  }
  if (kind === 'carousel') {
    return (
      <svg className="ugc-art ugc-art-carousel" viewBox="0 0 52 68" aria-hidden="true">
        <rect width="52" height="68" fill="#F5F3FA" />
        <rect x="8" y="12" width="22" height="26" rx="2" fill="#E9E2F8" stroke="#AA93EA" strokeWidth="0.7" />
        <rect x="18" y="16" width="22" height="26" rx="2" fill="#FFFFFF" stroke="#D4D4D8" strokeWidth="0.7" />
        <text x="5" y="58" fill="#52525B" fontFamily="Satoshi, sans-serif" fontSize="7" fontWeight="600">CAROUSEL</text>
      </svg>
    );
  }
  if (kind === 'image') {
    return (
      <svg className="ugc-art ugc-art-image" viewBox="0 0 52 68" aria-hidden="true">
        <rect width="52" height="68" fill="#F4F4F6" />
        <rect x="8" y="10" width="36" height="26" rx="2" fill="#FFFFFF" stroke="#D4D4D8" strokeWidth="0.8" />
        <circle cx="16" cy="18" r="3" fill="#E4EDFF" />
        <path d="M8 36l8-9 6 5 6-7 16 11H8z" fill="#F0EBFA" />
        <text x="8" y="56" fill="#52525B" fontFamily="Satoshi, sans-serif" fontSize="9" fontWeight="600">IMAGE</text>
      </svg>
    );
  }
  if (kind === 'unknown') {
    return (
      <svg className="ugc-art" viewBox="0 0 52 68" aria-hidden="true">
        <rect width="52" height="68" fill="#F4F4F6" />
        <circle cx="26" cy="24" r="10" fill="none" stroke="#D9C9F0" />
        <text x="6" y="56" fill="#52525B" fontFamily="Satoshi, sans-serif" fontSize="8" fontWeight="600">CONTENT</text>
      </svg>
    );
  }
  return (
    <svg className="ugc-art ugc-art-reel" viewBox="0 0 52 68" aria-hidden="true">
      <rect width="52" height="68" fill="#F0EBFA" />
      <circle cx="26" cy="24" r="12" fill="none" stroke="#D9C9F0" strokeWidth="1.2" />
      <path d="M23 19l8 5-8 5z" fill="#7652B5" />
      <text x="9" y="56" fill="#52525B" fontFamily="Satoshi, sans-serif" fontSize="10" fontWeight="600">REEL</text>
    </svg>
  );
}

function MarkArt({ kind }) {
  const map = {
    reel: ['#F0EBFA', 'REEL'],
    video: ['#EFF4FF', 'VID'],
    carousel: ['#F5F3FA', 'CRL'],
    image: ['#F4F4F6', 'IMG'],
    unknown: ['#F4F4F6', '—'],
  };
  const [fill, label] = map[kind] || map.unknown;
  return (
    <svg className={`ugc-art ugc-art-${kind}`} viewBox="0 0 36 36" aria-hidden="true">
      <rect width="36" height="36" fill={fill} />
      {kind === 'reel' ? <circle cx="18" cy="14" r="7" fill="none" stroke="#7652B5" /> : null}
      {kind === 'video' ? <path d="M15 11l8 4-8 4z" fill="#52525B" /> : null}
      {kind === 'carousel' ? <rect x="10" y="7" width="14" height="15" fill="none" stroke="#52525B" strokeWidth="0.75" /> : null}
      {kind === 'image' ? <circle cx="14" cy="13" r="3" fill="#E4EDFF" /> : null}
      <text x="18" y="31" textAnchor="middle" fill="#18181B" fontFamily="Satoshi, sans-serif" fontSize="7" fontWeight="600">{label}</text>
    </svg>
  );
}

function Columns({ columns, onToggle, onReset }) {
  return (
    <details className="ugc-lib-columns">
      <summary>Columns</summary>
      <div>
        {COLUMN_FIELDS.map(([key, label]) => (
          <label key={key}>
            <input type="checkbox" checked={columns[key]} onChange={() => onToggle(key)} />
            {label}
          </label>
        ))}
        <button type="button" onClick={onReset}>Reset columns</button>
      </div>
    </details>
  );
}

function LibraryTable({ items, columns, filters, timezone, onChange, onOpen }) {
  const wide = COLUMN_FIELDS.some(([key]) => columns[key]);
  return (
    <div className="ugc-lib-scroll">
      <table className={wide ? 'ugc-lib-table is-wide' : 'ugc-lib-table'}>
        <caption className="ugc-sr">Collected content</caption>
        <thead>
          <tr>
            <th scope="col">Content</th>
            <th scope="col">Creator</th>
            {columns.format ? <th scope="col">Format</th> : null}
            {columns.duration ? <th scope="col">Duration</th> : null}
            <Sortable label="Likes" sort="likes" active={filters.sort} onChange={onChange} />
            <Sortable label="Comments" sort="comments" active={filters.sort} onChange={onChange} />
            <Sortable label="Views" sort="views" active={filters.sort} onChange={onChange} />
            {columns.plays ? <th className="is-num" scope="col">Plays</th> : null}
            <th scope="col">Engagement</th>
            <Sortable label="Published" sort="publishedAt" active={filters.sort} onChange={onChange} numeric={false} />
            {columns.ownership ? <th scope="col">Ownership</th> : null}
            {columns.observed ? <th scope="col">Observed</th> : null}
            {columns.providerId ? <th scope="col">Provider ID</th> : null}
            <th scope="col">Actions</th>
          </tr>
        </thead>
        <tbody>
          {items.map((item) => <Row key={item.contentId} item={item} columns={columns} timezone={timezone} onOpen={onOpen} />)}
        </tbody>
      </table>
    </div>
  );
}

function Sortable({ label, sort, active, onChange, numeric = true }) {
  return (
    <th className={numeric ? 'is-num' : undefined} scope="col" aria-sort={active === sort ? 'descending' : 'none'}>
      <button type="button" onClick={() => onChange({ librarySort: sort })}>{label}</button>
    </th>
  );
}

function Row({ item, columns, timezone, onOpen }) {
  const presentation = contentLabel(item, timezone);
  const caption = textValue(item.caption);
  const published = stampParts(item.publishedAt, timezone);
  const observed = stampParts(item.observedAt, timezone);
  const duration = metricState(item.durationSeconds);
  const engagement = engagementView(item);
  const [open, setOpen] = useState(false);
  const cls = classificationDisplay(item);
  const meta = [platformName(item.platform), formatLabel(item.format), cls.genreLabel, cls.statusLabel, activityLabel(item)].filter(Boolean);
  return (
    <tr>
      <th scope="row">
        <div className="ugc-lib-media">
          <Artwork item={item} size="table" label={presentation.label} onOpen={onOpen} />
          <div>
            <button type="button" className="ugc-lib-cell-title" onClick={() => onOpen(item.contentId)}>{presentation.label}</button>
            <p>{meta.join(' · ')}</p>
            {open && caption ? <p className="ugc-lib-caption">{caption}</p> : null}
          </div>
        </div>
      </th>
      <td><Creator item={item} /></td>
      {columns.format ? <td>{formatLabel(item.format) || '—'}</td> : null}
      {columns.duration ? <td className="is-num">{duration.kind === 'present' ? `${duration.text}s` : <span className="ugc-lib-dash" title={metricReason(duration.kind)} aria-label={metricReason(duration.kind)}>—</span>}</td> : null}
      <td className="is-num"><MetricValue metric={item.likes} /></td>
      <td className="is-num"><MetricValue metric={item.comments} /></td>
      <td className="is-num"><MetricValue metric={item.views} /></td>
      {columns.plays ? <td className="is-num"><MetricValue metric={item.plays} /></td> : null}
      <td>{engagement ? <span className="ugc-lib-rate"><b>{engagement.value}</b><em>{engagement.basis}</em></span> : <span className="ugc-lib-dash" title="Unavailable" aria-label="Unavailable">—</span>}</td>
      <td>{published ? <span className="ugc-lib-when" title={published.full}><b>{published.day}</b><em>{published.time}</em></span> : <span className="ugc-lib-dash" title="No observation" aria-label="No observation">—</span>}</td>
      {columns.ownership ? <td>{relationshipLabel(item.relationship)}</td> : null}
      {columns.observed ? <td>{observed ? <span className="ugc-lib-when" title={observed.full}><b>{observed.day}</b><em>{observed.time}</em></span> : '—'}</td> : null}
      {columns.providerId ? <td className="ugc-lib-id">{item.platformContentId || '—'}</td> : null}
      <td>
        <details className="ugc-lib-menu">
          <summary aria-label={`Actions for ${presentation.label}`}><LuEllipsis size={16} aria-hidden="true" /></summary>
          <div>
            <button type="button" onClick={() => onOpen(item.contentId)}>Inspect</button>
            <Link to={`/ugc/admin/content/${item.contentId}`}>Open content</Link>
            {caption ? <button type="button" onClick={() => setOpen((value) => !value)}>{open ? 'Hide caption' : 'Show caption'}</button> : null}
            <OriginalLinkActions variant="menu" permalink={item.permalink} platform={item.platform} format={item.format} />
          </div>
        </details>
      </td>
    </tr>
  );
}

function Creator({ item }) {
  const name = item.creator?.displayName || 'Creator unavailable';
  const handle = handleText(item.account?.handle);
  const body = (
    <span className="ugc-lib-creator">
      <span>
        <b>{name}</b>
        {handle ? <em>@{String(handle).replace(/^@/, '')}</em> : null}
      </span>
    </span>
  );
  if (!item.creator?.id) return body;
  return <Link to={`/ugc/admin/creators/${item.creator.id}`}>{body}</Link>;
}

function Pager({ page, onChange, compact = false }) {
  if (!page) return null;
  const total = page.total || 0;
  const pageSize = page.pageSize || 10;
  const current = Number(page.page) || 1;
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  if (compact && pageCount <= 1) return null;

  const start = total === 0 ? 0 : (current - 1) * pageSize + 1;
  const end = Math.min(total, current * pageSize);
  const sequence = compact ? [] : paginationSequence(current, pageCount);

  return (
    <footer className={`ugc-lib-foot cs-pager${compact ? ' is-compact' : ''}`}>
      <p>{total === 0 ? '0 results' : `Showing ${formatNumber(start)}–${formatNumber(end)} of ${formatNumber(total)}`}</p>
      {total > 0 && pageCount > 1 ? (
        <div className="cs-pager-controls" role="navigation" aria-label="Pagination">
          <button type="button" disabled={current <= 1} onClick={() => onChange({ page: String(current - 1) })}>
            Previous
          </button>
          {compact ? (
            <span className="cs-pager-compact-state">Page {current} of {pageCount}</span>
          ) : (
            sequence.map((entry) => (typeof entry === 'number' ? (
              <button
                key={entry}
                type="button"
                className={`cs-page-num${entry === current ? ' is-active' : ''}`}
                aria-current={entry === current ? 'page' : undefined}
                onClick={() => onChange({ page: String(entry) })}
              >
                {entry}
              </button>
            ) : (
              <span className="cs-page-ellipsis" key={entry} aria-hidden="true">…</span>
            )))
          )}
          <button type="button" disabled={current >= pageCount} onClick={() => onChange({ page: String(current + 1) })}>
            Next
          </button>
        </div>
      ) : null}
    </footer>
  );
}

function Details({ item, timezone, onClose, onPrevious, onNext }) {
  const presentation = contentLabel(item, timezone);
  const caption = textValue(item.caption);
  const title = textValue(item.title);
  const description = textValue(item.description);
  const published = stampParts(item.publishedAt, timezone);
  const observed = stampParts(item.observedAt, timezone);
  const cls = classificationDisplay(item);
  const activity = activitySummaryForItem(item);
  const panelRef = useRef(null);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  });

  useEffect(() => {
    const previous = document.activeElement;
    const panel = panelRef.current;
    const selector = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled])';
    const focusable = () => (panel ? [...panel.querySelectorAll(selector)] : []);
    focusable()[0]?.focus();
    function onKey(event) {
      if (event.key === 'Escape') {
        event.preventDefault();
        onCloseRef.current();
        return;
      }
      if (event.key !== 'Tab') return;
      const list = focusable();
      if (!list.length) return;
      const first = list[0];
      const last = list[list.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      if (previous && typeof previous.focus === 'function') previous.focus();
    };
  }, []);

  const story = caption && caption !== presentation.label ? caption : '';
  const extraTitle = title && title !== presentation.label && title !== caption ? title : '';
  const reviewedAtText = item.classification?.reviewedAt
    ? formatTimestamp(item.classification.reviewedAt, timezone)
    : '';
  const reviewStatusText = item.classification?.reviewStatus
    ? labelFromKey(item.classification.reviewStatus)
    : '';
  const formatText = formatLabel(item.format);
  return (
    <div className="ugc-lib-drawer-root">
      <button type="button" className="ugc-lib-drawer-backdrop" tabIndex={-1} aria-label="Close details" onClick={onClose} />
      <aside ref={panelRef} className="ugc-lib-drawer is-detail" role="dialog" aria-modal="true" aria-labelledby="ugc-lib-detail-title">
        <header className="cs-inspector-header">
          <p className="cs-inspector-kicker">
            <PlatformMark platform={item.platform} />
            {formatText ? (
              <>
                <span className="cs-kicker-sep" aria-hidden="true">·</span>
                <span>{formatText}</span>
              </>
            ) : null}
          </p>
          <div className="cs-inspector-actions">
            <div className="cs-inspector-stepper" role="group" aria-label="Post navigation">
              <button type="button" onClick={onPrevious} disabled={!onPrevious} aria-label="Previous post" title="Previous post">
                <LuChevronLeft size={15} aria-hidden="true" />
              </button>
              <button type="button" onClick={onNext} disabled={!onNext} aria-label="Next post" title="Next post">
                <LuChevronRight size={15} aria-hidden="true" />
              </button>
            </div>
            <button type="button" className="is-close" onClick={onClose} aria-label="Close" title="Close">
              <LuX size={15} aria-hidden="true" />
            </button>
          </div>
        </header>

        <div className="cs-inspector-body">
          <Artwork item={item} size="inspect" label={presentation.label} />

          <div className="cs-inspector-intro">
            <h2 id="ugc-lib-detail-title">{presentation.label}</h2>
            <Who item={item} timezone={timezone} />
            {cls.statusLabel || cls.genreLabel || activity ? (
              <div className="cs-inspector-badges">
                {cls.statusLabel ? (
                  <span className={`cs-inspector-tag is-${cls.tone}`}>
                    <i className="cs-tag-dot" aria-hidden="true" />
                    {cls.statusLabel}
                  </span>
                ) : null}
                {cls.genreLabel ? <span className="cs-inspector-tag">{cls.genreLabel}</span> : null}
                {activity ? <span className="cs-inspector-tag is-subtle">{activity.label}</span> : null}
              </div>
            ) : null}
          </div>

          <div className="cs-inspector-metrics-card">
            <Performance item={item} />
            <Engage item={item} />
          </div>

          <MetricTrend item={item} timezone={timezone} />

          <section className="cs-inspector-section" aria-label="Caption">
            <h3 className="cs-inspector-section-title">Caption</h3>
            <p className={`cs-inspector-caption${!(story || caption) ? ' is-empty' : ''}`}>
              {story || caption || 'No caption stored.'}
            </p>
            {extraTitle ? <p className="cs-inspector-caption">{extraTitle}</p> : null}
            {description && description !== caption ? <p className="cs-inspector-caption">{description}</p> : null}
          </section>

          <section className="cs-inspector-section" aria-label="Record">
            <h3 className="cs-inspector-section-title">Record</h3>
            <dl className="cs-inspector-facts">
              <div><dt>Creator</dt><dd>{item.creator?.displayName || 'Unavailable'}</dd></div>
              <div><dt>Account</dt><dd>{handleText(item.account?.handle) || 'Unavailable'}</dd></div>
              <div><dt>Published</dt><dd>{published?.full || 'No observation'}</dd></div>
              <div><dt>Observed</dt><dd>{observed?.full || 'No observation'}</dd></div>
              <div><dt>Plays</dt><dd><MetricValue metric={item.plays} /></dd></div>
              <div><dt>Ownership</dt><dd>{relationshipLabel(item.relationship)}</dd></div>
              {(reviewStatusText || reviewedAtText) ? (
                <div><dt>Classification review</dt><dd>{[reviewStatusText, reviewedAtText].filter(Boolean).join(' · ')}</dd></div>
              ) : null}
              {item.nativeMetadata?.topics?.length ? <div><dt>YouTube topics</dt><dd>{item.nativeMetadata.topics.join(', ')}</dd></div> : null}
              {item.nativeMetadata?.tags?.length ? <div><dt>YouTube tags</dt><dd>{item.nativeMetadata.tags.join(', ')}</dd></div> : null}
              <div><dt>Provider content ID</dt><dd className="is-mono">{item.platformContentId || 'Unavailable'}</dd></div>
            </dl>
            <p className="cs-inspector-note">— denotes unavailable or unsupported; 0 is an observed zero.</p>
          </section>
        </div>

        <footer className="cs-inspector-footer">
          <OriginalLinkActions permalink={item.permalink} platform={item.platform} format={item.format} prominent />
          <Link className="cs-record-link" to={`/ugc/admin/content/${item.contentId}`} aria-label="Open the full content record">
            <span>Full record</span>
            <LuArrowUpRight size={13} aria-hidden="true" />
          </Link>
        </footer>
      </aside>
    </div>
  );
}

function Methodology() {
  return (
    <section className="ugc-lib-method">
      <details>
        <summary>Data coverage &amp; methodology</summary>
        <ul>
          <li>The library lists collected content. It is not the complete history of a platform account, and it is not a provider-reported lifetime total.</li>
          <li>Views and plays may be unavailable or unsupported. A dash keeps that state. A shown zero is an observed zero.</li>
          <li>Instagram engagement uses observed interactions and the available follower or view denominator. Derived engagement is not calculated for YouTube. YouTube genres are the official YouTube categories.</li>
          <li>Publishing uses the provider publication timestamp. Collection uses immutable record creation. Updates use stored metric observations. Classification uses the active result’s completion time.</li>
          <li>Content format is not a semantic genre. An ownership difference does not by itself prove an official collaboration.</li>
          <li>Platform and activity counts use the complete eligible population before paging. Calendar and activity counts do not include YouTube.</li>
          <li>Stream order follows the active sort and page. It is not a separate recommendation or quality ranking. Format artwork is shown only when a stored preview is unavailable.</li>
        </ul>
      </details>
    </section>
  );
}
