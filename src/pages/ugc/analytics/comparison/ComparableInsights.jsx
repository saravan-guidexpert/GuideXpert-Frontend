import { LuBadgeInfo, LuLightbulb } from 'react-icons/lu';
import { Panel } from './Panel';
import { humanize } from './helpers';

export default function ComparableInsights({ report }) {
  const insights = report?.insights || [];
  const overall = report?.rankings?.overall;
  const warnings = report?.warnings || [];

  return (
    <Panel
      className="ugc-cmp-insights"
      title="Comparable insights"
      subtitle="Deterministic statements calculated from the stored sample."
      actions={<span className="ugc-cmp-panel-tag">No model call</span>}
    >
      {insights.length === 0 ? (
        <div className="ugc-cmp-note" role="status">
          <strong>No deterministic insight was produced</strong>
          <p>The stored sample is too limited for a comparable statement. Nothing is inferred to fill the gap.</p>
        </div>
      ) : (
        <ol className="ugc-cmp-insight-list">
          {insights.map((insight, index) => (
            <li key={insight.id || `${index}-${insight.statement}`}>
              <span className="ugc-cmp-insight-icon" aria-hidden="true">
                <LuLightbulb size={14} />
              </span>
              <div>
                <p>{insight.statement}</p>
                {(insight.metricIds || []).length ? (
                  <span className="ugc-cmp-insight-metrics">
                    {(insight.metricIds || []).map((metricId) => humanize(metricId)).join(' · ')}
                  </span>
                ) : null}
              </div>
            </li>
          ))}
        </ol>
      )}

      <div className="ugc-cmp-ranking-note">
        <span className="ugc-cmp-ranking-icon" aria-hidden="true">
          <LuBadgeInfo size={15} />
        </span>
        <div>
          <strong>Overall ranking · {humanize(overall?.status || 'unsupported')}</strong>
          <p>{overall?.reason || 'No overall influencer ranking or campaign score is calculated.'}</p>
        </div>
      </div>

      {warnings.length ? (
        <ul className="ugc-cmp-warning-list" aria-label="Comparison warnings">
          {warnings.map((warning) => (
            <li key={warning.code || warning.message}>{warning.message}</li>
          ))}
        </ul>
      ) : null}
    </Panel>
  );
}
