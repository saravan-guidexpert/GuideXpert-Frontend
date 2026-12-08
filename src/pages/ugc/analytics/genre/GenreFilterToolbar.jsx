import { useEffect, useMemo, useRef, useState } from 'react';
import {
  LuCalendar,
  LuChevronLeft,
  LuChevronRight,
  LuRotateCcw,
  LuSlidersHorizontal,
  LuX,
} from 'react-icons/lu';
import { dayKey, monthStart, shiftDay, shiftMonth, visibleDates } from '../../workspace/contentStudioDates';
import { ADVANCED_FILTER_KEYS, EMPTY_FILTERS, genreName, normalizeFilters, shortDate } from './constants';

const CATEGORY_PREFIX = 'youtube:';
const UNCATEGORIZED = 'Category unavailable';

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const STATUS_OPTIONS = [
  ['classified', 'Classified'],
  ['review_required', 'Review required'],
  ['pending', 'Queued'],
  ['unclassified', 'Unclassified'],
  ['failed', 'Failed'],
];

function advancedCount(filters) {
  return ADVANCED_FILTER_KEYS.reduce((sum, key) => sum + (filters[key] ? 1 : 0), 0);
}

function anyActive(filters) {
  return Object.values(filters || {}).some((value) => Boolean(String(value || '').trim()));
}

function dateButtonLabel(from, to, timezone) {
  if (!from && !to) return 'All time';
  if (from && (!to || from === to)) return shortDate(from, timezone) || from;
  return `${shortDate(from || to, timezone) || from} – ${shortDate(to || from, timezone) || to}`;
}

function chipsFrom(filters, creators, taxonomy, timezone) {
  const chips = [];
  if (filters.publishedFrom || filters.publishedTo) {
    chips.push({ id: 'dates', label: `Published: ${dateButtonLabel(filters.publishedFrom, filters.publishedTo, timezone)}` });
  }
  if (filters.creatorId) {
    const label = creators.find((row) => row.id === filters.creatorId)?.label || filters.creatorId;
    chips.push({ id: 'creatorId', label: `Creator: ${label}` });
  }
  if (filters.platform) {
    chips.push({ id: 'platform', label: filters.platform === 'youtube' ? 'YouTube' : 'Instagram' });
  }
  if (filters.officialCategory) chips.push({ id: 'officialCategory', label: `YouTube category: ${filters.officialCategory}` });
  if (filters.genre) {
    chips.push({ id: 'genre', label: `Genre: ${genreName(taxonomy, filters.genre) || filters.genre}` });
  }
  if (filters.status) {
    const statusLabel = STATUS_OPTIONS.find(([key]) => key === filters.status)?.[1] || filters.status.replaceAll('_', ' ');
    chips.push({ id: 'status', label: `Status: ${statusLabel}` });
  }
  if (filters.keyword) chips.push({ id: 'keyword', label: `Keyword: ${filters.keyword}` });
  if (filters.evidenceLevel) chips.push({ id: 'evidenceLevel', label: `Evidence: ${filters.evidenceLevel.replaceAll('_', ' ')}` });
  if (filters.dominantGenre) chips.push({ id: 'dominantGenre', label: `Dominant: ${filters.dominantGenre}` });
  if (filters.secondaryGenre) chips.push({ id: 'secondaryGenre', label: `Secondary: ${filters.secondaryGenre}` });
  if (filters.topic) chips.push({ id: 'topic', label: `Topic: ${filters.topic}` });
  if (filters.contentFormat) chips.push({ id: 'contentFormat', label: `Format: ${filters.contentFormat}` });
  if (filters.language) chips.push({ id: 'language', label: `Language: ${filters.language}` });
  if (filters.contentIntent) chips.push({ id: 'contentIntent', label: `Intent: ${filters.contentIntent}` });
  if (filters.followerMin || filters.followerMax) {
    chips.push({ id: 'followers', label: `Followers ${filters.followerMin || '0'}–${filters.followerMax || '∞'}` });
  }
  if (filters.engagementMin) chips.push({ id: 'engagementMin', label: `Engagement ≥ ${filters.engagementMin}` });
  if (filters.coverageMin) chips.push({ id: 'coverageMin', label: `Coverage ≥ ${filters.coverageMin}` });
  if (filters.freshnessHours) chips.push({ id: 'freshnessHours', label: `Freshness ${filters.freshnessHours}h` });
  return chips;
}

export default function GenreFilterToolbar({
  filters,
  creators,
  taxonomy,
  youtubeCategories,
  timezone = 'Asia/Kolkata',
  onApply,
  onReset,
}) {
  const [draft, setDraft] = useState(filters);
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);

  const today = useMemo(() => dayKey(new Date(), timezone), [timezone]);
  const [rangeDraft, setRangeDraft] = useState(() => [filters.publishedFrom || '', filters.publishedTo || '']);
  const [monthAnchor, setMonthAnchor] = useState(() => monthStart(filters.publishedFrom || filters.publishedTo || today));

  const calendarRef = useRef(null);
  const moreRef = useRef(null);

  useEffect(() => {
    if (!calendarOpen && !moreOpen) return undefined;
    function onPointer(event) {
      if (calendarOpen && calendarRef.current && !calendarRef.current.contains(event.target)) {
        setCalendarOpen(false);
      }
      if (moreOpen && moreRef.current && !moreRef.current.contains(event.target)) {
        setMoreOpen(false);
      }
    }
    function onKey(event) {
      if (event.key === 'Escape') {
        setCalendarOpen(false);
        setMoreOpen(false);
      }
    }
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [calendarOpen, moreOpen]);

  const extraCount = advancedCount(draft);
  const hasFilters = anyActive(filters) || anyActive(draft);
  const chips = useMemo(() => chipsFrom(filters, creators || [], taxonomy || [], timezone), [filters, creators, taxonomy, timezone]);

  const activeMonthIndex = Number(monthAnchor.slice(5, 7)) - 1;
  const activeYear = Number(monthAnchor.slice(0, 4));
  const todayYear = Number(today.slice(0, 4));
  const yearOptions = useMemo(() => {
    const start = Math.min(2023, activeYear - 1);
    const end = Math.max(todayYear + 1, activeYear + 1);
    return Array.from({ length: end - start + 1 }, (_, i) => start + i);
  }, [activeYear, todayYear]);

  const dates = useMemo(() => visibleDates(monthAnchor, 'month'), [monthAnchor]);

  function patch(next) {
    setDraft((current) => normalizeFilters({ ...current, ...next }));
  }

  const youtubeOnly = draft.platform === 'youtube' || Boolean(draft.officialCategory);
  // The applied category stays listed even if the latest response no longer carries it.
  const categoryNames = [...new Set([...(youtubeCategories || []), draft.officialCategory, UNCATEGORIZED].filter(Boolean))];
  const categoryOptions = categoryNames.map((name) => (
    <option key={name} value={`${CATEGORY_PREFIX}${name}`}>{name}</option>
  ));
  const genreOptions = (taxonomy || []).map((genre) => (
    <option key={genre.id} value={genre.id}>{genre.name}</option>
  ));

  function pickGenre(value) {
    if (value.startsWith(CATEGORY_PREFIX)) patch({ officialCategory: value.slice(CATEGORY_PREFIX.length), genre: '' });
    else patch({ genre: value, officialCategory: '' });
  }

  function submit(event) {
    if (event) event.preventDefault();
    setMoreOpen(false);
    setCalendarOpen(false);
    onApply(draft);
  }

  function handleDayPick(date) {
    const [start, end] = rangeDraft;
    if (!start || (start && end)) {
      setRangeDraft([date, '']);
      return;
    }
    if (date < start) {
      setRangeDraft([date, start]);
    } else if (date === start) {
      setRangeDraft([date, date]);
    } else {
      setRangeDraft([start, date]);
    }
  }

  function applyShortcut(daysBack) {
    const end = today;
    const start = daysBack === 0 ? today : shiftDay(today, -daysBack);
    setRangeDraft([start, end]);
    setMonthAnchor(monthStart(start));
  }

  function applyCalendar() {
    const [start, end] = rangeDraft;
    const from = start || '';
    const to = end || start || '';
    const next = { ...draft, publishedFrom: from, publishedTo: to };
    setDraft(next);
    setCalendarOpen(false);
    onApply(next);
  }

  function clearCalendar() {
    setRangeDraft(['', '']);
    const next = { ...draft, publishedFrom: '', publishedTo: '' };
    setDraft(next);
    if (filters.publishedFrom || filters.publishedTo) {
      onApply(next);
    }
  }

  function clearChip(id) {
    const next = { ...filters };
    if (id === 'dates') {
      next.publishedFrom = '';
      next.publishedTo = '';
    } else if (id === 'followers') {
      next.followerMin = '';
      next.followerMax = '';
    } else {
      next[id] = '';
    }
    onApply(next);
  }

  const [selStart, selEnd] = rangeDraft;
  const effectiveEnd = selEnd || selStart;
  const dateDisplay = dateButtonLabel(draft.publishedFrom, draft.publishedTo, timezone);
  const dateHasValue = Boolean(draft.publishedFrom || draft.publishedTo);

  return (
    <section className="ugc-genre-filterbar" aria-label="Genre filters">
      <form onSubmit={submit}>
        <div className="ugc-genre-toolbar-row">
          <div className="ugc-genre-pop" ref={calendarRef}>
            <button
              type="button"
              className={`ugc-genre-date-trigger${dateHasValue ? ' is-active' : ''}`}
              aria-label="Date range"
              aria-expanded={calendarOpen}
              aria-controls="ugc-genre-calendar-popover"
              onClick={() => {
                setCalendarOpen((open) => !open);
                setMoreOpen(false);
              }}
            >
              <LuCalendar size={14} aria-hidden="true" />
              <span>{dateDisplay}</span>
            </button>

            {calendarOpen ? (
              <div
                id="ugc-genre-calendar-popover"
                className="ugc-genre-cal-pop"
                role="dialog"
                aria-label="Publication date range"
              >
                <div className="ugc-genre-cal-shortcuts" role="group" aria-label="Quick date shortcuts">
                  <button type="button" onClick={() => applyShortcut(0)}>Today</button>
                  <button type="button" onClick={() => applyShortcut(6)}>Last 7 days</button>
                  <button type="button" onClick={() => applyShortcut(29)}>Last 30 days</button>
                </div>

                <div className="ugc-genre-cal-head">
                  <button
                    type="button"
                    className="ugc-genre-cal-nav"
                    aria-label="Previous month"
                    onClick={() => setMonthAnchor((current) => shiftMonth(current, -1))}
                  >
                    <LuChevronLeft size={15} aria-hidden="true" />
                  </button>

                  <div className="ugc-genre-cal-jump">
                    <select
                      aria-label="Calendar month"
                      value={activeMonthIndex}
                      onChange={(event) => {
                        const m = String(Number(event.target.value) + 1).padStart(2, '0');
                        setMonthAnchor(`${activeYear}-${m}-01`);
                      }}
                    >
                      {MONTHS.map((name, idx) => (
                        <option key={name} value={idx}>{name}</option>
                      ))}
                    </select>
                    <select
                      aria-label="Calendar year"
                      value={activeYear}
                      onChange={(event) => {
                        const m = String(activeMonthIndex + 1).padStart(2, '0');
                        setMonthAnchor(`${event.target.value}-${m}-01`);
                      }}
                    >
                      {yearOptions.map((y) => (
                        <option key={y} value={y}>{y}</option>
                      ))}
                    </select>
                  </div>

                  <button
                    type="button"
                    className="ugc-genre-cal-nav"
                    aria-label="Next month"
                    onClick={() => setMonthAnchor((current) => shiftMonth(current, 1))}
                  >
                    <LuChevronRight size={15} aria-hidden="true" />
                  </button>
                </div>

                <div className="ugc-genre-cal-weekdays" aria-hidden="true">
                  {WEEKDAYS.map((day) => <span key={day}>{day}</span>)}
                </div>

                <div className="ugc-genre-cal-grid">
                  {dates.map((date) => {
                    const outside = date.slice(0, 7) !== monthAnchor.slice(0, 7);
                    const isStart = Boolean(selStart && date === selStart);
                    const isEnd = Boolean(effectiveEnd && date === effectiveEnd);
                    const isEdge = isStart || isEnd;
                    const inRange = Boolean(selStart && effectiveEnd && date > selStart && date < effectiveEnd);
                    const isToday = date === today;
                    const cls = [
                      'ugc-genre-cal-day',
                      outside ? 'is-outside' : '',
                      isToday ? 'is-today' : '',
                      inRange ? 'is-in-range' : '',
                      isEdge ? 'is-edge' : '',
                      isStart && effectiveEnd && effectiveEnd !== selStart ? 'is-range-start' : '',
                      isEnd && selStart && effectiveEnd !== selStart ? 'is-range-end' : '',
                    ].filter(Boolean).join(' ');

                    return (
                      <button
                        key={date}
                        type="button"
                        data-date={date}
                        className={cls}
                        aria-label={shortDate(date, timezone) || date}
                        aria-pressed={isEdge || inRange}
                        onClick={() => handleDayPick(date)}
                      >
                        {Number(date.slice(-2))}
                      </button>
                    );
                  })}
                </div>

                <div className="ugc-genre-cal-foot">
                  <span className="ugc-genre-cal-hint">
                    {selStart
                      ? (selEnd && selEnd !== selStart
                        ? `${shortDate(selStart, timezone)} – ${shortDate(selEnd, timezone)}`
                        : shortDate(selStart, timezone))
                      : 'Publication dates'}
                  </span>
                  <div>
                    <button type="button" className="ugc-genre-cal-clear" onClick={clearCalendar}>
                      Clear
                    </button>
                    <button type="button" className="ugc-genre-cal-apply" onClick={applyCalendar}>
                      Apply
                    </button>
                  </div>
                </div>
              </div>
            ) : null}
          </div>

          <select
            className="ugc-genre-control-select"
            aria-label="Creator"
            name="creatorId"
            value={draft.creatorId}
            onChange={(event) => patch({ creatorId: event.target.value })}
          >
            <option value="">All creators</option>
            {(creators || []).map((creator) => (
              <option key={creator.id} value={creator.id}>{creator.label}</option>
            ))}
          </select>

          <select
            className="ugc-genre-control-select"
            aria-label="Platform"
            name="platform"
            value={draft.platform}
            onChange={(event) => patch({ platform: event.target.value })}
          >
            <option value="">All platforms</option>
            <option value="instagram">Instagram</option>
            <option value="youtube">YouTube</option>
          </select>

          <select
            className="ugc-genre-control-select"
            aria-label={draft.platform === 'youtube' ? 'YouTube category' : 'Genre'}
            name="genre"
            value={draft.officialCategory ? `${CATEGORY_PREFIX}${draft.officialCategory}` : draft.genre}
            onChange={(event) => pickGenre(event.target.value)}
          >
            {draft.platform === 'youtube' ? (
              <>
                <option value="">All categories</option>
                {categoryOptions}
              </>
            ) : draft.platform === 'instagram' ? (
              <>
                <option value="">All genres</option>
                {genreOptions}
              </>
            ) : (
              <>
                <option value="">All genres and categories</option>
                <optgroup label="Instagram genres">{genreOptions}</optgroup>
                <optgroup label="YouTube categories">{categoryOptions}</optgroup>
              </>
            )}
          </select>

          {youtubeOnly ? null : <select
            className="ugc-genre-control-select"
            aria-label="Classification status"
            name="status"
            value={draft.status}
            onChange={(event) => patch({ status: event.target.value })}
          >
            <option value="">All statuses</option>
            {STATUS_OPTIONS.map(([key, label]) => (
              <option key={key} value={key}>{label}</option>
            ))}
          </select>}

          <div className="ugc-genre-pop" ref={moreRef}>
            <button
              type="button"
              className={`ugc-genre-btn${extraCount ? ' is-accent-tint' : ''}`}
              aria-expanded={moreOpen}
              aria-controls="ugc-genre-more-filters"
              onClick={() => {
                setMoreOpen((open) => !open);
                setCalendarOpen(false);
              }}
            >
              <LuSlidersHorizontal size={14} aria-hidden="true" />
              <span>More filters{extraCount ? ` (${extraCount})` : ''}</span>
            </button>

            {moreOpen ? (
              <div id="ugc-genre-more-filters" className="ugc-genre-pop-panel ugc-genre-filters" role="dialog" aria-label="Advanced filters">
                <div className="ugc-genre-pop-head">
                  <strong>More filters</strong>
                  <button type="button" className="ugc-genre-btn is-ghost" onClick={() => setMoreOpen(false)}>Close</button>
                </div>

                <div className="ugc-genre-filter-grid">
                  <label className="ugc-genre-field">
                    <span>Keyword</span>
                    <input
                      aria-label="Keyword"
                      placeholder="Topic or keyword"
                      value={draft.keyword}
                      onChange={(event) => patch({ keyword: event.target.value })}
                    />
                  </label>
                  {youtubeOnly ? null : (
                    <label className="ugc-genre-field">
                      <span>Evidence level</span>
                      <select aria-label="Evidence level" value={draft.evidenceLevel} onChange={(event) => patch({ evidenceLevel: event.target.value })}>
                        <option value="">Any evidence</option>
                        <option value="metadata_only">Metadata only</option>
                        <option value="visual">Visual</option>
                        <option value="audio_text">Audio text</option>
                        <option value="multimodal">Multimodal</option>
                      </select>
                    </label>
                  )}
                  {youtubeOnly ? null : (
                    <label className="ugc-genre-field">
                      <span>Dominant genre</span>
                      <input aria-label="Dominant genre" value={draft.dominantGenre} onChange={(event) => patch({ dominantGenre: event.target.value })} />
                    </label>
                  )}
                  {youtubeOnly ? null : (
                    <label className="ugc-genre-field">
                      <span>Secondary genre</span>
                      <input aria-label="Secondary genre" value={draft.secondaryGenre} onChange={(event) => patch({ secondaryGenre: event.target.value })} />
                    </label>
                  )}
                  <label className="ugc-genre-field">
                    <span>Topic</span>
                    <input aria-label="Topic" value={draft.topic} onChange={(event) => patch({ topic: event.target.value })} />
                  </label>
                  <label className="ugc-genre-field">
                    <span>Content format</span>
                    <input aria-label="Content format" value={draft.contentFormat} onChange={(event) => patch({ contentFormat: event.target.value })} />
                  </label>
                  {youtubeOnly ? null : (
                    <label className="ugc-genre-field">
                      <span>Language</span>
                      <input aria-label="Language" value={draft.language} onChange={(event) => patch({ language: event.target.value })} />
                    </label>
                  )}
                  {youtubeOnly ? null : (
                    <label className="ugc-genre-field">
                      <span>Content intent</span>
                      <select aria-label="Content intent" value={draft.contentIntent} onChange={(event) => patch({ contentIntent: event.target.value })}>
                        <option value="">Any</option>
                        <option value="educational">educational</option>
                        <option value="entertainment">entertainment</option>
                        <option value="informational">informational</option>
                        <option value="mixed">mixed</option>
                        <option value="unknown">unknown</option>
                      </select>
                    </label>
                  )}
                  {youtubeOnly ? null : (
                    <label className="ugc-genre-field">
                      <span>Minimum followers</span>
                      <input aria-label="Minimum followers" value={draft.followerMin} onChange={(event) => patch({ followerMin: event.target.value })} />
                    </label>
                  )}
                  {youtubeOnly ? null : (
                    <label className="ugc-genre-field">
                      <span>Maximum followers</span>
                      <input aria-label="Maximum followers" value={draft.followerMax} onChange={(event) => patch({ followerMax: event.target.value })} />
                    </label>
                  )}
                  {youtubeOnly ? null : (
                    <label className="ugc-genre-field">
                      <span>Minimum engagement</span>
                      <input aria-label="Minimum engagement" value={draft.engagementMin} onChange={(event) => patch({ engagementMin: event.target.value })} />
                    </label>
                  )}
                  {youtubeOnly ? null : (
                    <label className="ugc-genre-field">
                      <span>Minimum coverage</span>
                      <input aria-label="Minimum coverage" value={draft.coverageMin} onChange={(event) => patch({ coverageMin: event.target.value })} />
                    </label>
                  )}
                  {youtubeOnly ? null : (
                    <label className="ugc-genre-field">
                      <span>Freshness hours</span>
                      <input aria-label="Freshness hours" value={draft.freshnessHours} onChange={(event) => patch({ freshnessHours: event.target.value })} />
                    </label>
                  )}
                </div>

                <div className="ugc-genre-pop-actions">
                  <button
                    type="button"
                    className="ugc-genre-btn"
                    onClick={() => {
                      setDraft({ ...EMPTY_FILTERS });
                      setRangeDraft(['', '']);
                      onReset();
                      setMoreOpen(false);
                    }}
                  >
                    Reset
                  </button>
                  <button type="submit" className="ugc-genre-btn is-accent">Apply filters</button>
                </div>
              </div>
            ) : null}
          </div>

          <div className="ugc-genre-toolbar-actions">
            <button type="submit" className="ugc-genre-btn is-accent">
              Apply filters
            </button>
            <button
              type="button"
              className="ugc-genre-btn is-reset"
              disabled={!hasFilters}
              onClick={() => {
                setDraft({ ...EMPTY_FILTERS });
                setRangeDraft(['', '']);
                setCalendarOpen(false);
                setMoreOpen(false);
                onReset();
              }}
            >
              <LuRotateCcw size={13} aria-hidden="true" />
              <span>Reset</span>
            </button>
          </div>
        </div>
      </form>

      {chips.length ? (
        <ul className="ugc-genre-chips" aria-label="Active filters">
          {chips.map((chip) => (
            <li key={chip.id}>
              <button type="button" onClick={() => clearChip(chip.id)}>
                <span>{chip.label}</span>
                <LuX size={12} aria-hidden="true" />
                <span className="ugc-sr">Remove filter</span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}
