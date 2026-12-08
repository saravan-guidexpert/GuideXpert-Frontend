import { LuChevronDown, LuShieldCheck } from 'react-icons/lu';

const LINES = [
  ['apiConnectivity', { verified: 'API connectivity verified', not_recorded: 'API connectivity is not recorded' }],
  ['liveIngestion', { pending: 'Live ingestion pending' }],
  ['rawMetrics', { subject_to_standard_retention: 'Raw provider metrics follow the 30-day retention rule' }],
  ['derivedAnalytics', { approval_pending: 'Derived analytics approval pending', approved: 'Derived analytics approved' }],
  ['extendedRetention', { approval_pending: 'Extended historical retention approval pending', approved: 'Extended retention approved' }],
  ['liveSynchronization', { disabled: 'Live synchronization disabled' }],
  ['expiredData', { suppressed: 'Expired API data is suppressed' }],
];

function policyRows(policy) {
  // Approvals that are not being pursued are not shown as outstanding work.
  return LINES.filter(([key]) => policy[key] !== 'approval_pending').map(([key, labels]) => {
    const value = String(policy[key] || '');
    return {
      key,
      text: labels[policy[key]] || 'Unavailable',
      pending: /pending|disabled|not_recorded/.test(value),
    };
  });
}

export default function YouTubePolicyNotice({ policy, compact = false }) {
  if (!policy) return null;
  const rows = policyRows(policy);
  const pendingCount = rows.filter((row) => row.pending).length;

  if (compact) {
    return (
      <details className="ugc-policy is-compact">
        <summary>
          <span className="ugc-policy-badge" aria-hidden="true">
            <LuShieldCheck size={14} />
          </span>
          <span className="ugc-policy-summary-copy">
            <strong>YouTube data policy</strong>
            <span>
              {pendingCount
                ? `${pendingCount} policy item${pendingCount === 1 ? '' : 's'} pending or restricted`
                : 'All policy checks recorded'}
            </span>
          </span>
          <span className="ugc-policy-chevron" aria-hidden="true">
            <LuChevronDown size={14} />
          </span>
        </summary>
        <div className="ugc-policy-compact-body">
          <ul className="ugc-policy-list">
            {rows.map((row) => (
              <li key={row.key} className={row.pending ? 'is-pending' : 'is-ok'}>{row.text}</li>
            ))}
          </ul>
          <p className="ugc-policy-note">Remaining project quota is not confirmed. This notice does not add a new observation.</p>
        </div>
      </details>
    );
  }

  return (
    <section className="ugc-policy" aria-label="YouTube policy status">
      <h2 className="ugc-policy-title">YouTube data policy</h2>
      <ul className="ugc-policy-list">
        {rows.map((row) => (
          <li key={row.key} className={row.pending ? 'is-pending' : 'is-ok'}>{row.text}</li>
        ))}
      </ul>
      <p className="ugc-policy-note">Remaining project quota is not confirmed. This notice does not add a new observation.</p>
    </section>
  );
}
