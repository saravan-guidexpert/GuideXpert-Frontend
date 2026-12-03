import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { LuArrowUpRight, LuCalendar, LuChevronRight, LuEllipsis, LuInstagram, LuSearch, LuSlidersHorizontal, LuX, LuYoutube } from 'react-icons/lu';
import { formatCompactNumber, formatNumber, formatPercent, formatTimestamp, textValue } from '../analytics/format';

const VIEW_KEY = 'ugc-content-library-view';
const COLUMN_KEY = 'ugc-content-library-columns';
const COLUMN_FIELDS = [
  ['format', 'Format'],
  ['duration', 'Duration'],
  ['plays', 'Plays'],
  ['ownership', 'Ownership'],
  ['observed', 'Observation time'],
  ['providerId', 'Provider content ID'],
];

function readView() {
  try {
    const stored = localStorage.getItem(VIEW_KEY);
    if (stored === 'table') return 'table';
    return 'studio';
  } catch {
    return 'studio';
  }
}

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

function safeUrl(value) {
  if (!value || typeof value !== 'string') return '';
  try {
    const url = new URL(value);
    if (url.protocol === 'https:' || url.protocol === 'http:') return url.href;
  } catch {
    return '';
  }
  return '';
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

function genreChip(item) {
  if (!item.classification || item.classification.availability !== 'present') return null;
  return item.classification.primaryGenre || item.classification.status || null;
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
  const candidates = [item?.thumbnailUrl, item?.thumbnail, item?.media?.thumbnailUrl, item?.media?.url];
  for (const candidate of candidates) {
    if (!candidate) continue;
    if (typeof candidate === 'string') {
      const url = safeUrl(candidate);
      if (url) return url;
    } else if (candidate.availability === 'present') {
      const url = safeUrl(candidate.value);
      if (url) return url;
    }
  }
  return '';
}

function editorialCount(value) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return '—';
  if (value >= 0 && value < 10) return String(value).padStart(2, '0');
  return formatNumber(value);
}

function filtersModified(filters, draft) {
  return Boolean(draft || filters.q || filters.platform || filters.creator || filters.account || filters.format || filters.publishedFrom || filters.publishedTo || filters.observedAt || (filters.ownership && filters.ownership !== 'associated') || (filters.sort && filters.sort !== 'likes') || (filters.timezone && filters.timezone !== 'Asia/Kolkata') || filters.primaryGenre || filters.secondaryGenre || filters.topic || filters.language || filters.classificationStatus || filters.reviewStatus);
}

function advancedCount(filters) {
  let count = 0;
  if (filters.account) count += 1;
  if (filters.ownership && filters.ownership !== 'associated') count += 1;
  if (filters.format) count += 1;
  if (filters.observedAt) count += 1;
  if (filters.timezone && filters.timezone !== 'Asia/Kolkata') count += 1;
  if (filters.primaryGenre) count += 1;
  if (filters.secondaryGenre) count += 1;
  if (filters.topic) count += 1;
  if (filters.language) count += 1;
  if (filters.classificationStatus) count += 1;
  if (filters.reviewStatus) count += 1;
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

function durationLabel(metric) {
  const state = metricState(metric);
  if (state.kind !== 'present' || typeof metric?.value !== 'number') return '';
  const total = Math.max(0, Math.round(metric.value));
  if (total < 60) return `${total}s`;
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

function captionRemainder(caption, title) {
  const text = String(caption || '').trim();
  if (!text) return '';
  if (title && text.startsWith(title)) return text.slice(title.length).trim();
  return text;
}

function captionNeedsDisclosure(text) {
  if (!text) return false;
  if (text.length > 90) return true;
  if (/#/.test(text)) return true;
  return text.split(/\s+/).some((word) => word.length > 28);
}

function compactId(value) {
  const id = String(value || '').trim();
  if (id.length <= 16) return id;
  return `${id.slice(0, 6)}…${id.slice(-4)}`;
}

function captionPreview(text) {
  const words = text.split(/\s+/).filter(Boolean);
  const readable = words.filter((word) => word.length <= 22);
  const line = readable.join(' ');
  if (!line) return 'Stored caption available';
  const clipped = line.length > 96 ? `${line.slice(0, 93).trim()}…` : line;
  return readable.length < words.length && !clipped.endsWith('…') ? `${clipped} …` : clipped;
}

export default function ContentLibraryStudio({ loading, error, result, filters, draft, creators, onDraft, onChange, onReset }) {
  const [view, setView] = useState(readView);
  const [columns, setColumns] = useState(readColumns);
  const [focusId, setFocusId] = useState(null);
  const [dismissed, setDismissed] = useState(false);
  const [drawerId, setDrawerId] = useState(null);
  const [advanced, setAdvanced] = useState(false);
  const page = result?.content;
  const items = page?.items || [];
  const focused = dismissed ? null : (items.find((item) => item.contentId === focusId) || items[0] || null);
  const drawn = items.find((item) => item.contentId === drawerId) || null;
  const directory = Array.isArray(creators) ? creators : null;

  function chooseView(next) {
    setView(next);
    try { localStorage.setItem(VIEW_KEY, next); } catch { /* presentation only */ }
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
    if (view === 'table') setDrawerId(id);
    else {
      setDismissed(false);
      setFocusId(id);
    }
  }

  function selectPlatform(platform) {
    const accounts = (directory || []).flatMap((creator) => (creator.accounts || []).map((account) => ({ ...account, creatorId: creator.id })));
    const patch = { platform };
    const current = accounts.find((account) => account.id === filters.account);
    if (current && platform && current.platform !== platform) patch.account = '';
    onChange(patch);
  }

  return (
    <div className="ugc-lib" data-view={view}>
      <Masthead view={view} onView={chooseView} />
      <Summary page={page} items={items} loading={loading} />
      <Command
        filters={filters}
        draft={draft}
        creators={directory}
        advanced={advanced}
        onDraft={onDraft}
        onChange={onChange}
        onReset={onReset}
        onAdvanced={setAdvanced}
      />
      {result?.truncated ? <p className="ugc-lib-note">This library is limited to the stored sample of {formatNumber(result.sampleLimit)} associations.</p> : null}
      {loading ? <LoadingState /> : null}
      {!loading && error ? <p className="ugc-lib-error" role="alert">{error}</p> : null}
      {!loading && !error && view === 'studio' ? (
        <Explorer
          items={items}
          page={page}
          filters={filters}
          draft={draft}
          timezone={filters.timezone}
          focused={focused}
          onOpen={openItem}
          onPlatform={selectPlatform}
          onClose={() => setDismissed(true)}
          onChange={onChange}
          onReset={onReset}
        />
      ) : null}
      {!loading && !error && items.length === 0 && view === 'table' ? (
        <div className="ugc-lib-empty">
          <p>No collected content matches these filters.</p>
          {filtersModified(filters, draft) ? <button type="button" onClick={onReset}>Reset filters</button> : null}
        </div>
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
      {view === 'table' && drawn ? <Details item={drawn} timezone={filters.timezone} onClose={() => setDrawerId(null)} /> : null}
    </div>
  );
}

function Masthead({ view, onView }) {
  return (
    <header className="ugc-x-mast">
      <div className="ugc-x-mast-top">
        <div>
          <p className="ugc-x-kicker">Content intelligence</p>
          <h1>Content explorer<span>.</span></h1>
        </div>
        <div className="ugc-x-switch" role="group" aria-label="Content view">
          <button type="button" aria-pressed={view === 'studio'} className={view === 'studio' ? 'is-selected' : ''} onClick={() => onView('studio')}>Explorer</button>
          <button type="button" aria-pressed={view === 'table'} className={view === 'table' ? 'is-selected' : ''} onClick={() => onView('table')}>Table</button>
        </div>
      </div>
      <p className="ugc-x-deck">Discover what your creators publish and how it performs.</p>
    </header>
  );
}

function Summary({ page, items, loading }) {
  const total = loading || !page ? null : page.total;
  const instagram = loading ? null : items.filter((item) => item.platform === 'instagram').length;
  const youtube = loading ? null : items.filter((item) => item.platform === 'youtube').length;
  const views = loading ? null : items.filter((item) => item.views?.availability === 'present' || item.views?.availability === 'zero').length;
  const stats = [
    ['Matching content', editorialCount(total), 'Matching filters'],
    ['Instagram', editorialCount(instagram), 'This page'],
    ['YouTube', editorialCount(youtube), 'This page'],
    ['View observations', editorialCount(views), 'This page'],
  ];
  return (
    <section className="ugc-x-stats" aria-label="Content summary" aria-busy={loading ? 'true' : 'false'}>
      {stats.map(([label, value, scope]) => (
        <div className="ugc-x-stat" key={label}>
          <strong>{value}</strong>
          <span>
            <b>{label}</b>
            <em>{scope}</em>
          </span>
        </div>
      ))}
    </section>
  );
}

function Command({ filters, draft, creators, advanced, onDraft, onChange, onReset, onAdvanced }) {
  const popRef = useRef(null);
  const dateRef = useRef(null);
  const [dates, setDates] = useState(false);
  const accounts = (creators || []).flatMap((creator) => (creator.accounts || []).map((account) => ({ ...account, creatorId: creator.id, creatorName: creator.displayName })));
  const accountChoices = accounts.filter((account) => {
    if (filters.creator && account.creatorId !== filters.creator) return false;
    if (filters.platform && account.platform !== filters.platform) return false;
    return true;
  });
  const inverted = filters.publishedFrom && filters.publishedTo && filters.publishedFrom > filters.publishedTo;
  const extra = advancedCount(filters);
  const chips = [];
  if (filters.platform) chips.push({ id: 'platform', label: filters.platform === 'youtube' ? 'YouTube' : 'Instagram', clear: { platform: '' } });
  if (filters.creator) chips.push({ id: 'creator', label: creators?.find((creator) => creator.id === filters.creator)?.displayName || 'Selected creator', clear: { creator: '', account: '' } });
  if (filters.account) chips.push({ id: 'account', label: handleText(accountChoices.find((account) => account.id === filters.account)?.handle) || 'Selected account', clear: { account: '' } });
  if (filters.ownership && filters.ownership !== 'associated') chips.push({ id: 'ownership', label: relationshipLabel(filters.ownership), clear: { ownership: 'associated' } });
  if (filters.format) chips.push({ id: 'format', label: formatLabel(filters.format), clear: { format: '' } });
  if (filters.publishedFrom || filters.publishedTo) chips.push({ id: 'published', label: `${filters.publishedFrom || 'Start'} – ${filters.publishedTo || 'Now'}`, clear: { publishedFrom: '', publishedTo: '' } });
  if (filters.observedAt) chips.push({ id: 'cutoff', label: `Cutoff ${filters.observedAt}`, clear: { observedAt: '' } });
  if (filters.timezone && filters.timezone !== 'Asia/Kolkata') chips.push({ id: 'timezone', label: filters.timezone, clear: { timezone: 'Asia/Kolkata' } });
  if (filters.primaryGenre) chips.push({ id: 'primaryGenre', label: `Genre ${filters.primaryGenre}`, clear: { primaryGenre: '' } });
  if (filters.secondaryGenre) chips.push({ id: 'secondaryGenre', label: `Secondary ${filters.secondaryGenre}`, clear: { secondaryGenre: '' } });
  if (filters.topic) chips.push({ id: 'topic', label: `Topic ${filters.topic}`, clear: { topic: '' } });
  if (filters.language) chips.push({ id: 'language', label: `Language ${filters.language}`, clear: { language: '' } });
  if (filters.classificationStatus) chips.push({ id: 'classificationStatus', label: `Status ${filters.classificationStatus}`, clear: { classificationStatus: '' } });
  if (filters.reviewStatus) chips.push({ id: 'reviewStatus', label: `Review ${filters.reviewStatus}`, clear: { reviewStatus: '' } });
  if (draft || filters.q) chips.push({ id: 'q', label: `Search ${draft || filters.q}`, clearSearch: true });

  useEffect(() => {
    if (!advanced && !dates) return undefined;
    const root = advanced ? popRef.current : dateRef.current;
    const panel = root?.querySelector('.ugc-lib-pop-panel, .ugc-x-dates');
    panel?.querySelector('select, input')?.focus();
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
          <input aria-label="Search title or caption" value={draft} placeholder="Search content" onChange={(event) => onDraft(event.target.value)} />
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
          <button type="button" className={`ugc-x-btn${filters.publishedFrom || filters.publishedTo ? ' is-set' : ''}`} aria-expanded={dates} onClick={() => { onAdvanced(false); setDates((open) => !open); }}>
            <LuCalendar size={14} aria-hidden="true" />
            {dateLabel(filters)}
          </button>
          {dates ? (
            <div className="ugc-x-dates" role="dialog" aria-label="Publication dates">
              <label>
                Published from
                <input aria-label="Published from" type="date" value={(filters.publishedFrom || '').slice(0, 10)} onChange={(event) => onChange({ publishedFrom: event.target.value })} />
              </label>
              <label>
                Published to
                <input aria-label="Published to" type="date" value={(filters.publishedTo || '').slice(0, 10)} onChange={(event) => onChange({ publishedTo: event.target.value })} />
              </label>
              <button type="button" onClick={() => setDates(false)}>Done</button>
            </div>
          ) : null}
        </div>
        <div className="ugc-lib-pop" ref={popRef}>
          <button type="button" className={`ugc-x-btn${extra ? ' is-set' : ''}`} aria-expanded={advanced} aria-controls="ugc-lib-filter-panel" onClick={() => { setDates(false); onAdvanced((open) => !open); }}>
            <LuSlidersHorizontal size={14} aria-hidden="true" />
            Filters{extra ? ` · ${extra}` : ''}
          </button>
          {advanced ? (
            <Advanced id="ugc-lib-filter-panel" filters={filters} creators={creators} onChange={onChange} onClose={() => onAdvanced(false)} onReset={onReset} />
          ) : null}
        </div>
        <label className="ugc-x-sort">
          <span>Sort</span>
          <select aria-label="Sort" value={filters.sort} onChange={(event) => onChange({ sort: event.target.value })}>
            <option value="likes">Likes</option>
            <option value="comments">Comments</option>
            <option value="views">Views</option>
            <option value="publishedAt">Publication date</option>
          </select>
        </label>
        {filtersModified(filters, draft) ? <button type="button" className="ugc-x-text" onClick={onReset}>Reset</button> : null}
      </div>
      {inverted ? <p className="ugc-lib-error" role="alert">The publication end date is earlier than the start date.</p> : null}
      {chips.length ? (
        <ul className="ugc-lib-chips">
          {chips.map((chip) => (
            <li key={chip.id}>
              <button type="button" onClick={() => { if (chip.clearSearch) { onDraft(''); onChange({ q: '' }); } else onChange(chip.clear); }}>
                {chip.label} <span aria-hidden="true">×</span><span className="ugc-sr">Remove filter</span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

function Advanced({ id, filters, creators, onChange, onClose, onReset }) {
  const accounts = (creators || []).flatMap((creator) => (creator.accounts || []).map((account) => ({ ...account, creatorId: creator.id })));
  const choices = accounts.filter((account) => {
    if (filters.creator && account.creatorId !== filters.creator) return false;
    if (filters.platform && account.platform !== filters.platform) return false;
    return true;
  });
  return (
    <div id={id} className="ugc-lib-pop-panel" role="dialog" aria-label="Filters">
      <div className="ugc-lib-pop-head">
        <strong>Filters</strong>
        <button type="button" onClick={onClose}>Close</button>
      </div>
      {directoryReady(creators) ? (
        <label>
          Account
          <select aria-label="Account" value={filters.account} onChange={(event) => onChange({ account: event.target.value })}>
            <option value="">All accounts</option>
            {choices.map((account) => (
              <option key={account.id} value={account.id}>{accountOptionLabel(account)}</option>
            ))}
            {filters.account && !choices.some((account) => account.id === filters.account) ? <option value={filters.account}>Selected account</option> : null}
          </select>
        </label>
      ) : (
        <>
          <label>Creator id<input aria-label="Creator id" value={filters.creator} onChange={(event) => onChange({ creator: event.target.value })} /></label>
          <label>Account id<input aria-label="Account id" value={filters.account} onChange={(event) => onChange({ account: event.target.value })} /></label>
        </>
      )}
      <label>
        Ownership
        <select aria-label="Ownership" value={filters.ownership} onChange={(event) => onChange({ ownership: event.target.value })}>
          <option value="associated">All associated</option>
          <option value="owned">Owned</option>
          <option value="collaborator">Collaborator-associated</option>
        </select>
      </label>
      <label>
        Format
        <select aria-label="Format" value={filters.format} onChange={(event) => onChange({ format: event.target.value })}>
          <option value="">All formats</option>
          {['image', 'carousel', 'video', 'reel'].map((format) => <option key={format} value={format}>{formatLabel(format)}</option>)}
        </select>
      </label>
      <label>
        Observation cutoff
        <input aria-label="Observation cutoff" type="date" value={(filters.observedAt || '').slice(0, 10)} onChange={(event) => onChange({ observedAt: event.target.value })} />
      </label>
      <label>
        Timezone
        <input aria-label="Timezone" value={filters.timezone} onChange={(event) => onChange({ timezone: event.target.value })} />
      </label>
      <label>
        Primary genre
        <input aria-label="Primary genre" value={filters.primaryGenre || ''} onChange={(event) => onChange({ primaryGenre: event.target.value })} />
      </label>
      <label>
        Secondary genre
        <input aria-label="Secondary genre" value={filters.secondaryGenre || ''} onChange={(event) => onChange({ secondaryGenre: event.target.value })} />
      </label>
      <label>
        Topic
        <input aria-label="Topic" value={filters.topic || ''} onChange={(event) => onChange({ topic: event.target.value })} />
      </label>
      <label>
        Language
        <input aria-label="Language" value={filters.language || ''} onChange={(event) => onChange({ language: event.target.value })} />
      </label>
      <label>
        Classification status
        <select aria-label="Classification status" value={filters.classificationStatus || ''} onChange={(event) => onChange({ classificationStatus: event.target.value })}>
          <option value="">Any status</option>
          <option value="classified">classified</option>
          <option value="insufficient_evidence">insufficient_evidence</option>
          <option value="review_required">review_required</option>
          <option value="not_classified">not_classified</option>
        </select>
      </label>
      <label>
        Human review status
        <select aria-label="Human review status" value={filters.reviewStatus || ''} onChange={(event) => onChange({ reviewStatus: event.target.value })}>
          <option value="">Any review</option>
          <option value="unreviewed">unreviewed</option>
          <option value="approved">approved</option>
          <option value="corrected">corrected</option>
          <option value="rejected">rejected</option>
          <option value="insufficient">insufficient</option>
        </select>
      </label>
      <p>Timezone · {filters.timezone || 'Asia/Kolkata'}. The cutoff limits which observation is used. It is not a publication date. Classification filters use stored intelligence only.</p>
      <div className="ugc-lib-pop-actions">
        <button type="button" onClick={onReset}>Reset</button>
        <button type="button" className="is-primary" onClick={onClose}>Done</button>
      </div>
    </div>
  );
}

function LoadingState() {
  return (
    <div className="ugc-x-workspace" role="status" aria-label="Loading content library">
      <div className="ugc-x-browser">
        <div className="ugc-x-ph is-bar" />
        <div className="ugc-x-ph is-row" />
        <div className="ugc-x-ph is-row" />
        <div className="ugc-x-ph is-row" />
        <div className="ugc-x-ph is-row" />
      </div>
      <div className="ugc-x-ph is-side" />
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
    <div className="ugc-lib-metrics" aria-label="Observed performance">
      <div><MetricValue metric={item.likes} compact={compact} /><span>Likes</span></div>
      <div><MetricValue metric={item.comments} compact={compact} /><span>Comments</span></div>
      <div><MetricValue metric={item.views} compact={compact} /><span>Views</span></div>
    </div>
  );
}

function Engage({ item }) {
  const engagement = engagementView(item);
  if (!engagement) return null;
  return (
    <p className="ugc-lib-engage">
      <b>{engagement.value}</b>
      <span aria-hidden="true">—</span>
      <span>{engagement.basis}</span>
    </p>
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

function Explorer({ items, page, filters, draft, timezone, focused, onOpen, onPlatform, onClose, onChange, onReset }) {
  const tabs = [
    ['', 'All'],
    ['instagram', 'Instagram'],
    ['youtube', 'YouTube'],
  ];
  return (
    <div className={`ugc-x-workspace${focused ? '' : ' is-solo'}`}>
      <section className="ugc-x-browser" aria-label="Content browser">
        <div className="ugc-x-tabs">
          <div role="tablist" aria-label="Platform">
            {tabs.map(([value, label]) => (
              <button
                key={label}
                type="button"
                role="tab"
                aria-selected={(filters.platform || '') === value}
                className={(filters.platform || '') === value ? 'is-selected' : ''}
                onClick={() => onPlatform(value)}
              >
                {value === 'instagram' ? <LuInstagram size={14} aria-hidden="true" /> : null}
                {value === 'youtube' ? <LuYoutube size={14} aria-hidden="true" /> : null}
                {label}
              </button>
            ))}
          </div>
          <span>{page ? formatNumber(page.total || 0) : '—'}</span>
        </div>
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
                  selected={focused?.contentId === item.contentId}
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
      {focused ? <Inspector item={focused} timezone={timezone} onClose={onClose} /> : null}
    </div>
  );
}

function StreamRow({ item, timezone, selected, onOpen }) {
  const presentation = contentLabel(item, timezone);
  return (
    <li className="ugc-x-row" data-selected={selected ? 'true' : 'false'}>
      <button type="button" className="ugc-x-hit" aria-pressed={selected} aria-label={`Inspect ${presentation.label}`} onClick={() => onOpen(item.contentId)} />
      <RowThumb item={item} />
      <span className="ugc-x-copy">
        <span className="ugc-x-title" title={presentation.label}>{presentation.label}</span>
        <span className="ugc-x-meta">
          {rowMeta(item, timezone)}
          {genreChip(item) ? ` · ${genreChip(item)}` : ''}
          {item.classification?.status ? ` · ${item.classification.status}` : ''}
        </span>
      </span>
      <span className="ugc-x-num"><MetricValue metric={item.likes} compact /></span>
      <span className="ugc-x-num"><MetricValue metric={item.views} compact /></span>
      <LuChevronRight className={selected ? 'ugc-x-chev is-on' : 'ugc-x-chev'} size={16} aria-hidden="true" />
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
  const photo = Boolean(src) && brokenSrc !== src;
  const showNote = !photo && (size === 'stage' || size === 'inspect');
  const frame = (
    <span className={`ugc-art-frame is-${size} is-${artKind(item.format)}${photo ? ' has-photo' : ''}`}>
      {photo
        ? <img src={src} alt="" onError={() => setBrokenSrc(src)} />
        : <FormatArt format={item.format} density={size === 'stream' || size === 'table' ? size : 'stage'} />}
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

function Inspector({ item, timezone, onClose }) {
  const presentation = contentLabel(item, timezone);
  const caption = textValue(item.caption);
  const description = textValue(item.description);
  const permalink = item.permalink?.availability === 'present' ? safeUrl(item.permalink.value) : '';
  const published = stampParts(item.publishedAt, timezone);
  const observed = stampParts(item.observedAt, timezone);
  const engagement = engagementView(item);
  const plays = metricState(item.plays);
  const length = durationLabel(item.durationSeconds);
  const creatorName = item.creator?.displayName || 'Creator unavailable';
  const handle = handleText(item.account?.handle);
  const story = caption || '';
  const extraDescription = description && description !== caption ? description : '';
  const remainder = [captionRemainder(story, presentation.label), extraDescription].filter(Boolean).join('\n\n');
  const shownCaption = remainder || story;
  const disclose = captionNeedsDisclosure(shownCaption);

  return (
    <aside className="ugc-x-inspector" aria-label="Content inspector">
      <div className="ugc-x-inspector-body" key={item.contentId}>
        <header>
          <p>Content inspector</p>
          <button type="button" aria-label="Close inspector" onClick={onClose}><LuX size={15} aria-hidden="true" /></button>
        </header>
        <FormatStrip item={item} />
        <h2>{presentation.label}</h2>
        {presentation.ai ? <p className="ugc-x-quiet">AI title from stored classification.</p> : null}
        {item.classification?.availability === 'present' ? (
          <p className="ugc-x-quiet" aria-label="Classification chips">
            Genre {item.classification.primaryGenre || 'unavailable'}
            {item.classification.detailedGenre ? ` · ${item.classification.detailedGenre}` : ''}
            {item.classification.status ? ` · ${item.classification.status}` : ''}
            {item.classification.reviewStatus ? ` · review ${item.classification.reviewStatus}` : ''}
          </p>
        ) : (
          <p className="ugc-x-quiet">Not classified.</p>
        )}
        <p className="ugc-x-identity">
          {item.creator?.id ? <Link to={`/ugc/admin/creators/${item.creator.id}`}>{creatorName}</Link> : <span>{creatorName}</span>}
          {handle ? <span>@{String(handle).replace(/^@/, '')}</span> : null}
        </p>
        <p className="ugc-x-published">
          {published?.full || 'Publication unavailable'}
          {length ? ` · ${length}` : ''}
        </p>
        <div className="ugc-x-metrics" aria-label="Observed performance">
          <div><MetricValue metric={item.likes} /><span>Likes</span></div>
          <div><MetricValue metric={item.comments} /><span>Comments</span></div>
          <div><MetricValue metric={item.views} /><span>Views</span></div>
        </div>
        {engagement ? (
          <div className="ugc-x-engage">
            <strong>{engagement.value}</strong>
            <span>
              <b>Engagement</b>
              <em>{engagement.basis} rate</em>
            </span>
          </div>
        ) : (
          <p className="ugc-x-quiet">No stored engagement rate for this item.</p>
        )}
        <dl className="ugc-x-facts">
          <div><dt>Ownership</dt><dd>{relationshipLabel(item.relationship)}</dd></div>
          <div><dt>Observed</dt><dd>{observed?.full || 'No observation'}</dd></div>
          {plays.kind === 'present' || plays.kind === 'zero' ? <div><dt>Plays</dt><dd><MetricValue metric={item.plays} /></dd></div> : null}
          <div><dt>Provider ID</dt><dd className="ugc-x-id" title={item.platformContentId || undefined} aria-label={item.platformContentId || 'Unavailable'}>{item.platformContentId ? compactId(item.platformContentId) : 'Unavailable'}</dd></div>
        </dl>
        {shownCaption ? (
          disclose ? (
            <details className="ugc-x-caption">
              <summary>
                <span>Caption</span>
                <em>{captionPreview(shownCaption)}</em>
              </summary>
              <p>{shownCaption}</p>
            </details>
          ) : (
            <div className="ugc-x-caption">
              <h3>Caption</h3>
              <p>{shownCaption}</p>
            </div>
          )
        ) : (
          <p className="ugc-x-quiet">No caption is stored.</p>
        )}
        <Link className="ugc-x-open" to={`/ugc/admin/content/${item.contentId}`}>Open content details <LuArrowUpRight size={14} aria-hidden="true" /></Link>
        <div className="ugc-x-secondary">
          {item.creator?.id ? <Link to={`/ugc/admin/creators/${item.creator.id}`}>View creator</Link> : null}
          {permalink ? <a href={permalink} target="_blank" rel="noreferrer">Public content</a> : null}
        </div>
      </div>
    </aside>
  );
}

function RowThumb({ item }) {
  const src = mediaSrc(item);
  const [broken, setBroken] = useState('');
  const photo = Boolean(src) && broken !== src;
  if (photo) return <img className="ugc-x-thumb" src={src} alt="" onError={() => setBroken(src)} />;
  return <span className={`ugc-x-thumb is-${artKind(item.format)}`} aria-hidden="true"><ThumbMark kind={artKind(item.format)} /></span>;
}

function FormatStrip({ item }) {
  const src = mediaSrc(item);
  const [broken, setBroken] = useState('');
  const photo = Boolean(src) && broken !== src;
  const kind = artKind(item.format);
  const titles = { reel: 'Instagram reel', video: 'YouTube video', carousel: 'Carousel', image: 'Image', unknown: 'Content' };
  if (photo) {
    return (
      <div className={`ugc-x-strip is-photo is-${kind}`}>
        <img src={src} alt="" onError={() => setBroken(src)} />
      </div>
    );
  }
  return (
    <div className={`ugc-x-strip is-${kind}`}>
      <div>
        <p>Format artwork</p>
        <strong>{titles[kind] || 'Content'}</strong>
        <em>Preview unavailable</em>
      </div>
      <StripMark kind={kind} />
    </div>
  );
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
      <circle cx="21" cy="20" r="9" fill="none" stroke="#7456B8" strokeWidth="0.8" />
      <circle cx="21" cy="20" r="5" fill="none" stroke="#161719" strokeWidth="0.7" opacity="0.45" />
      <path d="M19.5 17.2l5 2.8-5 2.8z" fill="#161719" />
    </svg>
  );
}

function StripMark({ kind }) {
  if (kind === 'video') {
    return (
      <svg viewBox="0 0 148 88" aria-hidden="true">
        <rect x="8" y="16" width="92" height="52" rx="6" fill="none" stroke="#8AA0B8" />
        <rect x="28" y="26" width="104" height="52" rx="6" fill="#F7F7F4" stroke="#161719" strokeWidth="1" />
        <path d="M72 44l14 8-14 8z" fill="#161719" />
      </svg>
    );
  }
  if (kind === 'carousel') {
    return (
      <svg viewBox="0 0 148 88" aria-hidden="true">
        <rect x="18" y="18" width="62" height="58" rx="4" fill="#EAE3F8" stroke="#161719" strokeWidth="0.8" transform="rotate(-8 49 47)" />
        <rect x="48" y="12" width="62" height="58" rx="4" fill="#fff" stroke="#161719" strokeWidth="0.8" transform="rotate(6 79 41)" />
      </svg>
    );
  }
  if (kind === 'image') {
    return (
      <svg viewBox="0 0 148 88" aria-hidden="true">
        <rect x="28" y="12" width="96" height="64" rx="4" fill="#fff" stroke="#161719" />
        <circle cx="52" cy="32" r="8" fill="#E5EBEF" />
        <path d="M28 76l28-28 16 14 14-16 38 30H28z" fill="#EAE3F8" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 148 88" aria-hidden="true">
      <circle cx="92" cy="44" r="30" fill="none" stroke="#7456B8" strokeWidth="1" />
      <circle cx="92" cy="44" r="20" fill="none" stroke="#7456B8" strokeWidth="1" opacity="0.7" />
      <circle cx="92" cy="44" r="10" fill="none" stroke="#161719" strokeWidth="0.8" opacity="0.4" />
      <rect x="118" y="14" width="14" height="20" rx="3" fill="none" stroke="#161719" strokeWidth="1" />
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
    <svg className="ugc-art ugc-art-reel" viewBox="0 0 360 460" aria-hidden="true">
      <rect width="360" height="460" fill="#EAE5FF" />
      <circle className="ring ring-a" cx="188" cy="168" r="108" fill="none" stroke="#AA93EA" strokeWidth="1.25" />
      <circle className="ring ring-b" cx="188" cy="168" r="74" fill="none" stroke="#AA93EA" strokeWidth="1.25" />
      <circle className="ring ring-c" cx="188" cy="168" r="40" fill="none" stroke="#18181B" strokeWidth="1" opacity="0.35" />
      <circle cx="292" cy="72" r="16" fill="none" stroke="#18181B" strokeWidth="1" opacity="0.28" />
      <rect x="36" y="52" width="10" height="10" fill="#18181B" opacity="0.22" />
      <path className="play" d="M176 150h0l28 18-28 18z" fill="#18181B" />
      <text x="28" y="418" fill="#18181B" fontFamily="Satoshi, sans-serif" fontSize="78" fontWeight="600" letterSpacing="-3">REEL</text>
    </svg>
  );
}

function VideoArt() {
  return (
    <svg className="ugc-art ugc-art-video" viewBox="0 0 640 400" aria-hidden="true">
      <rect width="640" height="400" fill="#E4EDFF" />
      <g className="frame frame-a">
        <rect x="56" y="48" width="360" height="210" rx="10" fill="none" stroke="#9EB7E4" strokeWidth="1.5" />
      </g>
      <g className="frame frame-b">
        <rect x="132" y="92" width="380" height="214" rx="10" fill="#F5F4F0" stroke="#18181B" strokeWidth="1" />
        <path className="play" d="M300 176l34 22-34 22z" fill="#18181B" />
      </g>
      <text x="36" y="360" fill="#18181B" fontFamily="Satoshi, sans-serif" fontSize="64" fontWeight="600" letterSpacing="-2">VIDEO</text>
    </svg>
  );
}

function CarouselArt() {
  return (
    <svg className="ugc-art ugc-art-carousel" viewBox="0 0 640 460" aria-hidden="true">
      <rect width="640" height="460" fill="#EAE9E5" />
      <g className="card card-a">
        <rect x="64" y="58" width="250" height="300" rx="8" fill="#EAE5FF" stroke="#18181B" strokeWidth="1" />
      </g>
      <g className="card card-b">
        <rect x="168" y="40" width="250" height="300" rx="8" fill="#FFFFFF" stroke="#18181B" strokeWidth="1" />
      </g>
      <g className="card card-c">
        <rect x="268" y="78" width="230" height="262" rx="8" fill="#F5F4F0" stroke="#AA93EA" strokeWidth="1.25" />
      </g>
      <text x="36" y="424" fill="#18181B" fontFamily="Satoshi, sans-serif" fontSize="42" fontWeight="600" letterSpacing="-1">CAROUSEL</text>
    </svg>
  );
}

function ImageArt() {
  return (
    <svg className="ugc-art ugc-art-image" viewBox="0 0 640 440" aria-hidden="true">
      <rect width="640" height="440" fill="#EAE9E5" />
      <rect x="48" y="40" width="360" height="260" rx="6" fill="none" stroke="#18181B" strokeWidth="1.25" />
      <rect x="68" y="60" width="320" height="220" fill="#FFFFFF" />
      <circle className="geo" cx="132" cy="118" r="22" fill="#E4EDFF" />
      <path className="geo" d="M68 280l92-96 52 54 58-70 118 112H68z" fill="#EAE5FF" />
      <rect x="444" y="78" width="72" height="72" fill="none" stroke="#18181B" strokeWidth="1" opacity="0.3" />
      <text x="48" y="390" fill="#18181B" fontFamily="Satoshi, sans-serif" fontSize="64" fontWeight="600" letterSpacing="-2">IMAGE</text>
    </svg>
  );
}

function UnknownArt() {
  return (
    <svg className="ugc-art ugc-art-unknown" viewBox="0 0 640 440" aria-hidden="true">
      <rect width="640" height="440" fill="#EAE9E5" />
      <circle cx="210" cy="160" r="70" fill="none" stroke="#18181B" strokeWidth="1.25" />
      <rect x="300" y="110" width="120" height="120" fill="none" stroke="#AA93EA" strokeWidth="1.25" />
      <text x="48" y="390" fill="#18181B" fontFamily="Satoshi, sans-serif" fontSize="52" fontWeight="600" letterSpacing="-1.5">CONTENT</text>
    </svg>
  );
}

function StreamArt({ kind }) {
  if (kind === 'video') {
    return (
      <svg className="ugc-art ugc-art-video" viewBox="0 0 52 68" aria-hidden="true">
        <rect width="52" height="68" fill="#E4EDFF" />
        <g className="frame frame-a"><rect x="6" y="8" width="28" height="18" rx="2" fill="none" stroke="#9EB7E4" /></g>
        <g className="frame frame-b"><rect x="14" y="16" width="30" height="20" rx="2" fill="#F5F4F0" stroke="#18181B" strokeWidth="0.75" /></g>
        <path className="play" d="M26 23l6 4-6 4z" fill="#18181B" />
        <text x="6" y="58" fill="#18181B" fontFamily="Satoshi, sans-serif" fontSize="9" fontWeight="600">VIDEO</text>
      </svg>
    );
  }
  if (kind === 'carousel') {
    return (
      <svg className="ugc-art ugc-art-carousel" viewBox="0 0 52 68" aria-hidden="true">
        <rect width="52" height="68" fill="#EAE9E5" />
        <g className="card card-a"><rect x="6" y="8" width="22" height="28" rx="2" fill="#EAE5FF" stroke="#18181B" strokeWidth="0.6" /></g>
        <g className="card card-b"><rect x="14" y="12" width="22" height="28" rx="2" fill="#FFFFFF" stroke="#18181B" strokeWidth="0.6" /></g>
        <g className="card card-c"><rect x="22" y="16" width="20" height="24" rx="2" fill="#F5F4F0" stroke="#AA93EA" strokeWidth="0.75" /></g>
        <text x="5" y="60" fill="#18181B" fontFamily="Satoshi, sans-serif" fontSize="7" fontWeight="600">CAROUSEL</text>
      </svg>
    );
  }
  if (kind === 'image') {
    return (
      <svg className="ugc-art ugc-art-image" viewBox="0 0 52 68" aria-hidden="true">
        <rect width="52" height="68" fill="#EAE9E5" />
        <rect x="8" y="8" width="32" height="24" fill="#FFFFFF" stroke="#18181B" strokeWidth="0.75" />
        <circle className="geo" cx="16" cy="16" r="3" fill="#E4EDFF" />
        <path className="geo" d="M8 32l8-8 6 5 6-7 12 10H8z" fill="#EAE5FF" />
        <text x="8" y="58" fill="#18181B" fontFamily="Satoshi, sans-serif" fontSize="9" fontWeight="600">IMAGE</text>
      </svg>
    );
  }
  if (kind === 'unknown') {
    return (
      <svg className="ugc-art" viewBox="0 0 52 68" aria-hidden="true">
        <rect width="52" height="68" fill="#EAE9E5" />
        <circle cx="20" cy="22" r="8" fill="none" stroke="#18181B" />
        <rect x="28" y="16" width="12" height="12" fill="none" stroke="#AA93EA" />
        <text x="6" y="58" fill="#18181B" fontFamily="Satoshi, sans-serif" fontSize="8" fontWeight="600">CONTENT</text>
      </svg>
    );
  }
  return (
    <svg className="ugc-art ugc-art-reel" viewBox="0 0 52 68" aria-hidden="true">
      <rect width="52" height="68" fill="#EAE5FF" />
      <circle className="ring ring-a" cx="26" cy="24" r="14" fill="none" stroke="#AA93EA" />
      <circle className="ring ring-b" cx="26" cy="24" r="8" fill="none" stroke="#18181B" opacity="0.35" />
      <path className="play" d="M24 20l7 4-7 4z" fill="#18181B" />
      <text x="8" y="58" fill="#18181B" fontFamily="Satoshi, sans-serif" fontSize="11" fontWeight="600">REEL</text>
    </svg>
  );
}

function MarkArt({ kind }) {
  const map = {
    reel: ['#EAE5FF', 'REEL'],
    video: ['#E4EDFF', 'VID'],
    carousel: ['#EAE9E5', 'CRL'],
    image: ['#EAE9E5', 'IMG'],
    unknown: ['#EAE9E5', '—'],
  };
  const [fill, label] = map[kind] || map.unknown;
  return (
    <svg className={`ugc-art ugc-art-${kind}`} viewBox="0 0 36 36" aria-hidden="true">
      <rect width="36" height="36" fill={fill} />
      {kind === 'reel' ? <circle className="ring ring-a" cx="18" cy="15" r="7" fill="none" stroke="#AA93EA" /> : null}
      {kind === 'video' ? <path className="play" d="M15 12l8 4-8 4z" fill="#18181B" /> : null}
      {kind === 'carousel' ? <rect className="card card-c" x="10" y="8" width="14" height="16" fill="none" stroke="#18181B" strokeWidth="0.75" /> : null}
      {kind === 'image' ? <circle className="geo" cx="14" cy="14" r="3" fill="#E4EDFF" /> : null}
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
      <button type="button" onClick={() => onChange({ sort })}>{label}</button>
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
  const permalink = item.permalink?.availability === 'present' ? safeUrl(item.permalink.value) : '';
  const [open, setOpen] = useState(false);
  const meta = [platformName(item.platform), formatLabel(item.format), genreChip(item), item.classification?.status].filter(Boolean);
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
            {permalink ? <a href={permalink} target="_blank" rel="noreferrer">Public content <LuArrowUpRight size={13} aria-hidden="true" /></a> : null}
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

function Pager({ page, onChange }) {
  const total = page.total || 0;
  const pageSize = page.pageSize || 10;
  const current = Number(page.page) || 1;
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const start = total === 0 ? 0 : (current - 1) * pageSize + 1;
  const end = Math.min(total, current * pageSize);
  return (
    <footer className="ugc-lib-foot">
      <p>{total === 0 ? '0 results' : `Showing ${formatNumber(start)}–${formatNumber(end)} of ${formatNumber(total)}`}</p>
      {total > 0 ? (
        <div>
          <button type="button" disabled={current <= 1} onClick={() => onChange({ page: String(current - 1) })}>Previous</button>
          <span>Page {current} of {pageCount}</span>
          <button type="button" disabled={current >= pageCount} onClick={() => onChange({ page: String(current + 1) })}>Next</button>
        </div>
      ) : null}
    </footer>
  );
}

function Details({ item, timezone, onClose }) {
  const presentation = contentLabel(item, timezone);
  const caption = textValue(item.caption);
  const title = textValue(item.title);
  const description = textValue(item.description);
  const permalink = item.permalink?.availability === 'present' ? safeUrl(item.permalink.value) : '';
  const published = stampParts(item.publishedAt, timezone);
  const observed = stampParts(item.observedAt, timezone);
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
  return (
    <div className="ugc-lib-drawer-root">
      <button type="button" className="ugc-lib-drawer-backdrop" tabIndex={-1} aria-label="Close details" onClick={onClose} />
      <aside ref={panelRef} className="ugc-lib-drawer is-detail" role="dialog" aria-modal="true" aria-labelledby="ugc-lib-detail-title">
        <header>
          <p><PlatformMark platform={item.platform} /> <span>{formatLabel(item.format)}</span></p>
          <button type="button" onClick={onClose}>Close</button>
        </header>
        <Artwork item={item} size="inspect" label={presentation.label} />
        <h2 id="ugc-lib-detail-title">{presentation.label}</h2>
        <Who item={item} timezone={timezone} />
        <Performance item={item} />
        <Engage item={item} />
        <hr className="ugc-lib-rule" />
        <h3>Caption</h3>
        <p className="ugc-lib-full">{story || caption || 'No caption is stored.'}</p>
        {extraTitle ? <p className="ugc-lib-full">{extraTitle}</p> : null}
        {description && description !== caption ? <p className="ugc-lib-full">{description}</p> : null}
        <h3>Record</h3>
        <dl className="ugc-lib-facts">
          <div><dt>Creator</dt><dd>{item.creator?.displayName || 'Unavailable'}</dd></div>
          <div><dt>Account</dt><dd>{handleText(item.account?.handle) || 'Unavailable'}</dd></div>
          <div><dt>Published</dt><dd>{published?.full || 'No observation'}</dd></div>
          <div><dt>Observed</dt><dd>{observed?.full || 'No observation'}</dd></div>
          <div><dt>Plays</dt><dd><MetricValue metric={item.plays} /></dd></div>
          <div><dt>Ownership</dt><dd>{relationshipLabel(item.relationship)}</dd></div>
          <div><dt>Provider content ID</dt><dd>{item.platformContentId || 'Unavailable'}</dd></div>
        </dl>
        <p className="ugc-lib-fine">A dash is unavailable, unsupported, or withheld. A shown zero is an observed zero. Engagement appears only when a stored rate is present.</p>
        <div className="ugc-lib-detail-links">
          {permalink ? <a href={permalink} target="_blank" rel="noreferrer">Public content <LuArrowUpRight size={14} aria-hidden="true" /></a> : null}
          <Link to={`/ugc/admin/content/${item.contentId}`}>Open the full content record</Link>
        </div>
      </aside>
    </div>
  );
}

function Methodology() {
  return (
    <section className="ugc-lib-method">
      <details>
        <summary>Data coverage & methodology</summary>
        <ul>
          <li>The library lists collected content. It is not the complete history of a platform account, and it is not a provider-reported lifetime total.</li>
          <li>Views and plays may be unavailable or unsupported. A dash keeps that state. A shown zero is an observed zero.</li>
          <li>Instagram engagement in this library is follower-based when that rate is stored. YouTube engagement is view-based when that rate is stored. The two rates use different denominators.</li>
          <li>Publication time and observation time are different events. The observation cutoff chooses which stored observation is used.</li>
          <li>Content format is not a semantic genre. An ownership difference does not by itself prove an official collaboration.</li>
          <li>Instagram, YouTube, and view counts in the summary describe the current page. Collected content is the total returned for the active filters.</li>
          <li>Stream order follows the active sort and page. It is not a separate recommendation or quality ranking. Format artwork is shown only when a stored preview is unavailable.</li>
        </ul>
      </details>
    </section>
  );
}
