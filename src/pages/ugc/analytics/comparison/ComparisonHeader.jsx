import { LuHistory } from 'react-icons/lu';

export default function ComparisonHeader({ onOpenReports }) {
  return (
    <header className="ugc-cmp-header">
      <div className="ugc-cmp-header-copy">
        <p className="ugc-cmp-eyebrow">Creator intelligence</p>
        <h1>
          Compare influencers
          <span className="ugc-cmp-period">.</span>
        </h1>
        <p>Evaluate creator performance and build an evidence-based campaign shortlist.</p>
      </div>
      <button type="button" className="ugc-cmp-btn" onClick={onOpenReports} aria-label="Saved reports">
        <LuHistory size={14} aria-hidden="true" />
        Saved reports
      </button>
    </header>
  );
}
