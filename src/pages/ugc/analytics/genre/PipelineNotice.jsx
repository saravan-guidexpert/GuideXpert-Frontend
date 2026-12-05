import { pipelineNotice } from './executionMonitor';

export default function PipelineNotice({ pipeline }) {
  const notice = pipelineNotice(pipeline);
  if (!notice) return null;
  return (
    <section className="ugc-ops-blocker" role="status" aria-label="Classification pipeline status">
      <div className="ugc-ops-blocker-head">
        <strong>{notice.title}</strong>
        <p>{notice.message}</p>
      </div>
      <ol className="ugc-ops-blocker-gates">
        {notice.gates.map((gate) => (
          <li key={gate.id} className={gate.open ? 'is-open' : 'is-blocked'} data-blocking={gate.id === notice.blockedId ? 'true' : undefined}>
            <span className="ugc-ops-blocker-dot" aria-hidden="true" />
            <span>
              <b>{gate.label}</b>
              {gate.open ? <em>Open</em> : <em>{gate.message || 'Blocked'}</em>}
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}
