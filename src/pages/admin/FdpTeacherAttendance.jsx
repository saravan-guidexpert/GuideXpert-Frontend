import { useState, useEffect, useRef } from 'react';
import { FiCopy } from 'react-icons/fi';
import { getFdpTeacherAttendance, getFdpTeacherFeedback, getStoredToken } from '../../utils/adminApi';
import { useAuth } from '../../hooks/useAuth';
import TableSkeleton from '../../components/UI/TableSkeleton';
import CopyToSheetsModal from '../../components/Admin/CopyToSheetsModal';
import { ADMIN_VIEW_ALL_LIMIT } from '../../constants/adminListLimits';
import { fetchAllPaginatedRows } from '../../utils/adminPagedFetch';

const SUBJECTS = [
  'Physics',
  'Chemistry',
  'Maths',
  'Statistics',
  'Computer Science',
  'Biology',
  'Commerce',
  'Arts',
  'Kannada',
  'English',
  'Sanskrit',
  'Social Science',
  'Others',
];

const WEEKDAY_HEADER = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

function formatDate(d) {
  if (!d) return '—';
  const date = new Date(d);
  return date.toLocaleDateString('en-IN', { dateStyle: 'short' }) + ' ' + date.toLocaleTimeString('en-IN', { timeStyle: 'short' });
}

function toYYYYMMDD(date) {
  const d = new Date(date);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function buildMonthGrid(year, month) {
  const first = new Date(year, month, 1);
  const last = new Date(year, month + 1, 0);
  const cells = [];
  for (let i = 0; i < first.getDay(); i++) cells.push(null);
  for (let d = 1; d <= last.getDate(); d++) cells.push(d);
  while (cells.length < 42) cells.push(null);
  const rows = [];
  for (let r = 0; r < 6; r++) rows.push(cells.slice(r * 7, (r + 1) * 7));
  return rows;
}

function getCellValue(row, key) {
  const v = row[key];
  if (key === 'timestamp') return v ? formatDate(v) : '';
  if (key === 'rating') return v ? `${v}/5` : '';
  if (v == null || v === '') return '';
  return String(v);
}

/** Per-tab configuration: the attendance list and the feedback list share one layout. */
const VIEWS = {
  attendance: {
    label: 'Attendance',
    subtitle: 'Track and analyze FDP teacher attendance with smart deduplication',
    fetch: getFdpTeacherAttendance,
    searchPlaceholder: 'Search by name, mobile, school or city...',
    statsTitle: 'Unique Attendees',
    countNoun: 'attendees',
    duplicateNote: 'Duplicates auto-removed (latest entry kept)',
    emptyFiltered: 'No FDP teacher attendance found for the selected filters',
    emptyAll: 'No attendance yet — records appear when teachers submit /fdp-attendance.',
    loadError: 'Failed to load FDP teacher attendance',
    columns: ['Name', 'Mobile Number', 'Teaching Subject', 'School / College', 'City', 'Submitted'],
    copyFields: [
      { key: 'name', label: 'Name' },
      { key: 'mobileNumber', label: 'Mobile Number' },
      { key: 'teachingSubject', label: 'Teaching Subject' },
      { key: 'schoolOrCollege', label: 'School / College' },
      { key: 'city', label: 'City' },
      { key: 'timestamp', label: 'Submitted' },
    ],
  },
  feedback: {
    label: 'Feedback',
    subtitle: 'Review feedback submitted by FDP teachers, with the latest response kept per mobile number',
    fetch: getFdpTeacherFeedback,
    searchPlaceholder: 'Search by name, mobile, email, school, city or comments...',
    statsTitle: 'Unique Responses',
    countNoun: 'responses',
    duplicateNote: 'Duplicates auto-removed (latest feedback kept)',
    emptyFiltered: 'No FDP feedback found for the selected filters',
    emptyAll: 'No feedback yet — responses appear when teachers submit /fdp-feedback.',
    loadError: 'Failed to load FDP teacher feedback',
    columns: ['Name', 'Mobile Number', 'Email', 'Teaching Subject', 'School / College', 'City', 'Rating', 'Feedback', 'Submitted'],
    copyFields: [
      { key: 'name', label: 'Name' },
      { key: 'mobileNumber', label: 'Mobile Number' },
      { key: 'email', label: 'Email' },
      { key: 'teachingSubject', label: 'Teaching Subject' },
      { key: 'schoolOrCollege', label: 'School / College' },
      { key: 'city', label: 'City' },
      { key: 'rating', label: 'Rating' },
      { key: 'feedback', label: 'Feedback' },
      { key: 'timestamp', label: 'Submitted' },
    ],
  },
};

function RatingPill({ rating }) {
  if (!rating) return <span className="text-gray-400">—</span>;
  return (
    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-100 text-amber-800 whitespace-nowrap">
      <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M12 2.8l2.78 5.64 6.22.9-4.5 4.38 1.06 6.2L12 17.0l-5.56 2.92 1.06-6.2L3 9.34l6.22-.9L12 2.8z" />
      </svg>
      {rating}/5
    </span>
  );
}

export default function FdpTeacherAttendance() {
  const { logout } = useAuth();
  const [view, setView] = useState('attendance');
  const [records, setRecords] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 50, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [stats, setStats] = useState({ totalRecords: 0, uniqueAttendees: 0, duplicateCount: 0, averageRating: null });
  const [mode, setMode] = useState('single');
  const [selectedDate, setSelectedDate] = useState('');
  const [rangeFrom, setRangeFrom] = useState('');
  const [rangeTo, setRangeTo] = useState('');
  const [query, setQuery] = useState('');
  const [subject, setSubject] = useState('');
  const [viewYear, setViewYear] = useState(() => new Date().getFullYear());
  const [viewMonth, setViewMonth] = useState(() => new Date().getMonth());
  const [viewAll, setViewAll] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [copyModalOpen, setCopyModalOpen] = useState(false);
  const [copyLoading, setCopyLoading] = useState(false);
  const [copyRecords, setCopyRecords] = useState([]);
  const requestIdRef = useRef(0);
  const cfg = VIEWS[view];

  const buildFilterParams = () => {
    const params = {
      q: query.trim() || undefined,
      subject: subject || undefined,
      uniqueByMobile: true,
      dedupeMode: 'latest',
    };
    if (mode === 'single' && selectedDate) {
      params.from = selectedDate;
      params.to = selectedDate;
    }
    if (mode === 'range') {
      if (rangeFrom) params.from = rangeFrom;
      if (rangeTo) params.to = rangeTo;
    }
    return params;
  };

  useEffect(() => {
    let cancelled = false;
    requestIdRef.current += 1;
    const thisRequestId = requestIdRef.current;
    const params = {
      ...buildFilterParams(),
      page: viewAll ? 1 : pagination.page,
      limit: viewAll ? ADMIN_VIEW_ALL_LIMIT : pagination.limit,
    };

    queueMicrotask(() => {
      if (cancelled) return;
      setLoading(true);
      setError('');
    });

    cfg.fetch(params, getStoredToken()).then((result) => {
      if (cancelled || thisRequestId !== requestIdRef.current) return;
      setLoading(false);
      if (!result.success) {
        if (result.status === 401) {
          logout();
          window.location.href = '/admin/login';
          return;
        }
        setError(result.message || cfg.loadError);
        return;
      }
      const paginationData = result.data?.pagination || { page: 1, limit: 50, total: 0, totalPages: 1 };
      const responseStats = result.data?.stats || {};
      setRecords(result.data?.data || []);
      setPagination({ ...paginationData, totalPages: Math.max(1, paginationData.totalPages || 1) });
      setStats({
        totalRecords: responseStats.uniqueAttendees ?? paginationData.total ?? 0,
        uniqueAttendees: responseStats.uniqueAttendees ?? paginationData.total ?? 0,
        duplicateCount: responseStats.duplicateCount ?? 0,
        averageRating: responseStats.averageRating ?? null,
      });
    });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, viewAll, pagination.page, pagination.limit, mode, selectedDate, rangeFrom, rangeTo, query, subject, refreshKey, logout]);

  const resetToFirstPage = () => setPagination((prev) => ({ ...prev, page: 1 }));

  const goToPage = (p) => {
    const next = Math.max(1, Math.min(p, pagination.totalPages));
    setPagination((prev) => ({ ...prev, page: next }));
  };

  const handleViewAllChange = (e) => {
    setViewAll(e.target.checked);
    if (!e.target.checked) resetToFirstPage();
  };

  const handleDateClick = (dateStr) => {
    resetToFirstPage();
    if (mode === 'single') {
      setSelectedDate(dateStr);
      return;
    }
    if (!rangeFrom || (rangeFrom && rangeTo)) {
      setRangeFrom(dateStr);
      setRangeTo('');
      return;
    }
    if (dateStr < rangeFrom) {
      setRangeTo(rangeFrom);
      setRangeFrom(dateStr);
      return;
    }
    setRangeTo(dateStr);
  };

  const changeView = (next) => {
    if (next === view) return;
    setView(next);
    setRecords([]);
    setError('');
    resetToFirstPage();
  };

  const changeMode = (next) => {
    setMode(next);
    resetToFirstPage();
  };

  const prepareCopyRecords = async () => {
    setCopyLoading(true);
    setError('');
    const baseParams = buildFilterParams();
    const result = await fetchAllPaginatedRows((page, limit) =>
      cfg.fetch({ ...baseParams, page, limit }, getStoredToken())
    );
    setCopyLoading(false);
    if (!result.success) {
      const r = result.result;
      if (r?.status === 401) {
        logout();
        window.location.href = '/admin/login';
        return;
      }
      setError(r?.message || `${cfg.loadError} for copy`);
      return;
    }
    setCopyRecords(result.rows || []);
    setCopyModalOpen(true);
  };

  const hasFilter = Boolean(query.trim() || subject)
    || (mode === 'single' && selectedDate)
    || (mode === 'range' && (rangeFrom || rangeTo));
  const emptyMessage = hasFilter ? cfg.emptyFiltered : cfg.emptyAll;

  const shownFrom = pagination.total === 0 ? 0 : (pagination.page - 1) * pagination.limit + 1;
  const shownTo = pagination.total === 0 ? 0 : Math.min(pagination.page * pagination.limit, pagination.total);
  const todayStr = toYYYYMMDD(new Date());
  const monthGrid = buildMonthGrid(viewYear, viewMonth);
  const statsLabel = mode === 'range'
    ? (rangeFrom && rangeTo ? `${rangeFrom} → ${rangeTo}` : 'Selected range')
    : (selectedDate || 'All dates');

  return (
    <div className="max-w-[1400px] mx-auto px-4 py-6">
      {/* Header */}
      <div className="mb-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-gray-900 tracking-tight">FDP Teacher Attendance</h1>
            <p className="mt-1 text-sm text-gray-500">{cfg.subtitle}</p>
            <div
              role="tablist"
              aria-label="FDP section"
              className="mt-3 flex flex-wrap items-center gap-1 p-0.5 bg-gray-100 rounded-lg shadow-sm w-fit max-w-full"
            >
              {Object.entries(VIEWS).map(([key, v]) => (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={view === key}
                  onClick={() => changeView(key)}
                  className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-all ${
                    view === key ? 'bg-primary-blue-600 text-white shadow-md' : 'text-gray-600 hover:bg-gray-200'
                  }`}
                >
                  {v.label}
                </button>
              ))}
            </div>
          </div>
          <button
            type="button"
            onClick={() => setRefreshKey((k) => k + 1)}
            disabled={loading}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary-blue-600 text-white text-sm font-semibold shadow-md hover:bg-primary-blue-700 hover:shadow-lg transition-all disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
            Refresh
          </button>
        </div>
      </div>

      {error && (
        <div className="mb-6 p-4 rounded-xl bg-red-50 border border-red-200 flex items-center gap-3">
          <svg className="w-5 h-5 text-red-500 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <p className="text-sm text-red-700">{error}</p>
        </div>
      )}

      {/* Main Content Grid */}
      <div className="grid gap-6 lg:grid-cols-[0.8fr_1.2fr] items-start mb-8">
        {/* Calendar Card */}
        <div className="rounded-2xl border border-gray-200 bg-white shadow-lg overflow-hidden">
          <div className="bg-gradient-to-r from-primary-blue-50 to-indigo-50 px-4 py-3 border-b border-gray-200">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1 p-0.5 bg-white rounded-lg shadow-sm">
                {[
                  { value: 'single', label: 'Day' },
                  { value: 'range', label: 'Range' },
                ].map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => changeMode(opt.value)}
                    className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-all ${
                      mode === opt.value ? 'bg-primary-blue-600 text-white shadow-md' : 'text-gray-600 hover:bg-gray-100'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    if (viewMonth === 0) {
                      setViewMonth(11);
                      setViewYear((y) => y - 1);
                    } else {
                      setViewMonth((m) => m - 1);
                    }
                  }}
                  className="p-1.5 rounded-md bg-white border border-gray-200 shadow-sm hover:bg-gray-50 text-gray-600"
                  aria-label="Previous month"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                  </svg>
                </button>
                <span className="text-sm font-bold text-gray-900 min-w-[100px] text-center">
                  {MONTH_NAMES[viewMonth].slice(0, 3)} {viewYear}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    if (viewMonth === 11) {
                      setViewMonth(0);
                      setViewYear((y) => y + 1);
                    } else {
                      setViewMonth((m) => m + 1);
                    }
                  }}
                  className="p-1.5 rounded-md bg-white border border-gray-200 shadow-sm hover:bg-gray-50 text-gray-600"
                  aria-label="Next month"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                  </svg>
                </button>
              </div>
            </div>
          </div>

          <div className="p-4">
            <table className="w-full border-collapse">
              <thead>
                <tr>
                  {WEEKDAY_HEADER.map((day) => (
                    <th key={day} className="text-center text-[10px] font-bold text-gray-400 uppercase py-2">
                      {day}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {monthGrid.map((row, ri) => (
                  <tr key={ri}>
                    {row.map((dayNum, ci) => {
                      if (dayNum === null) return <td key={`${ri}-${ci}`} className="p-1" />;
                      const dateStr = toYYYYMMDD(new Date(viewYear, viewMonth, dayNum));
                      const isToday = dateStr === todayStr;
                      const isSelected = mode === 'single' && selectedDate === dateStr;
                      const isRangeEdge = mode === 'range' && (rangeFrom === dateStr || rangeTo === dateStr);
                      const isInRange = mode === 'range' && rangeFrom && rangeTo && dateStr >= rangeFrom && dateStr <= rangeTo;

                      let cellClass = 'text-gray-700 hover:bg-gray-100';
                      if (isSelected || isRangeEdge) {
                        cellClass = 'bg-gradient-to-br from-primary-blue-500 to-primary-blue-600 text-white shadow-sm';
                      } else if (isInRange) {
                        cellClass = 'bg-primary-blue-100 text-primary-blue-700';
                      }

                      return (
                        <td key={`${ri}-${ci}`} className="p-1">
                          <button
                            type="button"
                            onClick={() => handleDateClick(dateStr)}
                            className={`w-full py-2.5 flex items-center justify-center rounded-lg text-xs font-semibold transition-all ${cellClass} ${
                              isToday ? 'ring-2 ring-primary-blue-300' : ''
                            }`}
                          >
                            {dayNum}
                          </button>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="flex justify-end mt-3 pt-3 border-t border-gray-100">
              {mode === 'range' && (rangeFrom || rangeTo) ? (
                <button
                  type="button"
                  onClick={() => {
                    setRangeFrom('');
                    setRangeTo('');
                    resetToFirstPage();
                  }}
                  className="text-xs font-medium text-primary-blue-600 hover:underline"
                >
                  Clear range
                </button>
              ) : mode === 'single' && selectedDate ? (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedDate('');
                    resetToFirstPage();
                  }}
                  className="text-xs font-medium text-primary-blue-600 hover:underline"
                >
                  All dates
                </button>
              ) : (
                <span className="text-xs text-gray-400">Select a date to filter</span>
              )}
            </div>
          </div>
        </div>

        {/* Right Column - Search & Stats */}
        <div className="space-y-5">
          <div className="rounded-2xl border border-gray-200 bg-white shadow-lg p-5">
            <div className="flex items-center gap-3 mb-4">
              <div className="p-2.5 rounded-xl bg-primary-blue-100">
                <svg className="w-5 h-5 text-primary-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
              </div>
              <h3 className="text-base font-semibold text-gray-900">Search Attendees</h3>
            </div>
            <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
              <div className="relative">
                <input
                  type="text"
                  value={query}
                  onChange={(event) => {
                    setQuery(event.target.value);
                    resetToFirstPage();
                  }}
                  placeholder={cfg.searchPlaceholder}
                  className="w-full pl-4 pr-10 py-3 rounded-xl border border-gray-200 text-sm bg-gray-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-primary-blue-200 focus:border-primary-blue-400 transition-all"
                />
                <svg className="absolute right-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
              </div>
              <select
                value={subject}
                onChange={(event) => {
                  setSubject(event.target.value);
                  resetToFirstPage();
                }}
                className="px-4 py-3 rounded-xl border border-gray-200 text-sm bg-gray-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-primary-blue-200 focus:border-primary-blue-400 transition-all"
                aria-label="Filter by teaching subject"
              >
                <option value="">All subjects</option>
                {SUBJECTS.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>
            <p className="mt-3 text-xs text-gray-500 flex items-center gap-1.5">
              <svg className="w-4 h-4 text-green-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              {cfg.duplicateNote}
            </p>
            <div className="mt-4 pt-4 border-t border-gray-100 flex flex-wrap items-center gap-3">
              <label className="inline-flex items-center gap-2 cursor-pointer text-sm text-gray-700">
                <input
                  type="checkbox"
                  checked={viewAll}
                  onChange={handleViewAllChange}
                  className="rounded border-gray-300 text-primary-blue-500 focus:ring-primary-blue-500"
                  aria-label="View all in one list"
                />
                View all
              </label>
              <button
                type="button"
                onClick={prepareCopyRecords}
                disabled={copyLoading}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-gray-300 text-sm font-medium text-gray-700 hover:bg-gray-50 transition-colors"
                aria-label="Copy to sheets"
              >
                <FiCopy className="w-4 h-4" /> {copyLoading ? 'Preparing...' : 'Copy'}
              </button>
            </div>
          </div>

          {/* Stats Card */}
          <div className="rounded-2xl border border-gray-200 bg-gradient-to-br from-primary-blue-500 via-primary-blue-600 to-indigo-600 shadow-lg p-5 text-white">
            <div className="flex items-center gap-3 mb-4">
              <div className="p-2.5 rounded-xl bg-white/20">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
                </svg>
              </div>
              <div>
                <h3 className="text-sm font-semibold text-white/90">{cfg.statsTitle}</h3>
                <p className="text-xs text-white/70">{statsLabel}{subject ? ` · ${subject}` : ''}</p>
              </div>
            </div>
            <div className="flex items-end justify-between">
              <span className="text-5xl font-bold tracking-tight">{stats.totalRecords}</span>
              {view === 'feedback' ? (
                <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-white/20 text-xs font-medium">
                  <svg className="w-3.5 h-3.5 mr-1" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                    <path d="M12 2.8l2.78 5.64 6.22.9-4.5 4.38 1.06 6.2L12 17.0l-5.56 2.92 1.06-6.2L3 9.34l6.22-.9L12 2.8z" />
                  </svg>
                  {stats.averageRating != null ? `${stats.averageRating} / 5 avg rating` : 'No ratings yet'}
                </span>
              ) : (
                <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-white/20 text-xs font-medium">
                  <svg className="w-3.5 h-3.5 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  Verified
                </span>
              )}
            </div>
            {stats.duplicateCount > 0 && (
              <p className="mt-3 text-xs text-white/80" title="Raw attendance records collapsed to one per mobile">
                {stats.duplicateCount} duplicate{stats.duplicateCount !== 1 ? 's' : ''} removed
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Table */}
      {loading ? (
        <div className="rounded-2xl border border-gray-200 bg-white shadow-lg overflow-hidden mb-6">
          <TableSkeleton rows={6} cols={cfg.columns.length} />
        </div>
      ) : (
        <>
          <div className="rounded-2xl border border-gray-200 bg-white shadow-lg overflow-hidden mb-6">
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className="bg-gradient-to-r from-gray-50 to-gray-100 border-b border-gray-200">
                    {cfg.columns.map((col) => (
                      <th key={col} className="px-5 py-4 text-xs font-bold text-gray-600 uppercase tracking-wider whitespace-nowrap">
                        {col}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {records.length === 0 ? (
                    <tr>
                      <td colSpan={cfg.columns.length} className="px-5 py-16 text-center">
                        <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-gray-100 mb-4">
                          <svg className="w-8 h-8 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 13V6a2 2 0 00-2-2H6a2 2 0 00-2 2v7m16 0v5a2 2 0 01-2 2H6a2 2 0 01-2-2v-5m16 0h-2.586a1 1 0 00-.707.293l-2.414 2.414a1 1 0 01-.707.293h-3.172a1 1 0 01-.707-.293l-2.414-2.414A1 1 0 006.586 13H4" />
                          </svg>
                        </div>
                        <p className="text-gray-500 font-medium">{emptyMessage}</p>
                      </td>
                    </tr>
                  ) : (
                    records.map((row, i) => (
                      <tr
                        key={row.id}
                        className={`hover:bg-primary-blue-50/50 transition-colors ${i % 2 === 0 ? 'bg-white' : 'bg-gray-50/50'}`}
                      >
                        <td className="px-5 py-4">
                          <span className="font-medium text-gray-900">{row.name || '—'}</span>
                        </td>
                        <td className="px-5 py-4">
                          <span className="font-mono text-sm text-gray-600">{row.mobileNumber || '—'}</span>
                        </td>
                        {view === 'feedback' && (
                          <td className="px-5 py-4 text-sm text-gray-700 break-all">{row.email || '—'}</td>
                        )}
                        <td className="px-5 py-4">
                          <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-primary-blue-100 text-primary-blue-700 whitespace-nowrap">
                            {row.teachingSubject || '—'}
                          </span>
                        </td>
                        <td className="px-5 py-4 text-sm text-gray-700">{row.schoolOrCollege || '—'}</td>
                        <td className="px-5 py-4 text-sm text-gray-700">{row.city || '—'}</td>
                        {view === 'feedback' && (
                          <>
                            <td className="px-5 py-4">
                              <RatingPill rating={row.rating} />
                            </td>
                            <td className="px-5 py-4 text-sm text-gray-700 min-w-[220px] max-w-sm whitespace-pre-wrap break-words">
                              {row.feedback || <span className="text-gray-400">—</span>}
                            </td>
                          </>
                        )}
                        <td className="px-5 py-4">
                          <span className="text-sm text-gray-600 whitespace-nowrap">{formatDate(row.timestamp)}</span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Pagination */}
          <div className="flex flex-wrap items-center justify-between gap-4 px-2">
            {viewAll ? (
              <p className="text-sm text-gray-500">
                {pagination.total > ADMIN_VIEW_ALL_LIMIT
                  ? `Showing first ${ADMIN_VIEW_ALL_LIMIT.toLocaleString()} of ${pagination.total} ${cfg.countNoun}`
                  : `Showing all ${pagination.total} ${cfg.countNoun}`}
              </p>
            ) : (
              <>
                <p className="text-sm text-gray-500">
                  Showing <span className="font-semibold text-gray-900">{shownFrom}</span> to <span className="font-semibold text-gray-900">{shownTo}</span> of <span className="font-semibold text-gray-900">{pagination.total}</span> results
                </p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => goToPage(pagination.page - 1)}
                    disabled={pagination.page <= 1}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-gray-200 bg-white text-sm font-medium text-gray-700 shadow-sm hover:bg-gray-50 hover:shadow transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                    </svg>
                    Previous
                  </button>
                  <span className="px-4 py-2 text-sm font-medium text-gray-600">
                    Page {pagination.page} of {pagination.totalPages || 1}
                  </span>
                  <button
                    type="button"
                    onClick={() => goToPage(pagination.page + 1)}
                    disabled={pagination.page >= pagination.totalPages}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-gray-200 bg-white text-sm font-medium text-gray-700 shadow-sm hover:bg-gray-50 hover:shadow transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    Next
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                    </svg>
                  </button>
                </div>
              </>
            )}
          </div>

          <CopyToSheetsModal
            fields={cfg.copyFields}
            key={view}
            records={copyRecords}
            getCellValue={getCellValue}
            open={copyModalOpen}
            onClose={() => setCopyModalOpen(false)}
            recordLabel={cfg.countNoun}
            dedupeByPhoneKey="mobileNumber"
            loading={copyLoading}
          />
        </>
      )}
    </div>
  );
}
