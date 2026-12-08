import { useEffect, useMemo, useRef, useState } from 'react';
import {
  LuCalendar,
  LuChevronLeft,
  LuChevronRight,
  LuRotateCcw,
  LuSlidersHorizontal,
} from 'react-icons/lu';
import { dayKey, monthStart, shiftDay, shiftMonth, visibleDates } from '../../workspace/contentStudioDates';
import { shortDate } from '../genre/constants';

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
const FORMATS = ['image', 'carousel', 'video', 'reel'];

function formatLabel(format) {
  const label = String(format || '').replace(/[_-]+/g, ' ').trim();
  if (!label || label === 'unknown') return 'Unknown format';
  return label.charAt(0).toUpperCase() + label.slice(1);
}

function dateButtonLabel(from, to, timezone) {
  if (!from && !to) return 'All time';
  const start = from ? (shortDate(from, timezone) || from.slice(0, 10)) : '';
  const end = to ? (shortDate(to, timezone) || to.slice(0, 10)) : '';
  if (start && (!end || from.slice(0, 10) === to.slice(0, 10))) return start;
  return `${start || end} – ${end || start}`;
}

function secondaryCount(filters, genreVariant) {
  return (filters.platform ? 1 : 0)
    + (filters.format ? 1 : 0)
    + (genreVariant ? Number(filters.ownership !== 'associated') : Number(Boolean(filters.sort && filters.sort !== 'likes')))
    + (filters.observedAt ? 1 : 0)
    + (filters.timezone && filters.timezone !== 'Asia/Kolkata' ? 1 : 0);
}

export default function ProfileFilterBar({
  heading = 'Performance overview',
  subtitle = 'Stored observations across collected posts',
  filters,
  modified,
  onChange,
  onReset,
  variant = 'default',
}) {
  const genreVariant = variant === 'genre';
  const timezone = filters.timezone || 'Asia/Kolkata';
  const today = useMemo(() => dayKey(new Date(), timezone), [timezone]);

  const [calendarOpen, setCalendarOpen] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [rangeDraft, setRangeDraft] = useState(() => [filters.publishedFrom.slice(0, 10), filters.publishedTo.slice(0, 10)]);
  const [monthAnchor, setMonthAnchor] = useState(() => monthStart(filters.publishedFrom || filters.publishedTo || today));

  const calendarRef = useRef(null);
  const filtersRef = useRef(null);

  useEffect(() => {
    if (!calendarOpen && !filtersOpen) return undefined;
    function onPointer(event) {
      if (calendarOpen && calendarRef.current && !calendarRef.current.contains(event.target)) setCalendarOpen(false);
      if (filtersOpen && filtersRef.current && !filtersRef.current.contains(event.target)) setFiltersOpen(false);
    }
    function onKey(event) {
      if (event.key === 'Escape') {
        setCalendarOpen(false);
        setFiltersOpen(false);
      }
    }
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [calendarOpen, filtersOpen]);

  const activeMonthIndex = Number(monthAnchor.slice(5, 7)) - 1;
  const activeYear = Number(monthAnchor.slice(0, 4));
  const todayYear = Number(today.slice(0, 4));
  const yearOptions = useMemo(() => {
    const start = Math.min(2023, activeYear - 1);
    const end = Math.max(todayYear + 1, activeYear + 1);
    return Array.from({ length: end - start + 1 }, (_, i) => start + i);
  }, [activeYear, todayYear]);
  const dates = useMemo(() => visibleDates(monthAnchor, 'month'), [monthAnchor]);

  function openCalendar() {
    setRangeDraft([filters.publishedFrom.slice(0, 10), filters.publishedTo.slice(0, 10)]);
    setMonthAnchor(monthStart(filters.publishedFrom || filters.publishedTo || today));
    setCalendarOpen((v) => !v);
    setFiltersOpen(false);
  }

  function handleDayPick(date) {
    const [start, end] = rangeDraft;
    if (!start || (start && end)) {
      setRangeDraft([date, '']);
      return;
    }
    if (date < start) setRangeDraft([date, start]);
    else if (date === start) setRangeDraft([date, date]);
    else setRangeDraft([start, date]);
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
    setCalendarOpen(false);
    onChange({ publishedFrom: from, publishedTo: to });
  }

  function clearCalendar() {
    setRangeDraft(['', '']);
    setCalendarOpen(false);
    onChange({ publishedFrom: '', publishedTo: '' });
  }

  const inverted = filters.publishedFrom && filters.publishedTo && filters.publishedFrom > filters.publishedTo;
  const extraCount = secondaryCount(filters, genreVariant);
  const [draftStart, draftEnd] = rangeDraft;
  const effEnd = draftEnd || draftStart;

  return (
    <div className={`ugc-p3-perf-head${genreVariant ? ' is-genre' : ''}`}>
      <div className="ugc-p3-perf-title">
        <h2>{heading}</h2>
        <p>{subtitle}</p>
      </div>

      <div className="ugc-p3-perf-bar" role="region" aria-label="Analytics filters">
        {genreVariant ? null : (
          <label className="ugc-p3-inline-select">
            <span className="ugc-sr">Ownership</span>
            <select
              aria-label="Ownership"
              value={filters.ownership}
              onChange={(event) => onChange({ ownership: event.target.value })}
            >
              <option value="associated">All associated</option>
              <option value="owned">Owned</option>
              <option value="collaborator">Collaborator-associated</option>
            </select>
          </label>
        )}

        <div className="ugc-p3-popover-anchor" ref={calendarRef}>
          <button
            type="button"
            className={`ugc-p3-control-btn${(filters.publishedFrom || filters.publishedTo) ? ' is-active' : ''}`}
            aria-label="Date range"
            aria-expanded={calendarOpen}
            onClick={openCalendar}
          >
            <LuCalendar size={14} aria-hidden="true" />
            <span>{dateButtonLabel(filters.publishedFrom, filters.publishedTo, timezone)}</span>
          </button>

          {calendarOpen ? (
            <div className="ugc-p3-popover ugc-p3-cal-popover" role="dialog" aria-label="Publication date range">
              <div className="ugc-genre-cal-head">
                <button
                  type="button"
                  className="ugc-genre-cal-nav"
                  aria-label="Previous month"
                  onClick={() => setMonthAnchor(shiftMonth(monthAnchor, -1))}
                >
                  <LuChevronLeft size={15} />
                </button>
                <div className="ugc-genre-cal-selects">
                  <select
                    aria-label="Calendar month"
                    value={activeMonthIndex}
                    onChange={(e) => setMonthAnchor(`${activeYear}-${String(Number(e.target.value) + 1).padStart(2, '0')}-01`)}
                  >
                    {MONTHS.map((label, index) => (
                      <option key={label} value={index}>{label}</option>
                    ))}
                  </select>
                  <select
                    aria-label="Calendar year"
                    value={activeYear}
                    onChange={(e) => setMonthAnchor(`${e.target.value}-${String(activeMonthIndex + 1).padStart(2, '0')}-01`)}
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
                  onClick={() => setMonthAnchor(shiftMonth(monthAnchor, 1))}
                >
                  <LuChevronRight size={15} />
                </button>
              </div>

              <div className="ugc-genre-cal-presets">
                <button type="button" onClick={() => applyShortcut(0)}>Today</button>
                <button type="button" onClick={() => applyShortcut(6)}>Last 7 days</button>
                <button type="button" onClick={() => applyShortcut(29)}>Last 30 days</button>
                <button type="button" onClick={() => applyShortcut(89)}>Last 90 days</button>
              </div>

              <div className="ugc-genre-cal-weekdays">
                {WEEKDAYS.map((day) => <span key={day}>{day}</span>)}
              </div>

              <div className="ugc-genre-cal-grid">
                {dates.map((date) => {
                  const inMonth = date.slice(0, 7) === monthAnchor.slice(0, 7);
                  const isStart = Boolean(draftStart && date === draftStart);
                  const isEnd = Boolean(effEnd && date === effEnd);
                  const inRange = Boolean(draftStart && effEnd && date >= draftStart && date <= effEnd);
                  const isToday = date === today;
                  const cls = [
                    'ugc-genre-cal-day',
                    !inMonth ? 'is-muted' : '',
                    inRange ? 'in-range' : '',
                    isStart || isEnd ? 'is-edge' : '',
                    isToday ? 'is-today' : '',
                  ].filter(Boolean).join(' ');
                  return (
                    <button
                      key={date}
                      type="button"
                      className={cls}
                      data-date={date}
                      onClick={() => handleDayPick(date)}
                    >
                      {Number(date.slice(8, 10))}
                    </button>
                  );
                })}
              </div>

              <div className="ugc-genre-cal-foot">
                <span className="ugc-genre-cal-hint">
                  {draftStart ? dateButtonLabel(draftStart, effEnd, timezone) : `Publication date (${timezone})`}
                </span>
                <div className="ugc-genre-cal-actions">
                  <button type="button" className="ugc-p3-control-btn is-sm" onClick={clearCalendar}>Clear</button>
                  <button type="button" className="ugc-p3-control-btn is-sm is-accent" onClick={applyCalendar}>Apply</button>
                </div>
              </div>
            </div>
          ) : null}
        </div>

        <div className="ugc-p3-popover-anchor" ref={filtersRef}>
          <button
            type="button"
            className={`ugc-p3-control-btn${extraCount ? ' is-active' : ''}`}
            aria-expanded={filtersOpen}
            onClick={() => {
              setFiltersOpen((v) => !v);
              setCalendarOpen(false);
            }}
          >
            <LuSlidersHorizontal size={14} aria-hidden="true" />
            <span>Filters{extraCount ? ` (${extraCount})` : ''}</span>
          </button>

          {filtersOpen ? (
            <div className="ugc-p3-popover ugc-p3-filters-popover" role="dialog" aria-label="More filters">
              <div className="ugc-p3-filters-grid">
                {genreVariant ? (
                  <label>
                    <span>Ownership</span>
                    <select
                      aria-label="Ownership"
                      value={filters.ownership}
                      onChange={(event) => onChange({ ownership: event.target.value })}
                    >
                      <option value="associated">All associated</option>
                      <option value="owned">Owned</option>
                      <option value="collaborator">Collaborator-associated</option>
                    </select>
                  </label>
                ) : null}
                <label>
                  <span>Platform</span>
                  <select
                    aria-label="Platform"
                    value={filters.platform}
                    onChange={(event) => onChange({ platform: event.target.value })}
                  >
                    <option value="">All platforms</option>
                    <option value="instagram">Instagram</option>
                    <option value="youtube">YouTube</option>
                  </select>
                </label>

                <label>
                  <span>Format</span>
                  <select
                    aria-label="Format"
                    value={filters.format}
                    onChange={(event) => onChange({ format: event.target.value })}
                  >
                    <option value="">All formats</option>
                    {FORMATS.map((fmt) => <option key={fmt} value={fmt}>{formatLabel(fmt)}</option>)}
                  </select>
                </label>

                {!genreVariant && (
                  <label>
                    <span>Sort</span>
                    <select
                      aria-label="Sort"
                      value={filters.sort}
                      onChange={(event) => onChange({ sort: event.target.value })}
                    >
                      <option value="likes">Likes</option>
                      <option value="comments">Comments</option>
                      <option value="views">Views</option>
                      <option value="publishedAt">Publication date</option>
                    </select>
                  </label>
                )}

                <label>
                  <span>Observation cutoff</span>
                  <input
                    aria-label="Observation cutoff"
                    type="date"
                    value={filters.observedAt.slice(0, 10)}
                    onChange={(event) => onChange({ observedAt: event.target.value })}
                  />
                </label>

                {!genreVariant && (
                  <label>
                    <span>Timezone</span>
                    <input
                      aria-label="Timezone"
                      value={filters.timezone}
                      onChange={(event) => onChange({ timezone: event.target.value })}
                    />
                  </label>
                )}
              </div>
              <div className="ugc-p3-filters-foot">
                <span className="ugc-p3-zone">Zone · {timezone}</span>
                {modified ? (
                  <button
                    type="button"
                    className="ugc-p3-control-btn is-sm"
                    onClick={() => { setFiltersOpen(false); onReset(); }}
                  >
                    <LuRotateCcw size={12} aria-hidden="true" />
                    <span>Reset</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    className="ugc-p3-control-btn is-sm"
                    onClick={() => setFiltersOpen(false)}
                  >
                    Done
                  </button>
                )}
              </div>
            </div>
          ) : null}
        </div>

        {modified ? (
          <button
            type="button"
            className="ugc-p3-control-btn is-ghost"
            onClick={onReset}
            title="Reset filters"
          >
            <LuRotateCcw size={13} aria-hidden="true" />
            <span>Reset</span>
          </button>
        ) : null}
      </div>

      {inverted ? (
        <p className="ugc-p3-warn" role="alert">The start date is after the end date.</p>
      ) : null}
    </div>
  );
}
