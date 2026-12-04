import { useEffect } from 'react';
import EvidenceInspector from './EvidenceInspector';
import GenreHeader from './GenreHeader';
import HumanDecisionPanel from './HumanDecisionPanel';
import ReviewQueue from './ReviewQueue';
import { useGenreWorkspaceData } from './useGenreWorkspaceData';

export default function GenreReviewStudio() {
  const {
    items,
    current,
    selected,
    setSelected,
    taxonomy,
    loadingQueue,
    saving,
    notice,
    saveReview,
  } = useGenreWorkspaceData();

  useEffect(() => {
    if (selected) return;
    const first = items.find((item) => item.classificationId);
    if (first?.classificationId) setSelected(first.classificationId);
  }, [items, selected, setSelected]);

  const selectedId = selected || current?.classificationId || '';

  return (
    <div className="ugc-genre ugc-genre-review-shell" aria-label="Review mode">
      <GenreHeader mode="review" recordCount={loadingQueue ? null : items.length} />
      <div className="ugc-genre-review classification-workspace classification-studio">
        <ReviewQueue
          items={items}
          selectedId={selectedId}
          loading={loadingQueue}
          onSelect={(id) => setSelected(id)}
        />
        <EvidenceInspector item={current} taxonomy={taxonomy} />
        <HumanDecisionPanel
          item={current}
          taxonomy={taxonomy}
          selectedId={selectedId}
          saving={saving}
          notice={notice}
          onSave={saveReview}
        />
      </div>
      <details className="ugc-genre-methodology">
        <summary>
          Classification methodology and evidence limitations
          <span className="ugc-genre-meta">Stored intelligence only</span>
        </summary>
        <div className="ugc-genre-method-body">
          <ul>
            <li>This studio reads stored evidence and classifications only. Opening a record or saving a review does not call Gemini or OpenAI.</li>
            <li>Metadata-only rows may lack image, transcript, or spoken evidence. Missing modalities are not invented.</li>
            <li>Confidence indicators and numeric confidence are uncalibrated review signals. Values below 0.85 are a review cue, not measured accuracy.</li>
            <li>Missing numeric confidence is reported as not reported. Zero is never invented.</li>
            <li>Human review can approve, correct, or mark unclassified. Those actions persist audited decisions and do not start a model request.</li>
            <li>Original content opens the stored permalink in a new tab. That does not download media, start a provider run, or create a classification attempt.</li>
            <li>Queue status filters apply only to currently loaded records. They do not search the complete database.</li>
          </ul>
        </div>
      </details>
    </div>
  );
}
