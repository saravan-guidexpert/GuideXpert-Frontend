import { useEffect, useRef, useState } from 'react';
import { listUgcDeletionRequests, createUgcDeletionRequest, processUgcDeletionRequest } from '../../../utils/adminApi';
import { formatTimestamp } from '../analytics/format';
import { OpsAlert, OpsEmpty, OpsSurface } from './operationsUi';

const STATUS = {
  verification_required: 'Verification required',
  pending: 'Pending',
  processing: 'Processing',
  completed: 'Completed',
  failed: 'Failed',
  overdue: 'Overdue',
};

function ActionDialog({ request, busy, onClose, onConfirm }) {
  const closeRef = useRef(null);
  useEffect(() => {
    closeRef.current?.focus();
    function onKeyDown(event) {
      if (event.key === 'Escape') onClose();
    }
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [onClose]);
  if (!request) return null;
  return (
    <div className="al-modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="al-modal" role="dialog" aria-modal="true" aria-labelledby="privacy-action-title" aria-describedby="privacy-action-copy">
        <button ref={closeRef} className="al-icon-button" type="button" aria-label="Close" onClick={onClose}>×</button>
        <p className="ops-eyebrow">Privacy request</p>
        <h2 id="privacy-action-title">Review processing</h2>
        <p id="privacy-action-copy">Independent subject verification remains required. This review does not delete content from Instagram or YouTube.</p>
        <div className="al-modal-actions">
          <button className="ops-btn is-ghost" type="button" disabled={busy} onClick={onClose}>Cancel</button>
          <button className="ops-btn" type="button" disabled={busy} onClick={() => onConfirm(request.requestKey)}>
            {busy ? 'Reviewing…' : 'Review request'}
          </button>
        </div>
      </section>
    </div>
  );
}

export default function PrivacyRequestsTab() {
  const [requests, setRequests] = useState([]);
  const [draft, setDraft] = useState({ creatorId: '', accountId: '', requestKey: '' });
  const [error, setError] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [selected, setSelected] = useState(null);

  async function load(signal) {
    const result = await listUgcDeletionRequests(undefined, signal ? { signal } : {});
    if (result.aborted) return;
    if (!result.success) {
      setError(result.message || 'Privacy requests could not be loaded.');
      return;
    }
    setError('');
    setRequests(result.data.requests || []);
    setNote(result.data.note || '');
  }

  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => load(controller.signal), 0);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, []);

  async function record(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    const result = await createUgcDeletionRequest({ ...draft, scope: 'stored_api_data' });
    setBusy(false);
    if (!result.success) {
      setError(result.message || 'The privacy request was not recorded.');
      return;
    }
    setDraft({ creatorId: '', accountId: '', requestKey: '' });
    await load();
  }

  async function review(requestKey) {
    setBusy(true);
    setSelected(null);
    setError('');
    const result = await processUgcDeletionRequest(requestKey);
    setBusy(false);
    await load();
    if (!result.success) setError(result.message || 'Stored GuideXpert data was not deleted.');
  }

  return (
    <div className="al-stack">
      <OpsAlert message={error} />
      <div className="ops-grid-equal">
        <OpsSurface title="Record a privacy request" meta="Stored GuideXpert data only">
          <form className="al-privacy-form" onSubmit={record}>
            <label className="ops-field"><span>Creator ID</span><input value={draft.creatorId} onChange={(event) => setDraft({ ...draft, creatorId: event.target.value })} autoComplete="off" required disabled={busy} /></label>
            <label className="ops-field"><span>Account ID</span><input value={draft.accountId} onChange={(event) => setDraft({ ...draft, accountId: event.target.value })} autoComplete="off" required disabled={busy} /></label>
            <label className="ops-field"><span>Request key</span><input value={draft.requestKey} onChange={(event) => setDraft({ ...draft, requestKey: event.target.value })} autoComplete="off" required disabled={busy} /></label>
            <button className="ops-btn" type="submit" disabled={busy}>{busy ? 'Recording…' : 'Record request'}</button>
          </form>
          <div className="al-privacy-note">
            <strong>Independent subject verification required</strong>
            <p>Creator registration, GuideXpert account verification and administrator privileges do not establish ownership of an external social account.</p>
            <p>{note || 'Recording a request does not authorize processing. Source accounts and content on Instagram and YouTube are not changed.'}</p>
          </div>
        </OpsSurface>

        <OpsSurface title="Privacy request register" meta={`${requests.length} shown`}>
          {requests.length === 0 ? <OpsEmpty>No privacy requests recorded</OpsEmpty> : (
            <div className="ops-table-wrap">
              <table className="ops-table">
                <thead><tr><th scope="col">Request</th><th scope="col">Status</th><th scope="col">Recorded</th><th scope="col">Deadline</th><th scope="col">Account</th><th scope="col">Action</th></tr></thead>
                <tbody>{requests.map((request) => (
                  <tr key={request.requestKey}>
                    <th scope="row" data-label="Request">{request.requestKey}</th>
                    <td data-label="Status"><span className={`ops-status is-${request.displayStatus === 'completed' ? 'ok' : request.displayStatus === 'failed' || request.displayStatus === 'overdue' ? 'danger' : 'pending'}`}>{STATUS[request.displayStatus] || request.displayStatus}</span></td>
                    <td data-label="Recorded">{formatTimestamp(request.recordedAt)}</td>
                    <td data-label="Deadline">{formatTimestamp(request.dueAt)}</td>
                    <td data-label="Account">{request.platform || 'Account'} · {request.accountId}</td>
                    <td data-label="Action">{request.status === 'completed' ? <span className="ops-status is-ok">Completed</span> : <button className="ops-btn is-ghost" type="button" disabled={busy} onClick={() => setSelected(request)}>Review processing</button>}</td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
          )}
        </OpsSurface>
      </div>
      <ActionDialog request={selected} busy={busy} onClose={() => setSelected(null)} onConfirm={review} />
    </div>
  );
}
