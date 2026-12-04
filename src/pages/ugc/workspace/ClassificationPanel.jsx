import { useCallback, useEffect, useState } from 'react';
import { getUgcClassificationStatus, postUgcClassificationPolicy } from '../../../utils/adminApi';
import { formatNumber, formatTimestamp } from '../analytics/format';
import { OpsAlert, OpsLoading, OpsRows, OpsSurface, OpsTechnicalDetails } from './operationsUi';

const STATUS_LABELS = {
  active: 'Active',
  paused: 'Paused',
  revoked: 'Revoked',
  expired: 'Expired',
  prepared_inactive: 'Prepared, not activated',
};

const STATUS_TONES = { active: 'ok', paused: 'warning', revoked: 'danger', expired: 'warning' };

function usd(value) {
  const number = Number(value);
  return Number.isFinite(number) ? `$${number.toFixed(number >= 0.01 ? 4 : 6)}` : 'Unavailable';
}

/**
 * Automatic genre classification: policy, budget, capacity, pipeline counts, audio coverage and attempts.
 * Read-only apart from the emergency pause and revoke controls, which can only stop spending.
 */
export default function ClassificationPanel() {
  const [view, setView] = useState(null);
  const [error, setError] = useState('');
  const [pending, setPending] = useState(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [actionError, setActionError] = useState('');

  const load = useCallback((signal) => {
    return getUgcClassificationStatus(undefined, { signal }).then((result) => {
      if (result.aborted) return;
      if (!result.success) {
        setError(result.message || 'Automatic classification status could not be loaded.');
        return;
      }
      setError('');
      setView(result.data);
    });
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal);
    return () => controller.abort();
  }, [load]);

  async function confirmAction() {
    if (!pending) return;
    setBusy(true);
    setActionError('');
    setNotice('');
    const result = await postUgcClassificationPolicy(pending, {
      reason: pending === 'pause' ? 'Paused from the provider control center.' : 'Revoked from the provider control center.',
    });
    setBusy(false);
    setPending(null);
    if (!result.success) {
      setActionError(result.status === 403
        ? 'Your account is not permitted to change the classification policy.'
        : (result.message || 'The policy state did not change.'));
      return;
    }
    setNotice(pending === 'pause' ? 'Automatic classification is paused. No new paid work will start.' : 'The recurring authorization is revoked. No new paid work will start.');
    await load();
  }

  if (error) return <OpsAlert message={error} />;
  if (!view) return <OpsLoading label="Loading automatic classification status" />;

  const policy = view.policy;
  const status = policy ? policy.status : 'prepared_inactive';
  const capacity = view.capacity;
  const pipeline = view.pipeline || {};
  const audio = view.audioEvidence || {};
  const expenditure = view.expenditure;
  const financials = view.financialsIncluded === true;
  const canPause = status === 'active';
  const canRevoke = status === 'active' || status === 'paused';
  const hidden = 'Requires financial access';

  return (
    <section className="ops-classification" aria-label="Automatic genre classification">
      <div className="ops-surface-head" style={{ marginBottom: 10 }}>
        <h2>Automatic genre classification</h2>
        <p>Newly discovered Instagram content, within a bounded budget</p>
      </div>

      <OpsAlert message={actionError} />
      {notice ? <p className="ops-chip is-muted" role="status">{notice}</p> : null}

      <div className="ops-grid-equal">
        <OpsSurface title="Authorization" meta={view.automatic?.emergencyPaused ? 'Emergency pause on' : undefined}>
          <OpsRows rows={[
            { label: 'Recurring policy', value: policy ? STATUS_LABELS[status] || status : 'Not prepared', tone: STATUS_TONES[status] || 'muted' },
            { label: 'Automatic spending', value: view.automatic?.spendable ? 'Enabled' : 'Off', tone: view.automatic?.spendable ? 'ok' : 'muted' },
            { label: 'Emergency pause', value: view.automatic?.emergencyPaused ? 'Paused' : 'Not paused', tone: view.automatic?.emergencyPaused ? 'warning' : 'muted' },
            ...(policy ? [
              { label: 'Expires', value: policy.expiresAt ? formatTimestamp(policy.expiresAt) : 'Not set', tone: 'muted' },
              { label: 'Automatic retries', value: policy.retries === 0 ? 'None' : String(policy.retries), tone: 'muted' },
              { label: 'Provider fallback', value: policy.providerFallback ? 'On' : 'Off', tone: 'muted' },
              { label: 'Historical reclassification', value: policy.reclassifyExisting || policy.historicalBackfill ? 'On' : 'Off', tone: 'muted' },
            ] : []),
            { label: 'AI comparison', value: 'Only when an administrator requests it', tone: 'muted' },
          ]}
          />
          {canPause || canRevoke ? (
            <div className="ops-actions" style={{ marginTop: 12 }}>
              {pending ? (
                <>
                  <span role="alert">{pending === 'pause' ? 'Pause all new automatic classification?' : 'Revoke the recurring authorization? It cannot be resumed from this page.'}</span>
                  <button type="button" className="ops-btn is-danger-ghost" disabled={busy} onClick={confirmAction}>
                    {pending === 'pause' ? 'Confirm pause' : 'Confirm revoke'}
                  </button>
                  <button type="button" className="ops-btn is-ghost" disabled={busy} onClick={() => setPending(null)}>Cancel</button>
                </>
              ) : (
                <>
                  {canPause ? <button type="button" className="ops-btn is-ghost" onClick={() => setPending('pause')}>Pause classification</button> : null}
                  {canRevoke ? <button type="button" className="ops-btn is-danger-ghost" onClick={() => setPending('revoke')}>Revoke authorization</button> : null}
                </>
              )}
            </div>
          ) : null}
          <OpsTechnicalDetails summary="Notes">
            <ul>
              <li>Activation and resume are owner-only server operations and are not available here.</li>
              <li>This page never starts a provider request.</li>
              {policy ? <li>Models: {policy.classificationModel} and {policy.transcriptionModel}.</li> : null}
            </ul>
          </OpsTechnicalDetails>
        </OpsSurface>

        <OpsSurface title="Budget and capacity" meta={financials ? undefined : 'Amounts hidden'}>
          <OpsRows rows={[
            { label: 'Monthly budget', value: financials && expenditure ? `${usd(expenditure.month?.committedUsd)} of ${usd(expenditure.limits?.monthlyCeilingUsd)} committed` : hidden, tone: 'muted' },
            { label: 'Spent today', value: financials && expenditure ? `${usd(expenditure.day?.committedUsd)} of ${usd(expenditure.limits?.dailyCeilingUsd)}` : hidden, tone: 'muted' },
            { label: 'Items still authorized today', value: capacity ? formatNumber(capacity.authorizedItemsRemaining) : 'No active policy', tone: capacity && capacity.authorizedItemsRemaining === 0 ? 'warning' : 'muted' },
            { label: 'Classification requests left today', value: capacity ? formatNumber(capacity.classificationRequestsRemainingToday) : 'No active policy', tone: 'muted' },
            { label: 'Transcription requests left today', value: capacity ? formatNumber(capacity.transcriptionRequestsRemainingToday) : 'No active policy', tone: 'muted' },
            { label: 'Concurrent jobs in flight', value: capacity ? `${formatNumber(capacity.inFlight)} (slots free: ${formatNumber(capacity.concurrentSlots)})` : 'No active policy', tone: 'muted' },
          ]}
          />
          {financials && expenditure ? (
            <OpsTechnicalDetails summary="Provider expenditure this month">
              <ul>
                <li>Confirmed from provider usage: {usd(expenditure.month?.confirmedUsd)}</li>
                <li>Estimated upper bound: {usd(expenditure.month?.estimatedUsd)}</li>
                <li>Unresolved exposure: {usd(expenditure.month?.unresolvedUsd)}</li>
                <li>Unsettled charges today: {formatNumber(expenditure.day?.unsettledCharges || 0)}</li>
              </ul>
            </OpsTechnicalDetails>
          ) : null}
        </OpsSurface>
      </div>

      <div className="ops-grid-equal">
        <OpsSurface title="Classification pipeline">
          <OpsRows rows={[
            { label: 'Pending media', value: formatNumber(pipeline.pendingMediaHandoffs || 0), tone: 'muted' },
            { label: 'Pending classifications', value: formatNumber(pipeline.pendingClassifications || 0), tone: 'muted' },
            { label: 'Successful', value: formatNumber(pipeline.successful || 0), tone: 'ok' },
            { label: 'Failed', value: formatNumber(pipeline.failed || 0), tone: pipeline.failed ? 'danger' : 'muted' },
            { label: 'Insufficient evidence', value: formatNumber(pipeline.insufficientEvidence || 0), tone: pipeline.insufficientEvidence ? 'warning' : 'muted' },
            { label: 'Blocked by budget', value: formatNumber(pipeline.budgetBlocked || 0), tone: pipeline.budgetBlocked ? 'warning' : 'muted' },
            { label: 'Ambiguous submissions', value: formatNumber(pipeline.ambiguousSubmissions || 0), tone: pipeline.ambiguousSubmissions ? 'warning' : 'muted' },
          ]}
          />
        </OpsSurface>

        <OpsSurface title="Audio evidence coverage" meta="Classified media">
          <OpsRows rows={[
            { label: 'Spoken text received', value: formatNumber(audio.withSpokenText || 0), tone: audio.withSpokenText ? 'ok' : 'muted' },
            { label: 'Transcription returned empty', value: formatNumber(audio.receivedEmpty || 0), tone: 'muted' },
            { label: 'No speech to transcribe', value: formatNumber(audio.noSpeechRequired || 0), tone: 'muted' },
            { label: 'No audio track', value: formatNumber(audio.noAudio || 0), tone: 'muted' },
            { label: 'Transcription failed or skipped', value: formatNumber(audio.failedOrMissing || 0), tone: audio.failedOrMissing ? 'warning' : 'muted' },
            { label: 'Before transcript tracking', value: formatNumber(audio.unrecorded || 0), tone: 'muted' },
          ]}
          />
        </OpsSurface>
      </div>

      <OpsSurface title="Delayed classification" meta="Each item keeps a visible reason">
        {(view.delayed?.statuses || []).length ? (
          <>
            <OpsRows rows={view.delayed.statuses.map((row) => ({
              label: row.label,
              value: formatNumber(row.count || 0),
              tone: row.count ? 'warning' : 'muted',
            }))}
            />
            <OpsTechnicalDetails summary="About expired media">
              <ul>
                <li>{view.delayed.mediaRecovery || 'Expired media is never recovered automatically.'}</li>
                <li>This page never starts a collection or a provider request.</li>
              </ul>
            </OpsTechnicalDetails>
          </>
        ) : <p className="ops-empty">No delayed classification is recorded.</p>}
      </OpsSurface>

      <OpsSurface title="Recent classification attempts" meta="Latest 10">
        {(view.recentAttempts || []).length ? (
          <OpsRows rows={view.recentAttempts.map((attempt, index) => ({
            label: `${attempt.platform || 'instagram'} · ${attempt.updatedAt ? formatTimestamp(attempt.updatedAt) : 'unknown time'} · ${index + 1}`,
            value: `${String(attempt.status || 'unknown').replace(/_/g, ' ')}${attempt.modelCalled ? ' · model called' : ''}${attempt.chargeState ? ` · charge ${String(attempt.chargeState).replace(/_/g, ' ')}` : ''}${attempt.errorCode ? ` · ${attempt.errorCode}` : ''}`,
            tone: attempt.ambiguous ? 'warning' : 'muted',
          }))}
          />
        ) : <p className="ops-empty">No classification attempts are recorded.</p>}
      </OpsSurface>
    </section>
  );
}
