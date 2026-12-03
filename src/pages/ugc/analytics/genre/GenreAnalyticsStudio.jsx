import ClassificationMetrics from './ClassificationMetrics';
import ClassificationNotice from './ClassificationNotice';
import ClassificationOverview from './ClassificationOverview';
import GenreDiscovery from './GenreDiscovery';
import GenreDistributionPanel from './GenreDistributionPanel';
import GenreHeader from './GenreHeader';
import HumanReviewSummary from './HumanReviewSummary';
import MethodologyDisclosure from './MethodologyDisclosure';
import { useGenreWorkspaceData } from './useGenreWorkspaceData';

export default function GenreAnalyticsStudio() {
  const {
    filters,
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

  return (
    <div className="ugc-genre">
      <GenreHeader mode="analytics" />
      <ClassificationNotice />

      {showUnavailableCopy ? (
        <p className="ugc-genre-empty" role="status">
          No stored genre classification is available. {apiMessage} No genre was invented.
        </p>
      ) : null}

      {!loadingWorkspace && data?.sampleNote ? (
        <p className="ugc-genre-meta">{data.sampleNote}</p>
      ) : null}

      <ClassificationMetrics
        data={data}
        loading={loadingWorkspace}
        unavailable={unavailable}
      />

      <div className="ugc-genre-overview-grid">
        <ClassificationOverview data={data} loading={loadingWorkspace} unavailable={unavailable} />
        <GenreDistributionPanel data={data} loading={loadingWorkspace} unavailable={unavailable} />
      </div>

      <GenreDiscovery
        filters={filters}
        taxonomy={taxonomy}
        discovery={discovery}
        influencers={data?.influencers}
        content={data?.content}
        onApply={applyFilters}
        onReset={resetFilters}
      />

      <HumanReviewSummary items={items} loading={loadingQueue} />

      {!unavailable && (data?.performance || []).length ? (
        <section className="ugc-genre-panel" aria-label="Genre performance notes">
          <div className="ugc-genre-panel-head">
            <div>
              <h2>Stored performance notes</h2>
              <p>Derived from classified sample rows only. Missing metrics stay insufficient.</p>
            </div>
          </div>
          {(data.performance || []).map((row) => (
            <p key={row.genre} className="ugc-genre-meta" style={{ marginBottom: 8 }}>
              {row.name || row.genre}: sample {row.content}. Likes average {row.likes?.average ?? 'unavailable'}, median {row.likes?.median ?? 'unavailable'}. Comments average {row.comments?.average ?? 'unavailable'}. Views {row.views?.status || 'insufficient_data'}. Posting {row.postingFrequency?.status}. Historical performance {row.historicalPerformance?.status}.
            </p>
          ))}
        </section>
      ) : null}

      <MethodologyDisclosure />
    </div>
  );
}
