import { LuCalendarDays, LuColumns3, LuPlus } from 'react-icons/lu';
import YouTubePolicyNotice from '../YouTubePolicyNotice';
import CampaignIntelligence from './CampaignIntelligence';
import ComparableInsights from './ComparableInsights';
import ComparisonOverview from './ComparisonOverview';
import ContentComposition from './ContentComposition';
import DetailedComparison from './DetailedComparison';
import DataFilters from './DataFilters';
import EngagementComparison from './EngagementComparison';
import GenreAlignment from './GenreAlignment';
import ObservedPerformance from './ObservedPerformance';
import PublishingPatterns from './PublishingPatterns';
import { MAX_SUBJECTS } from './constants';
import { dateRangeText, formatShortDate } from './helpers';

function EmptyComparison({ subjects, onAdd }) {
  const empty = subjects.length === 0;
  return (
    <div className="ugc-cmp-empty-state" role="status">
      <span className="ugc-cmp-empty-icon" aria-hidden="true">
        <LuColumns3 size={25} />
      </span>
      <strong>{empty ? 'Build your comparison' : 'One more influencer required'}</strong>
      <p>
        {empty
          ? 'Choose two to five creators or single accounts. Each subject keeps one colour across every panel.'
          : 'A deterministic comparison starts as soon as a second creator or account is selected.'}
      </p>
      <button type="button" className="ugc-cmp-btn is-lavender" onClick={onAdd}>
        <LuPlus size={14} aria-hidden="true" />
        Add influencer
      </button>
      <span className="ugc-cmp-empty-meta">
        {subjects.length} of {MAX_SUBJECTS} selected
      </span>
    </div>
  );
}

function LoadingComparison() {
  return (
    <div className="ugc-cmp-skeleton" role="status" aria-label="Loading stored comparison">
      <span className="ugc-cmp-skeleton-hero" />
      <div className="ugc-cmp-skeleton-grid">
        <span />
        <span />
      </div>
      <div className="ugc-cmp-skeleton-grid">
        <span />
        <span />
      </div>
    </div>
  );
}

export default function ComparisonWorkspace({
  subjects,
  report,
  loading,
  error,
  timezone,
  filtersOpen,
  onFiltersToggle,
  draft,
  setDraft,
  applied,
  onApplyFilters,
  onResetFilters,
  onClearFilterKey,
  onAdd,
  campaign,
}) {
  const cutoff = applied.cutoff ? formatShortDate(applied.cutoff, timezone) : null;
  const hasReport = Boolean(report && (report.subjects || []).length > 0);

  return (
    <section
      className="ugc-cmp-workspace"
      id="cmp-panel-compare"
      role="tabpanel"
      aria-labelledby="cmp-tab-compare"
    >
      <div className="ugc-cmp-workspace-head">
        <div>
          <span className="ugc-cmp-eyebrow">Stored analytics</span>
          <h2>Performance comparison</h2>
          <p>
            {dateRangeText(applied.from, applied.to, timezone)}
            {cutoff ? ` · Observed at ${cutoff}` : ''}
            {applied.platform ? ` · ${applied.platform}` : ''}
            {applied.format ? ` · ${applied.format}` : ''}
          </p>
        </div>
        <div className="ugc-cmp-workspace-tools">
          <span className="ugc-cmp-range-pill">
            <LuCalendarDays size={13} aria-hidden="true" />
            {dateRangeText(applied.from, applied.to, timezone)}
          </span>
          <DataFilters
            open={filtersOpen}
            onToggle={onFiltersToggle}
            draft={draft}
            setDraft={setDraft}
            applied={applied}
            onApply={onApplyFilters}
            onReset={onResetFilters}
            onClearKey={onClearFilterKey}
          />
        </div>
      </div>

      {error ? (
        <div className="ugc-cmp-alert" role="alert">
          <strong>Comparison unavailable</strong>
          <p>{error}</p>
        </div>
      ) : null}

      {subjects.length < 2 && !loading ? (
        <EmptyComparison subjects={subjects} onAdd={onAdd} />
      ) : null}

      {loading && subjects.length >= 2 ? <LoadingComparison /> : null}

      {hasReport && !loading ? (
        <div className="ugc-cmp-stack">
          <YouTubePolicyNotice compact policy={report.youtubePolicy} />

          <ComparisonOverview report={report} subjects={subjects} />

          <div className="ugc-cmp-grid is-7-5">
            <ObservedPerformance report={report} subjects={subjects} />
            <EngagementComparison report={report} subjects={subjects} />
          </div>

          <div className="ugc-cmp-grid is-6-6">
            <ContentComposition report={report} subjects={subjects} />
            <GenreAlignment report={report} subjects={subjects} />
          </div>

          <ComparableInsights report={report} />

          <PublishingPatterns report={report} subjects={subjects} />

          <DetailedComparison report={report} subjects={subjects} timezone={timezone} />
        </div>
      ) : null}

      {campaign}
    </section>
  );
}
