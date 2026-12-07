import { useState } from 'react';
import {
  LuCalendar,
  LuChevronLeft,
  LuChevronRight,
  LuInfo,
  LuLayers,
  LuRefreshCw,
  LuTag,
} from 'react-icons/lu';
import { formatNumber, formatTimestamp } from '../analytics/format';
import { monthStart, shiftDay, shiftMonth, visibleDates } from './contentStudioDates';
import './contentPublishingCalendar.css';

const MODES = [
  { key: 'published', label: 'Published', icon: LuCalendar, hint: 'Grouped by original publication timestamp' },
  { key: 'collected', label: 'Collected', icon: LuLayers, hint: 'Grouped by first stored collection timestamp' },
  { key: 'updated', label: 'Updated', icon: LuRefreshCw, hint: 'Grouped by qualifying metric observation timestamp' },
  { key: 'classified', label: 'Classified', icon: LuTag, hint: 'Grouped by stored genre classification timestamp' },
];

const MODE_LABELS = Object.fromEntries(MODES.map((m) => [m.key, m.label]));

const ACTIVITY_TABS = [
  { key: 'published', label: 'New publications' },
  { key: 'collected', label: 'Newly collected' },
  { key: 'updated', label: 'Metrics updated' },
  { key: 'classified', label: 'Newly classified' },
  { key: 'awaiting', label: 'Awaiting classification' },
];

const WINDOWS = {
  today: 'Today',
  yesterday: 'Yesterday',
  '24h': 'Last 24 hours · rolling',
  '7': 'Last 7 calendar days',
  '30': 'Last 30 calendar days',
  custom: 'Custom dates',
};

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const monthTitle = new Intl.DateTimeFormat('en', { timeZone: 'UTC', month: 'long', year: 'numeric' });
const dateTitle = new Intl.DateTimeFormat('en', { timeZone: 'UTC', dateStyle: 'full' });

function modeCountUnit(mode, count) {
  if (mode === 'updated') return count === 1 ? 'update' : 'updates';
  if (mode === 'classified') return count === 1 ? 'classified' : 'classified';
  return count === 1 ? 'post' : 'posts';
}

export function ContentActivity({ filters, onChange, totals, loading, onRefresh, refreshed }) {
  const youtubeScoped = filters.platform === 'youtube';
  const summaryNote = youtubeScoped
    ? 'YouTube activity breakdowns are approval-gated.'
    : `Activity counts cover Instagram. ${totals ? `${formatNumber(totals.creators || 0)} creators published in this window.` : 'Monitor newly published, collected and updated content.'}`;

  return (
    <section className="cs-activity" aria-label="Recent content activity">
      <div className="cs-activity-main">
        <div className="cs-activity-copy">
          <div className="cs-activity-title-row">
            <h2>Recent activity</h2>
            <p className="cs-activity-sub">
              {summaryNote}
              {refreshed ? <> · Refreshed {formatTimestamp(refreshed, filters.timezone)}</> : null}
            </p>
          </div>
          <div className="cs-activity-tabs" role="group" aria-label="Activity filters">
            <button
              type="button"
              className={!filters.activity ? 'is-active' : ''}
              aria-pressed={!filters.activity}
              onClick={() => onChange({ activity: '' })}
            >
              All content
            </button>
            {ACTIVITY_TABS.map(({ key, label }) => {
              const count = totals && !youtubeScoped ? totals[key] : null;
              const active = filters.activity === key;
              return (
                <button
                  key={key}
                  type="button"
                  className={active ? 'is-active' : ''}
                  aria-pressed={active}
                  disabled={youtubeScoped}
                  onClick={() => onChange({ activity: key })}
                >
                  <span>{label}</span>
                  {count != null ? <strong>{formatNumber(count)}</strong> : null}
                </button>
              );
            })}
          </div>
        </div>

        <div className="cs-activity-controls">
          <label className="cs-activity-window">
            <span className="ugc-sr">Activity window</span>
            <select
              aria-label="Activity window"
              value={filters.activityWindow || 'today'}
              onChange={(event) => onChange({ activityWindow: event.target.value })}
            >
              {Object.entries(WINDOWS).map(([key, label]) => (
                <option key={key} value={key}>{label}</option>
              ))}
            </select>
          </label>
          <button
            className={`cs-refresh-btn${loading ? ' is-loading' : ''}`}
            type="button"
            disabled={loading}
            onClick={onRefresh}
            title="Reload stored content intelligence (no provider or model calls)"
          >
            <LuRefreshCw size={14} aria-hidden="true" />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {filters.activityWindow === 'custom' ? (
        <form
          className="cs-window"
          onSubmit={(event) => {
            event.preventDefault();
            const fields = new FormData(event.currentTarget);
            if (fields.get('from') <= fields.get('to')) {
              onChange({ activityStart: fields.get('from'), activityEnd: fields.get('to') });
            } else {
              event.currentTarget.elements.to.setCustomValidity('Choose a date on or after the start.');
              event.currentTarget.elements.to.reportValidity();
            }
          }}
        >
          <label>
            <span>Activity from</span>
            <input
              type="date"
              name="from"
              defaultValue={filters.activityStart}
              required
              onChange={(event) => event.currentTarget.form.elements.to.setCustomValidity('')}
            />
          </label>
          <label>
            <span>Activity through</span>
            <input
              type="date"
              name="to"
              defaultValue={filters.activityEnd}
              required
              onChange={(event) => {
                const start = event.currentTarget.form.elements.from.value;
                event.currentTarget.setCustomValidity(start && event.currentTarget.value < start ? 'Choose a date on or after the start.' : '');
              }}
            />
          </label>
          <button type="submit" className="cs-apply-btn">Apply</button>
        </form>
      ) : null}
    </section>
  );
}

export function PublicationRangeCalendars({ value, onChange, today }) {
  const [anchor, setAnchor] = useState(() => monthStart(value[0] || today));
  const months = [anchor, shiftMonth(anchor, 1)];
  return (
    <div className="cs-range-preview" aria-label="Publication date range calendars">
      <div className="cs-range-nav">
        <button type="button" aria-label="Previous range month" onClick={() => setAnchor(shiftMonth(anchor, -1))}>
          <LuChevronLeft size={15} aria-hidden="true" />
        </button>
        <button type="button" aria-label="Next range month" onClick={() => setAnchor(shiftMonth(anchor, 1))}>
          <LuChevronRight size={15} aria-hidden="true" />
        </button>
      </div>
      <div className="cs-range-grid">
        {months.map((month) => (
          <section key={month}>
            <h3>{monthTitle.format(new Date(month))}</h3>
            <div className="cs-range-days">
              {WEEKDAYS.map((name) => <span key={name}>{name.slice(0, 2)}</span>)}
              {visibleDates(month, 'month').map((date) => (date.slice(0, 7) === month.slice(0, 7) ? (
                <button
                  type="button"
                  key={date}
                  aria-label={dateTitle.format(new Date(date))}
                  aria-pressed={Boolean(value[0] && value[0] <= date && date <= (value[1] || value[0]))}
                  onClick={() => onChange(!value[0] || value[1] ? [date, ''] : date < value[0] ? [date, value[0]] : [value[0], date])}
                >
                  {Number(date.slice(-2))}
                </button>
              ) : <span key={date} />))}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}

export default function ContentPublishingCalendar({
  calendar,
  days,
  loading,
  onChange,
  filters,
  agendaHeader,
  children,
}) {
  const { dates, today, anchor, selectedDate, scale, mode } = calendar;
  const byDate = new Map((days || []).map((row) => [row.date, row]));
  const restricted = filters.platform === 'youtube';
  const activeMode = MODES.find((item) => item.key === mode) || MODES[0];

  const move = (offset) => {
    const next = scale === 'month' ? shiftMonth(anchor, offset) : shiftDay(anchor, offset * (scale === 'week' ? 7 : 1));
    onChange({ anchor: next, libraryDay: next });
  };

  return (
    <div className={`cs-workspace cs-${scale}`} aria-busy={loading}>
      <section className="cs-calendar" aria-label="Publishing calendar">
        <header className="cs-calendar-head">
          <div className="cs-calendar-top">
            <div className="cs-calendar-title">
              <h2>{monthTitle.format(new Date(anchor))}</h2>
              <p title={activeMode.hint}>
                <span>{MODE_LABELS[mode]} · {filters.timezone}</span>
                <LuInfo size={12} aria-hidden="true" />
              </p>
            </div>

            <div className="cs-calendar-actions">
              <div className="cs-nav-cluster">
                <button type="button" className="cs-icon-btn" aria-label="Previous calendar period" onClick={() => move(-1)}>
                  <LuChevronLeft size={15} aria-hidden="true" />
                </button>
                <button type="button" className="cs-today-btn" onClick={() => onChange({ anchor: today, libraryDay: today })}>
                  Today
                </button>
                <button type="button" className="cs-icon-btn" aria-label="Next calendar period" onClick={() => move(1)}>
                  <LuChevronRight size={15} aria-hidden="true" />
                </button>
              </div>

              <label className="cs-month-input">
                <span className="ugc-sr">Jump to month</span>
                <input
                  type="month"
                  value={anchor.slice(0, 7)}
                  aria-label="Jump to month"
                  onChange={(event) => {
                    if (event.target.value) {
                      onChange({ anchor: `${event.target.value}-01`, libraryDay: `${event.target.value}-01` });
                    }
                  }}
                />
              </label>

              <div className="cs-scale-switch" aria-label="Calendar scale" role="group">
                {[['month', 'Month'], ['week', 'Week'], ['day', 'Day']].map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={scale === key}
                    className={scale === key ? 'is-selected' : ''}
                    onClick={() => onChange({ scale: key })}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="cs-mode-strip" role="group" aria-label="Calendar date basis">
            {MODES.map(({ key, label, icon, hint }) => {
              const selected = mode === key;
              const ModeIcon = icon;
              return (
                <button
                  key={key}
                  type="button"
                  className={selected ? 'is-selected' : ''}
                  aria-pressed={selected}
                  title={hint}
                  onClick={() => onChange({ mode: key })}
                >
                  <ModeIcon size={14} aria-hidden="true" />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>
        </header>

        {scale !== 'day' ? (
          <>
            <div className="cs-weekdays" aria-hidden="true">
              {WEEKDAYS.map((name) => <span key={name}>{name}</span>)}
            </div>
            <div className="cs-date-grid">
              {dates.map((date, index) => {
                const row = byDate.get(date);
                const count = !restricted && row?.count ? Number(row.count) : 0;
                const outside = scale === 'month' && date.slice(0, 7) !== anchor.slice(0, 7);
                const isSelected = selectedDate === date;
                const isToday = date === today;
                const showPreview = scale === 'week' && Boolean(row?.preview?.title);
                return (
                  <button
                    type="button"
                    key={date}
                    data-date={date}
                    data-outside={outside || undefined}
                    className={`cs-day-cell${count > 0 ? ' has-activity' : ''}${isSelected ? ' is-selected' : ''}${isToday ? ' is-today' : ''}`}
                    aria-pressed={isSelected}
                    aria-current={isToday ? 'date' : undefined}
                    aria-label={dateTitle.format(new Date(date)) + (restricted ? ', activity restricted' : loading && !row ? ', loading' : `, ${count} observed ${modeCountUnit(mode, count)}`)}
                    onClick={() => onChange({ libraryDay: date })}
                    onKeyDown={(event) => {
                      const offset = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[event.key];
                      if (!offset) return;
                      event.preventDefault();
                      event.currentTarget.parentElement.children[index + offset]?.focus();
                    }}
                  >
                    <span className="cs-date-number">{Number(date.slice(-2))}</span>
                    {loading && !row && !restricted ? <span className="cs-date-skeleton" /> : null}
                    {!loading && count > 0 ? (
                      <span className="cs-date-pill">
                        {formatNumber(count)} <span>{modeCountUnit(mode, count)}</span>
                      </span>
                    ) : null}
                    {!loading && showPreview ? (
                      <>
                        <span className="cs-preview">{row.preview.title}</span>
                        {row.preview.creator ? (
                          <span className="cs-preview-meta">
                            {row.preview.creator}
                            {row.preview.publishedAt ? ` · ${new Intl.DateTimeFormat('en', { timeZone: filters.timezone, timeStyle: 'short' }).format(new Date(row.preview.publishedAt))}` : ''}
                          </span>
                        ) : null}
                        {count > 1 ? <small className="cs-more">+{count - 1} more</small> : null}
                      </>
                    ) : null}
                  </button>
                );
              })}
            </div>
          </>
        ) : (
          <div className="cs-day-panel">
            <div className="cs-day-panel-head">
              <div>
                <h3>{dateTitle.format(new Date(selectedDate || anchor))}</h3>
                <p>{MODE_LABELS[mode]} activity · {filters.timezone}</p>
              </div>
              {agendaHeader}
            </div>
            {restricted ? (
              <p className="cs-message">YouTube calendar activity is restricted. Use Gallery, Explorer, or Table to browse its retained content.</p>
            ) : children}
          </div>
        )}

        <footer className="cs-legend">
          <span>
            {restricted
              ? 'YouTube calendar counts are withheld pending approval.'
              : 'Instagram observed activity · YouTube date distributions are approval-gated.'}
          </span>
          <span>Timezone: {filters.timezone}</span>
        </footer>
      </section>

      {scale !== 'day' ? (
        <aside className="cs-agenda" aria-label="Selected date agenda">
          <header className="cs-agenda-head">
            <div>
              <h2>{dateTitle.format(new Date(selectedDate || anchor))}</h2>
              <p>{MODE_LABELS[mode]} activity · {filters.timezone}</p>
            </div>
            {agendaHeader}
          </header>
          {restricted ? (
            <div className="cs-empty-date">
              <LuCalendar size={22} aria-hidden="true" />
              <strong>YouTube calendar restricted</strong>
              <p>YouTube calendar activity is withheld pending approval. Use Gallery, Explorer, or Table to browse retained videos.</p>
            </div>
          ) : children}
        </aside>
      ) : null}
    </div>
  );
}
