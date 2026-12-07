/** Layout-matched placeholders. They carry no data and no invented numbers. */
function Bar({ width = '100%', height = 12, className = '' }) {
  return <span className={`cx-skel ${className}`.trim()} style={{ width, height }} aria-hidden="true" />;
}

export default function ContentSkeleton({ label = 'Loading content analytics' }) {
  return (
    <div className="cx-skeleton" role="status" aria-busy="true">
      <span className="ugc-sr">{label}</span>

      <section className="cx-panel cx-hero" aria-hidden="true">
        <div className="cx-hero-media"><span className="cx-skel cx-skel-media" /></div>
        <div className="cx-hero-body">
          <Bar width="160px" height={12} />
          <Bar width="70%" height={28} />
          <Bar width="220px" height={12} />
          <div className="cx-skel-row"><Bar width="84px" height={24} /><Bar width="132px" height={24} /><Bar width="96px" height={24} /></div>
          <div className="cx-skel-metrics">
            {[0, 1, 2, 3].map((index) => (
              <div key={index}><Bar width="56px" height={11} /><Bar width="90px" height={28} /></div>
            ))}
          </div>
          <div className="cx-skel-row"><Bar width="38%" height={36} /></div>
        </div>
      </section>

      <div className="cx-workspace" aria-hidden="true">
        <section className="cx-panel">
          <Bar width="180px" height={16} />
          <Bar height={12} className="cx-skel-gap" />
          <Bar width="92%" height={12} />
          <Bar width="64%" height={12} />
          <div className="cx-skel-row cx-skel-gap"><Bar width="30%" height={40} /><Bar width="30%" height={40} /><Bar width="30%" height={40} /></div>
        </section>
        <section className="cx-panel">
          <Bar width="150px" height={16} />
          <Bar width="40%" height={28} className="cx-skel-gap" />
          <Bar height={12} />
          <Bar height={12} />
          <Bar width="80%" height={12} />
        </section>
      </div>

      <section className="cx-panel" aria-hidden="true">
        <Bar width="160px" height={16} />
        <Bar height={64} className="cx-skel-gap" />
      </section>
    </div>
  );
}
