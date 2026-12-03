export default function MethodologyDisclosure({ warnings = [], aiLimitations = [] }) {
  return (
    <details className="ugc-cmp-methodology">
      <summary>
        Data limitations &amp; evidence methodology
        <span>Stored intelligence only</span>
      </summary>
      <div className="ugc-cmp-method-body">
        <ul>
          <li>Deterministic metrics load from stored analytics. Opening this page, changing tabs, filters, discovery, or history never calls a model.</li>
          <li>Collected content is a sample of linked items, not a complete creator library or provider lifetime history.</li>
          <li>Zero is distinct from missing, unavailable, unsupported, withheld, and insufficient data.</li>
          <li>Instagram and YouTube engagement use different measurement bases and are not ranked as equivalent.</li>
          <li>Creator-level subjects with multiple accounts do not invent combined audience totals.</li>
          <li>Pending human verification and low classification coverage remain explicit limitations when genres are incomplete.</li>
          <li>YouTube-derived analytics stay subject to existing withheld and unsupported restrictions.</li>
          <li>AI analysis appears only after an authorized Generate AI Comparison request stores a report. Interpretations are not substitutes for measured platform data.</li>
          {(warnings || []).map((warning) => (
            <li key={warning.code || warning.message}>{warning.message}</li>
          ))}
          {(aiLimitations || []).map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </div>
    </details>
  );
}
