import { useEffect, useState } from 'react';
import { createUgcDeletionRequest, listUgcDeletionRequests, processUgcDeletionRequest } from '../../../utils/adminApi';
import { formatTimestamp } from '../analytics/format';
import {
  OpsAlert,
  OpsEmpty,
  OpsNotice,
  OpsPageHeader,
  OpsSurface,
  OpsTechnicalDetails,
  ShieldIcon,
} from './operationsUi';
import './operationsCenter.css';

const STATUS = {
  verification_required: 'Verification required',
  pending: 'Pending',
  processing: 'Processing',
  completed: 'Completed',
  failed: 'Failed',
  overdue: 'Overdue',
};

const STATUS_TONE = {
  verification_required: 'warning',
  pending: 'pending',
  processing: 'pending',
  completed: 'ok',
  failed: 'danger',
  overdue: 'danger',
};

const LIFECYCLE = [
  {
    title: 'Request recorded',
    copy: 'An administrator registers the intent to remove stored GuideXpert data.',
  },
  {
    title: 'Independent subject verification',
    copy: 'Ownership of the associated channel or account must be verified separately.',
  },
  {
    title: 'Authorized processing',
    copy: 'Stored GuideXpert rows are reviewed only after verification authorizes processing.',
  },
  {
    title: 'Completion',
    copy: 'Completion is recorded only when the authorized deletion of stored data succeeds.',
  },
];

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
      if (result.aborted) return;
      if (!result.success) {
        setError(result.message || 'Deletion requests could not be loaded.');
        return;
      }
      setError('');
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
    setError('');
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
    setError('');
    const result = await processUgcDeletionRequest(requestKey);
    setBusy(false);
    await load();
    if (!result || result.success !== true) {
      setError((result && result.message) || 'Stored data was not deleted.');
    }
  }

  return (
    <div className="ops">
      <OpsPageHeader
        eyebrow="Privacy & governance"
        title="Data deletion"
        description="Manage requests to remove stored GuideXpert data."
      />

      <OpsNotice title="Independent subject verification required" icon={<ShieldIcon size={16} />}>
        <p>Recording a request does not authorize deletion. Registering a creator does not establish ownership of the associated YouTube channel.</p>
        <p>Deleting stored GuideXpert data does not delete the channel, videos, or statistics from YouTube.</p>
      </OpsNotice>

      <OpsAlert message={error} />

      <div className="ops-grid">
        <OpsSurface title="Record a request" meta="Does not delete immediately">
          <form className="ops-composer" onSubmit={record}>
            <div className="ops-fields">
              <label className="ops-field">
                <span>Creator ID</span>
                <input
                  value={draft.creatorId}
                  onChange={(event) => setDraft({ ...draft, creatorId: event.target.value })}
                  autoComplete="off"
                  required
                  disabled={busy}
                />
              </label>
              <label className="ops-field">
                <span>Account ID</span>
                <input
                  value={draft.accountId}
                  onChange={(event) => setDraft({ ...draft, accountId: event.target.value })}
                  autoComplete="off"
                  required
                  disabled={busy}
                />
              </label>
              <label className="ops-field is-wide">
                <span>Request key</span>
                <input
                  value={draft.requestKey}
                  onChange={(event) => setDraft({ ...draft, requestKey: event.target.value })}
                  autoComplete="off"
                  required
                  disabled={busy}
                />
              </label>
            </div>
            <div className="ops-actions">
              <button className="ops-btn" type="submit" disabled={busy}>
                {busy ? 'Recording…' : 'Record request'}
              </button>
            </div>
          </form>
        </OpsSurface>

        <OpsSurface title="Request lifecycle" meta="Explanatory workflow">
          <ol className="ops-lifecycle">
            {LIFECYCLE.map((step, index) => (
              <li key={step.title}>
                <span className="ops-step-index">{String(index + 1).padStart(2, '0')}</span>
                <div>
                  <strong>{step.title}</strong>
                  <p>{step.copy}</p>
                </div>
              </li>
            ))}
          </ol>
        </OpsSurface>
      </div>

      <OpsSurface title="Request register" meta={requests.length ? `${requests.length} recorded` : 'No active queue'}>
        {requests.length === 0 ? (
          <OpsEmpty>No deletion requests recorded</OpsEmpty>
        ) : (
          <div className="ops-table-wrap">
            <table className="ops-table">
              <thead>
                <tr>
                  <th scope="col">Request</th>
                  <th scope="col">Status</th>
                  <th scope="col">Recorded</th>
                  <th scope="col">Deadline</th>
                  <th scope="col">Account</th>
                  <th scope="col">Action</th>
                </tr>
              </thead>
              <tbody>
                {requests.map((request) => {
                  const tone = STATUS_TONE[request.displayStatus] || 'muted';
                  const label = STATUS[request.displayStatus] || request.displayStatus;
                  return (
                    <tr key={request.requestKey}>
                      <th scope="row" data-label="Request">{request.requestKey}</th>
                      <td data-label="Status">
                        <span className={`ops-status is-${tone}`}>{label}</span>
                      </td>
                      <td data-label="Recorded">{formatTimestamp(request.recordedAt)}</td>
                      <td data-label="Deadline">{formatTimestamp(request.dueAt)}</td>
                      <td data-label="Account">{request.platform || 'Account'} · {request.accountId}</td>
                      <td data-label="Action">
                        {request.status === 'completed' ? (
                          <span className="ops-status is-ok">Completed</span>
                        ) : (
                          <button
                            className="ops-btn is-ghost"
                            type="button"
                            disabled={busy}
                            onClick={() => processRequest(request.requestKey)}
                          >
                            Review processing
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </OpsSurface>

      <OpsSurface title="Data deletion scope & verification">
        <div className="ops-method">
          <p>
            Requests cover stored GuideXpert API data only. Provider platforms retain their own copies of channels, videos, and statistics.
          </p>
          {note ? <p>{note}</p> : (
            <p>
              An administrator who registered a creator is not the YouTube channel owner. Processing stays blocked until independent subject verification exists.
            </p>
          )}
        </div>
        <OpsTechnicalDetails summary="Verification limitations">
          <ul>
            <li>Recording a request does not authorize deletion.</li>
            <li>Creator registration is not treated as ownership evidence.</li>
            <li>Super Admin privileges do not bypass subject verification.</li>
            <li>YouTube channel content is never deleted through this workspace.</li>
          </ul>
        </OpsTechnicalDetails>
      </OpsSurface>
    </div>
  );
}
