import { useCallback, useEffect, useRef, useState } from 'react';
import {
  approveUgcHistoricalCollection,
  cancelUgcHistoricalCollection,
  getUgcHistoricalCollection,
  prepareUgcHistoricalCollection,
} from '../../utils/adminApi';
import './historicalCollection.css';

const RUNNING = ['authorized', 'queued', 'collecting', 'ingesting'];
const TERMINAL = ['completed', 'partially_completed', 'budget_exhausted', 'failed', 'cancelled'];
const RESUMABLE = ['partially_completed', 'budget_exhausted', 'failed', 'cancelled'];

const HISTORICAL_STATUS_LABELS = {
  requested: 'Requested',
  awaiting_verification: 'Awaiting verification',
  awaiting_cost_approval: 'Awaiting cost approval',
  authorized: 'Authorized',
  queued: 'Queued',
  collecting: 'Collecting',
  ingesting: 'Ingesting',
  partially_completed: 'Partially completed',
  completed: 'Completed',
  budget_exhausted: 'Budget exhausted',
  failed: 'Failed',
  cancelled: 'Cancelled',
};

const STOP_REASONS = {
  feed_exhausted: 'The provider reported the end of the feed.',
  budget_exhausted: 'The authorized amount was reached.',
  free_credit_exhausted: 'Free credit no longer covers another batch plus the safety buffer.',
  cancelled_by_operator: 'Stopped by an operator. Everything stored was kept.',
  ambiguous_submission: 'A request was sent but its result is unknown. It was not resubmitted, so its maximum charge stays counted until it is reconciled.',
  charge_unverified: 'The provider did not report a charge for the last batch, so the collection stopped to protect the budget.',
  checkpoint_stalled: 'The next position could not advance, so the collection stopped instead of repeating itself.',
  checkpoint_unavailable: 'The last batch had no usable publish dates, so there is no safe place to continue from.',
  batch_limit_reached: 'The batch limit for one collection was reached.',
  item_ceiling_reached: 'The maximum number of posts for one collection was reached.',
  ingestion_failed: 'A batch could not be stored after repeated attempts.',
  account_unavailable: 'The account is no longer active.',
};

function usd(value) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return '—';
  return value >= 1 ? `$${value.toFixed(2)}` : `$${value.toFixed(4)}`;
}

function count(value) {
  return typeof value === 'number' && Number.isFinite(value) ? value.toLocaleString('en-IN') : '—';
}

function stamp(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return `${date.toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })} IST`;
}

function day(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', year: 'numeric' });
}

function Fact({ label, children }) {
  return <div><dt>{label}</dt><dd>{children}</dd></div>;
}

function backgroundLine(collection) {
  const live = RUNNING.includes(collection.status);
  if (live && collection.inFlight) {
    return `The current batch is with the provider, up to ${count(collection.inFlight.items)} posts.`;
  }
  if (live && collection.error?.message) return collection.error.message;
  if (collection.stopReason) return STOP_REASONS[collection.stopReason] || collection.stopReason;
  if (live && collection.cancelRequested) return 'Cancelling after the current batch. Stored posts are kept.';
  if (live) return 'The collection is waiting for the next background check.';
  return 'The background is idle.';
}

function Progress({ collection }) {
  const { progress, spend, coverage, checkpoint } = collection;
  const live = RUNNING.includes(collection.status);
  const finished = TERMINAL.includes(collection.status);
  const background = backgroundLine(collection);
  const providerNote = live && collection.inFlight && collection.error?.message && collection.error.message !== background
    ? collection.error.message
    : '';
  return (
    <div className="ugc-hist-board" data-historical-live={live ? 'true' : 'false'}>
      <header className="ugc-hist-status">
        <p className={live ? 'ugc-hist-kicker is-live' : 'ugc-hist-kicker is-idle'}>{live ? 'Live' : 'Idle'}</p>
        <h3>{HISTORICAL_STATUS_LABELS[collection.status] || collection.status}</h3>
        <p>{background}</p>
        <p>
          Last update {stamp(collection.updatedAt)}.
          {live ? ' This page checks again every 10 seconds.' : ''}
        </p>
      </header>
      <ul className="ugc-hist-counts" aria-label="Collection counts">
        <li><span>Requested</span><strong>{count(collection.providerReportedPosts)}</strong></li>
        <li><span>Stored</span><strong>{count(progress.stored)}</strong></li>
        <li><span>Newly stored</span><strong>{count(progress.newlyStored)}</strong></li>
        <li><span>Remaining</span><strong>{finished ? '—' : count(progress.estimatedRemaining)}</strong></li>
      </ul>
      <dl className="ugc-inf-facts">
        <Fact label="Previously existing">{count(progress.previouslyExisting)}</Fact>
        <Fact label="Duplicates skipped">{count(progress.duplicates)}</Fact>
        <Fact label="Failed">{count(progress.failed)}</Fact>
        <Fact label="Collaborator posts">{count(progress.collaboratorContent)}</Fact>
        <Fact label="Current spend">{usd(spend.currentUsd)}{spend.unresolvedUsd > 0 ? ` plus ${usd(spend.unresolvedUsd)} unresolved` : ''}</Fact>
        <Fact label="Remaining authorized budget">{usd(spend.remainingAuthorizedUsd)}{collection.authorization ? ` of ${usd(collection.authorization.maxAuthorizedUsd)}` : ''}</Fact>
        <Fact label="Last checkpoint">{checkpoint?.savedAt ? `${stamp(checkpoint.savedAt)}${checkpoint.oldestPublishedAt ? `, posts back to ${day(checkpoint.oldestPublishedAt)}` : ''}` : 'No batch stored yet'}</Fact>
      </dl>
      {coverage?.message ? <p className="ugc-inf-callout" role="status">{coverage.message}</p> : null}
      {providerNote ? <p className="ugc-inf-hint">{providerNote}</p> : null}
      <p className="ugc-inf-hint">{collection.classification?.message}</p>
      <p className="ugc-inf-hint">{spend.basis}</p>
    </div>
  );
}

/**
 * Optional full historical collection. Opening this panel or choosing the option only reads stored state.
 * Nothing reaches the provider until an operator confirms a server-validated amount, and the dispatcher then
 * collects in small bounded batches.
 */
export default function HistoricalCollection({ accountId, variant = 'detail', onStateChange }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [edited, setEdited] = useState(null);
  const [confirmed, setConfirmed] = useState(false);
  const [partial, setPartial] = useState(false);
  const busyRef = useRef(false);
  const stateRef = useRef(onStateChange);
  useEffect(() => {
    stateRef.current = onStateChange;
  });

  const load = useCallback(async () => {
    const response = await getUgcHistoricalCollection(accountId);
    if (!response?.success) {
      setError(response?.message || 'The historical collection state could not be loaded.');
      return null;
    }
    setError('');
    setData(response.data);
    const status = response.data.collection?.status || null;
    stateRef.current?.({
      status,
      authorized: Boolean(response.data.collection?.authorization),
      activated: response.data.activated !== false,
    });
    return response.data;
  }, [accountId]);

  useEffect(() => {
    load();
  }, [load]);

  const collection = data?.collection || null;
  const status = collection?.status || null;
  const recommended = collection?.estimate?.recommendedAuthorizationUsd;

  useEffect(() => {
    if (status !== 'awaiting_cost_approval') {
      setEdited(null);
      setConfirmed(false);
      setPartial(false);
    }
  }, [status, collection?.id]);

  useEffect(() => {
    if (!status || !(RUNNING.includes(status) || status === 'awaiting_verification')) return undefined;
    const timer = window.setInterval(() => { load(); }, 10000);
    return () => window.clearInterval(timer);
  }, [status, load]);

  async function act(work, fallback) {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setError('');
    try {
      const response = await work();
      if (!response?.success) setError(response?.message || fallback);
      await load();
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }

  if (!data) {
    return error
      ? <p className="ugc-onboard-error" role="alert">{error}</p>
      : <p className="ugc-inf-hint" role="status">Loading historical collection…</p>;
  }

  if (data.activated === false) {
    return (
      <div className="ugc-hist" data-historical-status={status || 'none'}>
        <p className="ugc-inf-callout" role="status">
          {collection
            ? 'A new collection cannot be requested on this server.'
            : `Full historical collection is not activated on this server, so nothing can be requested. ${data.activation?.message || ''}`}
        </p>
        {collection ? <Progress collection={collection} /> : null}
      </div>
    );
  }

  const estimate = collection?.estimate || null;
  const credit = collection?.credit || null;
  const amount = edited ?? (typeof recommended === 'number' ? String(recommended) : '');
  const parsedAmount = Number(amount);
  const amountValid = Number.isFinite(parsedAmount) && parsedAmount >= (estimate?.minAuthorizationUsd ?? 0.01) && parsedAmount <= (estimate?.maxAuthorizationUsd ?? 2);
  const belowEstimate = amountValid && estimate && parsedAmount + 1e-9 < estimate.estimatedUsd;
  const canApprove = Boolean(estimate) && amountValid && confirmed && (!belowEstimate || partial) && !busy;
  const idle = !collection || TERMINAL.includes(status);

  function approve() {
    return act(() => approveUgcHistoricalCollection(accountId, {
      confirmed: true,
      maxAuthorizedUsd: parsedAmount,
      estimateFingerprint: estimate.fingerprint,
      acceptPartial: partial,
    }), 'The collection was not authorized.');
  }

  function cancel() {
    const message = RUNNING.includes(status)
      ? 'Cancel this collection? The current batch finishes and is stored. No further batch starts.'
      : 'Cancel this request? Nothing has been sent to the provider.';
    if (!window.confirm(message)) return;
    act(() => cancelUgcHistoricalCollection(accountId), 'The collection was not cancelled.');
  }

  return (
    <div className="ugc-hist" data-historical-status={status || 'none'}>
      {idle ? (
        <>
          {variant === 'wizard' || !collection ? (
            <ul className="ugc-hist-notes">
              <li>This collects every public post the provider returns for the account, not only the latest five.</li>
              <li>It runs in small batches, only after you confirm a maximum amount of free provider credit.</li>
              <li>Posts are stored first, then queued for video genre classification. The genre screen shows the status as each video is classified under the spend cap.</li>
              <li>Opening this panel sends nothing to the provider. Preparing an estimate does not either.</li>
            </ul>
          ) : null}
          {!data.verified ? <p className="ugc-inf-hint">Verify the profile first. The estimate needs the provider-reported post count.</p> : null}
          {collection && TERMINAL.includes(status) ? <Progress collection={collection} /> : null}
          <div className="ugc-hist-actions">
            <button type="button" className="ugc-btn is-primary" onClick={() => act(() => prepareUgcHistoricalCollection(accountId), 'The estimate could not be prepared.')} disabled={busy || !data.verified}>
              {busy ? 'Preparing…' : (collection && RESUMABLE.includes(status) && !collection.exhausted ? 'Prepare estimate to resume' : 'Prepare estimate')}
            </button>
          </div>
        </>
      ) : null}

      {status === 'awaiting_verification' ? (
        <p className="ugc-inf-callout" role="status">The profile has not been verified yet. The estimate appears once the provider-reported post count is stored.</p>
      ) : null}

      {status === 'awaiting_cost_approval' && estimate ? (
        <div className="ugc-hist-approval">
          <dl className="ugc-inf-facts">
            <Fact label="Provider-reported total posts">{count(collection.providerReportedPosts)}</Fact>
            <Fact label="Estimated collection scope">{count(estimate.scopeItems)} posts in up to {count(estimate.batches)} batches of {count(estimate.batchItems)}{estimate.alreadyCollected ? `, after ${count(estimate.alreadyCollected)} already collected` : ''}{estimate.scopeCappedByCeiling ? `. Limited to the newest ${count(estimate.maxPostsCeiling)} posts.` : ''}</Fact>
            <Fact label="Estimated Apify cost">{usd(estimate.estimatedUsd)} <span className="ugc-hist-muted">An estimate from measured prices, not a quote or a charge.</span></Fact>
            <Fact label="Free credit available">{credit?.remainingUsd == null ? 'Not read. Approval will read it again.' : `${usd(credit.availableForCollectionUsd)} usable of ${usd(credit.remainingUsd)} remaining (a ${usd(credit.bufferUsd)} safety buffer is kept)`}</Fact>
          </dl>
          <label className="ugc-field-block"><span>Maximum authorized expenditure (USD)</span>
            <input
              type="number"
              inputMode="decimal"
              step="0.01"
              min={estimate.minAuthorizationUsd}
              max={estimate.maxAuthorizationUsd}
              value={amount}
              onChange={(event) => setEdited(event.target.value)}
              aria-label="Maximum authorized expenditure"
            />
          </label>
          <p className="ugc-inf-hint">Recommended {usd(estimate.recommendedAuthorizationUsd)}. Allowed {usd(estimate.minAuthorizationUsd)} to {usd(estimate.maxAuthorizationUsd)}. The provider also enforces a charge limit on every batch, and the collection stops when this amount is reached.</p>
          {amount && !amountValid ? <p className="ugc-onboard-error" role="alert">Enter an amount between {usd(estimate.minAuthorizationUsd)} and {usd(estimate.maxAuthorizationUsd)}.</p> : null}
          {belowEstimate ? (
            <label className="ugc-hist-check">
              <input type="checkbox" checked={partial} onChange={(event) => setPartial(event.target.checked)} />
              <span>This amount is below the estimate. I understand the collection may stop before every post is collected.</span>
            </label>
          ) : null}
          <label className="ugc-hist-check">
            <input type="checkbox" checked={confirmed} onChange={(event) => setConfirmed(event.target.checked)} />
            <span>I confirm this collection may use up to {amountValid ? usd(parsedAmount) : 'the amount above'} of free Apify credit. It uses no paid plan and stops when that amount is reached.</span>
          </label>
          <div className="ugc-hist-actions">
            <button type="button" className="ugc-btn is-primary" onClick={approve} disabled={!canApprove}>{busy ? 'Authorizing…' : 'Authorize collection'}</button>
            <button type="button" className="ugc-btn" onClick={cancel} disabled={busy}>Cancel request</button>
          </div>
        </div>
      ) : null}

      {collection && RUNNING.includes(status) ? (
        <>
          <Progress collection={collection} />
          <div className="ugc-hist-actions">
            <button type="button" className="ugc-btn" onClick={cancel} disabled={busy || collection.cancelRequested}>{collection.cancelRequested ? 'Cancelling…' : 'Cancel collection'}</button>
          </div>
        </>
      ) : null}

      {error ? <p className="ugc-onboard-error" role="alert">{error}</p> : null}
    </div>
  );
}
