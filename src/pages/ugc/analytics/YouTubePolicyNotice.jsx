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
    <section className="rounded-lg border border-slate-200 bg-white p-4" aria-label="YouTube policy status">
      <h2 className="text-sm font-semibold text-slate-900">YouTube data policy</h2>
      <ul className="mt-2 grid gap-1 text-sm text-slate-700 sm:grid-cols-2">
        {LINES.map(([key, labels]) => (
          <li key={key}>{labels[policy[key]] || 'Unavailable'}</li>
        ))}
      </ul>
      <p className="mt-2 text-xs text-slate-500">Remaining project quota is not confirmed. This notice does not add a new observation.</p>
    </section>
  );
}
