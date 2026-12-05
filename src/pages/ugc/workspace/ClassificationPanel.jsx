import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getUgcClassificationStatus } from '../../../utils/adminApi';
import { formatNumber, formatTimestamp } from '../analytics/format';
import { OpsAlert, OpsLoading, OpsRows, OpsSurface, OpsTechnicalDetails } from './operationsUi';

function usd(value) {
  const number = Number(value);
  return Number.isFinite(number) ? `$${number.toFixed(number >= 0.01 ? 4 : 6)}` : 'Unavailable';
}

/**
 * Automatic genre classification: state, pipeline counts, audio coverage, attempts and informational spend.
 * Read-only. Classification runs automatically; pausing it is done from Automation settings.
 */
export default function ClassificationPanel() {
  const [view, setView] = useState(null);
  const [error, setError] = useState('');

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

  if (error) return <OpsAlert message={error} />;
  if (!view) return <OpsLoading label="Loading automatic classification status" />;

  const pipeline = view.pipeline || {};
  const audio = view.audioEvidence || {};
  const expenditure = view.expenditure;
  const financials = view.financialsIncluded === true;
  const emergencyPaused = view.automatic?.emergencyPaused === true;
  const hidden = 'Requires financial access';

  return (
    <section className="ops-classification" aria-label="Automatic genre classification">
      <div className="ops-surface-head" style={{ marginBottom: 10 }}>
        <h2>Automatic genre classification</h2>
        <p>Every eligible new Instagram post is classified automatically</p>
      </div>

      <div className="ops-grid-equal">
        <OpsSurface title="Automation" meta={emergencyPaused ? 'Emergency pause on' : undefined}>
          <OpsRows rows={[
            { label: 'Automatic classification', value: emergencyPaused ? 'Paused by the environment' : 'Running', tone: emergencyPaused ? 'warning' : 'ok' },
            { label: 'New posts', value: 'Queued as soon as they are collected', tone: 'muted' },
            { label: 'Historical posts', value: 'Classified only when chosen for the collection', tone: 'muted' },
            { label: 'AI comparison', value: 'Only when an administrator requests it', tone: 'muted' },
          ]}
          />
          <p style={{ marginTop: 12 }}>
            Pause, resume or stop all automation from <Link to="/ugc/admin/automation">Automation settings</Link>.
          </p>
          <OpsTechnicalDetails summary="Notes">
            <ul>
              <li>This page never starts a provider request.</li>
              <li>A post is never classified from its caption alone. Visual content needs its media.</li>
            </ul>
          </OpsTechnicalDetails>
        </OpsSurface>

        <OpsSurface title="Provider spend" meta={financials ? 'For information only' : 'Amounts hidden'}>
          <OpsRows rows={[
            { label: 'This month', value: financials && expenditure ? usd(expenditure.month?.totalUsd) : hidden, tone: 'muted' },
            { label: 'Today', value: financials && expenditure ? usd(expenditure.today?.totalUsd) : hidden, tone: 'muted' },
            { label: 'Cost per post', value: financials && expenditure ? usd(expenditure.costPerContentUsd) : hidden, tone: 'muted' },
            { label: 'Classification requests today', value: financials && expenditure ? formatNumber(expenditure.today?.classificationRequests || 0) : hidden, tone: 'muted' },
            { label: 'Transcription requests today', value: financials && expenditure ? formatNumber(expenditure.today?.transcriptionRequests || 0) : hidden, tone: 'muted' },
          ]}
          />
          {financials && expenditure ? (
            <OpsTechnicalDetails summary="Provider spend this month">
              <ul>
                <li>Confirmed from provider usage: {usd(expenditure.month?.confirmedUsd)}</li>
                <li>Estimated: {usd(expenditure.month?.estimatedUsd)}</li>
                <li>Unresolved: {usd(expenditure.month?.unresolvedUsd)}</li>
                <li>Spend never limits or blocks classification.</li>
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
