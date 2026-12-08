import { LuHistory, LuShieldCheck } from 'react-icons/lu';

export default function ComparisonHeader({ onOpenReports }) {
  return (
    <header className="ugc-cmp-header">
      <div className="ugc-cmp-header-copy">
        <span className="ugc-cmp-eyebrow">
          <i aria-hidden="true" />
          Creator intelligence · UGC analytics
        </span>
        <h1>
          Compare influencers
          <span className="ugc-cmp-period">.</span>
        </h1>
        <p>
          Build an evidence-based shortlist from stored platform observations. Missing data is never
          filled in, scored, or ranked as zero.
        </p>
      </div>
      <div className="ugc-cmp-header-actions">
        <span className="ugc-cmp-trust">
          <LuShieldCheck size={14} aria-hidden="true" />
          Stored evidence only
        </span>
        <button type="button" className="ugc-cmp-btn" onClick={onOpenReports} aria-label="Saved reports">
          <LuHistory size={14} aria-hidden="true" />
          Saved reports
        </button>
      </div>
    </header>
  );
}
