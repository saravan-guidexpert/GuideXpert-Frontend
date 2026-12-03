import { useEffect, useState } from 'react';
import { createUgcDeletionRequest, listUgcDeletionRequests, processUgcDeletionRequest } from '../../../utils/adminApi';
import { formatTimestamp } from '../analytics/format';
import { ErrorState } from '../analytics/ui';

const STATUS = {
  verification_required: 'Verification required',
  pending: 'Pending',
  processing: 'Processing',
  completed: 'Completed',
  failed: 'Failed',
  overdue: 'Overdue',
};

export default function DeletionPage() {
  const [requests, setRequests] = useState([]);
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [draft, setDraft] = useState({ creatorId: '', accountId: '', requestKey: '' });
  const [busy, setBusy] = useState(false);

  function load() {
    return listUgcDeletionRequests().then((result) => {
      if (!result.success) {
        setError(result.message || 'Deletion requests could not be loaded.');
        return;
      }
      setRequests(result.data.requests || []);
      setNote(result.data.note || '');
    });
  }

  useEffect(() => {
    const controller = new AbortController();
    listUgcDeletionRequests(undefined, { signal: controller.signal }).then((result) => {
      if (!result.success) {
        setError(result.message || 'Deletion requests could not be loaded.');
        return;
      }
      setRequests(result.data.requests || []);
      setNote(result.data.note || '');
    });
    return () => controller.abort();
  }, []);

  async function record(event) {
    event.preventDefault();
    const confirmed = window.confirm('Record a stored-data deletion request? This does not delete anything on YouTube, and processing stays blocked until the channel owner can be verified.');
    if (!confirmed) return;
    setBusy(true);
    const result = await createUgcDeletionRequest({ ...draft, scope: 'stored_api_data' });
    setBusy(false);
    if (!result.success) {
      setError(result.message || 'The deletion request was not recorded.');
      return;
    }
    setDraft({ creatorId: '', accountId: '', requestKey: '' });
    await load();
  }

  async function processRequest(requestKey) {
    const confirmed = window.confirm('Attempt processing? Stored GuideXpert rows are deleted only after subject verification. This does not delete the YouTube channel.');
    if (!confirmed) return;
    setBusy(true);
    const result = await processUgcDeletionRequest(requestKey);
    setBusy(false);
    await load();
    if (!result || result.success !== true) {
      setError((result && result.message) || 'Stored data was not deleted.');
    }
  }

  return (
    <div className="ugc-page ugc-ops">
      <header>
        <p className="ugc-kicker">Operations</p>
        <h1>Data deletion</h1>
        <p>Deleting stored GuideXpert data does not delete the channel, videos, or statistics from YouTube.</p>
        <p>The administrator who registered a creator is not the YouTube channel owner. Requests stay in verification required until that gap is resolved.</p>
      </header>
      {note ? <p className="ugc-ops-note">{note}</p> : null}
      {error ? <ErrorState message={error} /> : null}
      <form className="ugc-panel ugc-ops-filters" onSubmit={record}>
        <label>Creator id<input value={draft.creatorId} onChange={(event) => setDraft({ ...draft, creatorId: event.target.value })} required /></label>
        <label>Account id<input value={draft.accountId} onChange={(event) => setDraft({ ...draft, accountId: event.target.value })} required /></label>
        <label>Request key<input value={draft.requestKey} onChange={(event) => setDraft({ ...draft, requestKey: event.target.value })} required /></label>
        <button className="ugc-btn" type="submit" disabled={busy}>Record request</button>
      </form>
      <section className="ugc-panel">
        <h2>Requests</h2>
        {requests.length === 0 ? <p>No deletion requests are recorded.</p> : (
          <div className="ugc-compare-scroll">
            <table className="ugc-compare-table">
              <thead>
                <tr>
                  <th>Request</th><th>Status</th><th>Recorded</th><th>Deadline</th><th>Account</th><th>Action</th>
                </tr>
              </thead>
              <tbody>
                {requests.map((request) => (
                  <tr key={request.requestKey}>
                    <th scope="row">{request.requestKey}</th>
                    <td>{STATUS[request.displayStatus] || request.displayStatus}</td>
                    <td>{formatTimestamp(request.recordedAt)}</td>
                    <td>{formatTimestamp(request.dueAt)}</td>
                    <td>{request.platform || 'Account'} · {request.accountId}</td>
                    <td>
                      {request.status === 'completed' ? 'Completed' : (
                        <button className="ugc-btn" type="button" disabled={busy} onClick={() => processRequest(request.requestKey)}>Review processing</button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
