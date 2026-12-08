import { Panel, MetricValue, SubjectLegend } from './Panel';
import {
  metricForSubject,
  metricState,
  subjectRowsOf,
} from './helpers';

const ROWS = [
  {
    id: 'followerMeanEngagement',
    label: 'Mean follower-based engagement',
    percent: true,
    definition: '(likes + comments) / followers × 100. Instagram only.',
  },
  {
    id: 'viewMeanEngagement',
    label: 'Mean view-based engagement',
    percent: true,
    definition: 'Mean of per-item (likes + comments) / views × 100.',
  },
  {
    id: 'subscriberMeanEngagement',
    label: 'Mean subscriber-based interaction',
    percent: true,
    definition: '(likes + comments) / subscribers × 100. YouTube only.',
  },
  {
    id: 'likesAverage',
    label: 'Average observed likes',
    percent: false,
    definition: 'Mean of usable like observations.',
  },
  {
    id: 'viewsAverage',
    label: 'Average observed views',
    percent: false,
    definition: 'Mean of usable view observations.',
  },
  {
    id: 'commentsAverage',
    label: 'Average observed comments',
    percent: false,
    definition: 'Mean of usable comment observations.',
  },
];

export default function EngagementComparison({ report }) {
  const rows = subjectRowsOf(report);
  const legend = rows.map((row) => ({ key: row.key, name: row.creator?.displayName, color: row.color }));

  return (
    <Panel
      className="ugc-cmp-engagement"
      title="Engagement comparison"
      subtitle="Equivalent definitions only. No invented engagement score."
      actions={<span className="ugc-cmp-panel-tag">Stored rates</span>}
    >
      {rows.length === 0 ? (
        <p className="ugc-cmp-note">No subjects are available for engagement comparison.</p>
      ) : (
        <>
          <SubjectLegend subjects={legend} />
          <div className="ugc-cmp-table-scroll">
            <table className="ugc-cmp-compare-table">
              <thead>
                <tr>
                  <th scope="col">Metric</th>
                  {rows.map((row) => (
                    <th scope="col" key={row.key} title={row.creator?.displayName}>
                      <i style={{ background: row.color }} aria-hidden="true" />
                      <span>{row.creator?.displayName || 'Creator'}</span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {ROWS.map((row) => (
                  <tr key={row.id}>
                    <th scope="row" title={row.definition}>{row.label}</th>
                    {rows.map((subject) => {
                      const metric = metricForSubject(subject, row.id);
                      const state = metricState(metric, row.percent);
                      return (
                        <td key={subject.key}>
                          <MetricValue state={state} />
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="ugc-cmp-footnote">
            Follower-based and view-based rates use different denominators. A higher percentage is not an overall ranking.
          </p>
        </>
      )}
    </Panel>
  );
}
