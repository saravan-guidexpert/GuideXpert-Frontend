const LINES = [
  ['apiConnectivity', { verified: 'API connectivity verified', not_recorded: 'API connectivity is not recorded' }],
  ['liveIngestion', { pending: 'Live ingestion pending' }],
  ['rawMetrics', { subject_to_standard_retention: 'Raw provider metrics follow the 30-day retention rule' }],
  ['derivedAnalytics', { approval_pending: 'Derived analytics approval pending', approved: 'Derived analytics approved' }],
  ['extendedRetention', { approval_pending: 'Extended historical retention approval pending', approved: 'Extended retention approved' }],
  ['liveSynchronization', { disabled: 'Live synchronization disabled' }],
  ['expiredData', { suppressed: 'Expired API data is suppressed' }],
];

export default function YouTubePolicyNotice({ policy }) {
  if (!policy) return null;
  return (
    <section className="ugc-policy" aria-label="YouTube policy status">
      <h2 className="ugc-policy-title">YouTube data policy</h2>
      <ul className="ugc-policy-list">
        {LINES.map(([key, labels]) => {
          const pending = /pending|disabled|not_recorded/.test(String(policy[key] || ''));
          return (
            <li key={key} className={pending ? 'is-pending' : 'is-ok'}>{labels[policy[key]] || 'Unavailable'}</li>
          );
        })}
      </ul>
      <p className="ugc-policy-note">Remaining project quota is not confirmed. This notice does not add a new observation.</p>
    </section>
  );
}
