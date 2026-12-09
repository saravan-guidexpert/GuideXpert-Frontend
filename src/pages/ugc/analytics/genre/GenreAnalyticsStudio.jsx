import ClassificationMetrics from './ClassificationMetrics';
import ClassificationNotice from './ClassificationNotice';
import ClassificationOverview from './ClassificationOverview';
import GenreDiscovery from './GenreDiscovery';
import GenreDistributionPanel from './GenreDistributionPanel';
import GenreFilterToolbar from './GenreFilterToolbar';
import GenreHeader from './GenreHeader';
import HumanReviewSummary from './HumanReviewSummary';
import MethodologyDisclosure from './MethodologyDisclosure';
import { useGenreWorkspaceData } from './useGenreWorkspaceData';

function readableStatus(value) {
  const labels = {
    insufficient_data: 'Insufficient data',
    present: 'Available',
    missing: 'Not stored',
    unsupported: 'Not available',
    hidden: 'Hidden',
  };
  if (!value) return 'Not stored';
  return labels[value] || String(value).replaceAll('_', ' ');
}

export default function GenreAnalyticsStudio() {
  const {
    filters,
    timezone,
    creators,
    workspace,
    discovery,
    data,
    unavailable,
    items,
    taxonomy,
    loadingWorkspace,
    loadingQueue,
    applyFilters,
    resetFilters,
  } = useGenreWorkspaceData({ loadDiscovery: true });

  const showUnavailableCopy = !loadingWorkspace && unavailable;
  const apiMessage = workspace?.success === false
    ? (workspace.status === 404
      ? 'This API process does not expose stored genre intelligence yet.'
      : workspace.message)
    : (data?.reason || 'Nothing in this sample has been classified.');

  const filterKey = `${filters.publishedFrom}|${filters.publishedTo}|${filters.creatorId}|${filters.platform}|${filters.genre}|${filters.status}|${filters.keyword}|${filters.evidenceLevel}|${filters.dominantGenre}|${filters.secondaryGenre}|${filters.topic}|${filters.contentFormat}|${filters.language}|${filters.contentIntent}|${filters.followerMin}|${filters.followerMax}|${filters.engagementMin}|${filters.coverageMin}|${filters.freshnessHours}|${filters.officialCategory}`;

  return (
    <div className="ugc-genre">
      <GenreHeader mode="analytics" />

      <GenreFilterToolbar
        key={filterKey}
        filters={filters}
        creators={creators}
        taxonomy={taxonomy}
        youtubeCategories={data?.youtubeCategories}
        timezone={timezone}
        onApply={applyFilters}
        onReset={resetFilters}
      />

      <ClassificationNotice sampleNote={!loadingWorkspace && data?.sampleNote ? data.sampleNote : ''} />

      {showUnavailableCopy ? (
        <p className="ugc-genre-empty" role="status">
          No stored genre classification is available. {apiMessage} No genre was invented.
        </p>
      ) : null}

      {data?.scan?.truncated ? (
        <p className="ugc-genre-empty" role="status">
          Showing the newest {data.scan.scanned.toLocaleString()} posts. Narrow the date range, platform or creator to include older posts.
        </p>
      ) : null}

      <ClassificationMetrics
        data={data}
        loading={loadingWorkspace}
        apiUnavailable={!workspace || workspace.success === false || !data}
      />

      <div className="ugc-genre-analysis">
        <ClassificationOverview
          data={data}
          loading={loadingWorkspace}
          unavailable={unavailable}
          activeStatus={filters.status}
        />
        <GenreDistributionPanel data={data} loading={loadingWorkspace} unavailable={unavailable} />
      </div>

      <GenreDiscovery
        discovery={discovery}
        influencers={filters.officialCategory
          ? [...new Map((data?.youtubeContent || []).map(({ youtube }) => [youtube.creatorId, { id: youtube.creatorId, label: youtube.creatorName }])).values()]
          : data?.influencers}
        content={data?.content}
        youtubeContent={data?.youtubeContent}
        records={items}
        taxonomy={taxonomy}
        loading={loadingWorkspace}
      />

      <HumanReviewSummary items={items} loading={loadingQueue} />

      {!unavailable && (data?.performance || []).length ? (
        <section className="ugc-genre-panel" aria-label="Stored performance insights">
          <div className="ugc-genre-panel-head">
            <div>
              <h2>Stored performance insights</h2>
              <p>Counts and averages already stored for classified rows. A single item is not a trend.</p>
            </div>
          </div>
          <div className="ugc-genre-performance">
            {(data.performance || []).map((row) => (
              <article key={row.genre}>
                <header>
                  <h3>{row.name || row.genre}</h3>
                  <p>{row.content === 1 ? 'Single-item sample' : `${row.content ?? 'Unknown'} classified items`}</p>
                </header>
                <dl>
                  <div><dt>Average likes</dt><dd>{row.likes?.average ?? 'Not stored'}</dd></div>
                  <div><dt>Median likes</dt><dd>{row.likes?.median ?? 'Not stored'}</dd></div>
                  <div><dt>Average comments</dt><dd>{row.comments?.average ?? 'Not stored'}</dd></div>
                  <div><dt>Views</dt><dd>{readableStatus(row.views?.status)}</dd></div>
                  <div><dt>Posting data</dt><dd>{readableStatus(row.postingFrequency?.status)}</dd></div>
                  <div><dt>Historical performance</dt><dd>{readableStatus(row.historicalPerformance?.status)}</dd></div>
                </dl>
              </article>
            ))}
          </div>
        </section>
      ) : null}

      <MethodologyDisclosure />
    </div>
  );
}
