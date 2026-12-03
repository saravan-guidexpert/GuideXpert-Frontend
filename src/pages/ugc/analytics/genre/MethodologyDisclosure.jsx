export default function MethodologyDisclosure() {
  return (
    <details className="ugc-genre-methodology" id="genre-methodology">
      <summary>
        Data coverage &amp; classification methodology
        <span className="ugc-genre-meta">Stored intelligence only</span>
      </summary>
      <div className="ugc-genre-method-body">
        <ul>
          <li>This workspace reads stored classifications only. Opening the page, applying filters, or reviewing content does not call Gemini or OpenAI.</li>
          <li>Collected content is a sample of linked items, not a complete creator library.</li>
          <li>Evidence levels describe what was available for the stored attempt. Metadata-only rows may lack image, transcript, or spoken evidence.</li>
          <li>Confidence indicators and numeric confidence are uncalibrated review signals. Values below 0.85 are a review cue, not measured accuracy.</li>
          <li>Missing numeric confidence is reported as not reported. Zero is never invented.</li>
          <li>Human review can approve, correct, or mark unclassified. Those actions persist audited decisions and do not start a model request.</li>
          <li>Discovery uses keyword and exact-field matching over stored classifications. It is not semantic search.</li>
          <li>One matching post is not necessarily a strong fit. Missing follower, engagement, or freshness data remains insufficient.</li>
          <li>YouTube-derived analytics stay subject to existing withheld and unsupported restrictions.</li>
          <li>Live classification, provider synchronization, and media downloads are not available from this page.</li>
        </ul>
      </div>
    </details>
  );
}
