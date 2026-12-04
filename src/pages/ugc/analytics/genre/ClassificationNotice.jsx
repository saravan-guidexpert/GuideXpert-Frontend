export default function ClassificationNotice({ sampleNote = '' }) {
  return (
    <div className="ugc-genre-notice" role="status">
      <strong>Stored intelligence only</strong>
      <span>Execution unavailable. These figures describe the collected sample, not a live classification run.</span>
      {sampleNote ? <span>{sampleNote}</span> : null}
      <a href="#genre-methodology">Methodology</a>
    </div>
  );
}
