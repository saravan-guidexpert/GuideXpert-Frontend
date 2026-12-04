export default function ClassificationNotice({ sampleNote = '' }) {
  return (
    <div className="ugc-genre-notice" role="status">
      <strong>Stored intelligence only</strong>
      <span>{sampleNote || 'These figures describe the collected sample, not a live classification run.'} Execution is unavailable.</span>
      <a href="#genre-methodology">Methodology</a>
    </div>
  );
}
