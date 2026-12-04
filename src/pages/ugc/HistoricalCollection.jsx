import { useCallback, useEffect, useRef, useState } from 'react';
import {
  approveUgcHistoricalCollection,
  cancelUgcHistoricalCollection,
  getUgcHistoricalCollection,
  listUgcAnalyticsContent,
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

function coveragePercent(collection) {
  const reported = collection.providerReportedPosts;
  const stored = collection.progress?.stored;
  if (!Number.isInteger(reported) || reported <= 0 || typeof stored !== 'number') return null;
  return Math.round((stored / reported) * 1000) / 10;
}

function Ring({ percent, active }) {
  const radius = 28;
  const circuit = 2 * Math.PI * radius;
  const offset = percent == null ? circuit * 0.72 : circuit * (1 - Math.min(percent, 100) / 100);
  return (
    <svg className={percent == null && active ? 'ugc-mon-ring is-busy' : 'ugc-mon-ring'} viewBox="0 0 72 72" aria-hidden="true">
      <circle cx="36" cy="36" r={radius} />
      <circle cx="36" cy="36" r={radius} strokeDasharray={circuit} strokeDashoffset={offset} />
    </svg>
  );
}

function ProcessingDetails({ accountId }) {
  const [open, setOpen] = useState(false);
  return (
    <details className="ugc-mon-panel" onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary>Content processing</summary>
      <p>Stored posts for this account. A post that failed before it was stored has no row here; it is included only in the failed count above. Opening this list does not collect or classify anything.</p>
      {open ? <StoredPosts accountId={accountId} /> : null}
    </details>
  );
}

function StoredPosts({ accountId }) {
  const [rows, setRows] = useState(null);
  const [note, setNote] = useState('');
  useEffect(() => {
    if (!accountId || typeof listUgcAnalyticsContent !== 'function') return undefined;
    let cancelled = false;
    listUgcAnalyticsContent(accountId, { page: '1', pageSize: '10' }).then((response) => {
      if (cancelled) return;
      if (!response?.success) setNote(response?.message || 'The stored posts could not be read.');
      else setRows(response.data?.content?.items || []);
    });
    return () => { cancelled = true; };
  }, [accountId]);
  if (!accountId || typeof listUgcAnalyticsContent !== 'function') return <p>Individual post status is not available from this response.</p>;
  if (note) return <p>{note}</p>;
  if (!rows) return <p role="status">Loading stored posts.</p>;
  if (!rows.length) return <p>No stored posts in this page.</p>;
  return (
    <ul className="ugc-mon-posts">
      {rows.map((item) => {
        const title = item.classification?.contentTitle || item.caption?.value || item.format || 'Untitled content';
        const outcome = item.classification?.availability === 'present' ? (item.classification.status || 'Classified') : 'Unclassified';
        return <li key={item.contentId || title}><span>Stored</span><strong>{title}</strong><em>{outcome}</em></li>;
      })}
    </ul>
  );
}

function Monitor({ collection, monitor, freshness, onRefresh, refreshing }) {
  const { progress, spend, coverage, checkpoint } = collection;
  const live = RUNNING.includes(collection.status);
  const finished = TERMINAL.includes(collection.status);
  const background = backgroundLine(collection);
  const percent = coveragePercent(collection);
  const authorized = Number(collection.authorization?.maxAuthorizedUsd);
  const used = Number(spend.currentUsd || 0) + Number(spend.unresolvedUsd || 0) + Number(spend.reservedUsd || 0);
  const budgetPercent = Number.isFinite(authorized) && authorized > 0 ? Math.min(100, Math.round((used / authorized) * 1000) / 10) : null;
  const events = (collection.stageHistory || []).slice(-5).reverse();
  const classification = monitor && monitor.available ? monitor : null;
  const providerNote = live && collection.inFlight && collection.error?.message && collection.error.message !== background
    ? collection.error.message
    : '';
  return (
    <div className="ugc-mon" data-historical-live={live ? 'true' : 'false'}>
      <header className="ugc-mon-head">
        <div>
          <h3>Collection monitor</h3>
          <p>Track content collection, processing progress and classification outcomes.</p>
        </div>
        <div className="ugc-mon-fresh">
          <span className={live && !freshness.error ? 'is-live' : ''}>{freshness.label}</span>
          <button type="button" onClick={onRefresh} disabled={refreshing}>Refresh status</button>
        </div>
      </header>
      <div className="ugc-mon-grid">
        <section className="ugc-mon-panel" aria-label="Content collection">
          <p className="ugc-mon-kicker">Content collection</p>
          <div className="ugc-mon-progress">
            <div>
              <h4>{HISTORICAL_STATUS_LABELS[collection.status] || collection.status}</h4>
              <p>{background}</p>
              <p className="ugc-mon-ratio">
                <strong>{count(progress.stored)}</strong>
                <span> / {count(collection.providerReportedPosts)} requested posts</span>
              </p>
              <div className={live && percent == null ? 'ugc-mon-bar is-busy' : 'ugc-mon-bar'} role="img" aria-label={percent == null ? 'Coverage percentage unavailable' : `${percent}% of the provider-reported count is stored`}>
                <i style={{ width: percent == null ? undefined : `${Math.min(percent, 100)}%` }} />
              </div>
              <p>{percent == null ? 'Coverage percentage unavailable. The provider-reported total is not stored.' : `${percent}% of the provider-reported count is stored. This is not a claim that every post was retrieved.`}</p>
            </div>
            <Ring percent={percent} active={live} />
          </div>
          <ul className="ugc-hist-counts" aria-label="Collection counts">
            <li><span>Requested</span><strong>{count(collection.providerReportedPosts)}</strong></li>
            <li><span>Stored</span><strong>{count(progress.stored)}</strong></li>
            <li><span>Newly stored</span><strong>{count(progress.newlyStored)}</strong></li>
            <li><span>Remaining</span><strong>{finished ? '—' : count(progress.estimatedRemaining)}</strong></li>
          </ul>
          {coverage?.message ? <p className="ugc-inf-callout" role="status">{coverage.message}</p> : null}
          {providerNote ? <p className="ugc-inf-hint">{providerNote}</p> : null}
          <p>Last update {stamp(collection.updatedAt)}.{live ? ' This page checks again every 5 seconds while collection is running.' : ''}</p>
        </section>
        <section className="ugc-mon-panel" aria-label="Classification intelligence">
          <p className="ugc-mon-kicker">Classification intelligence</p>
          {classification ? (
            <>
              <h4>{classification.authorizationStatus === 'authorized' ? 'Classification authorized' : 'Classification approval required'}</h4>
              <p>{classification.authorizationStatus === 'authorized'
                ? 'Counts are distinct stored posts. Processing finished is not the same as successfully classified.'
                : 'Historical content can be stored while classification stays unauthorized. Nothing here starts a classification.'}</p>
              <ul className="ugc-hist-counts" aria-label="Classification counts">
                <li><span>Eligible</span><strong>{count(classification.eligible)}</strong></li>
                <li><span>Classified</span><strong>{count(classification.classified)}</strong></li>
                <li><span>Needs review</span><strong>{count(classification.reviewRequired)}</strong></li>
                <li><span>Unclassified</span><strong>{count(classification.unclassified)}</strong></li>
              </ul>
              <dl className="ugc-inf-facts">
                <Fact label="Processing">{count(classification.processing)}</Fact>
                <Fact label="Queued">{count(classification.queued)}</Fact>
                <Fact label="Insufficient evidence">{count(classification.insufficientEvidence)}</Fact>
                <Fact label="Failed">{count(classification.failed)}</Fact>
              </dl>
              {classification.percent == null ? <p>No classification progress percentage. Authorization is separate from collection.</p> : <p>{classification.percent}% of stored posts have a terminal classification outcome.</p>}
            </>
          ) : <p>Classification counts are not in this response. Stored posts are not treated as failed classifications.</p>}
        </section>
      </div>
      <div className="ugc-mon-grid">
        <section className="ugc-mon-panel" aria-label="Processing activity">
          <h4>Processing activity</h4>
          {events.length ? (
            <ol className="ugc-mon-activity">
              {events.map((event) => (
                <li key={`${event.status}-${event.at}`}>
                  <time>{stamp(event.at)}</time>
                  <span>{HISTORICAL_STATUS_LABELS[event.status] || event.status}</span>
                  {event.note ? <em>{event.note}</em> : null}
                </li>
              ))}
            </ol>
          ) : <p>No execution events are stored beyond the latest checkpoint.</p>}
        </section>
        <section className="ugc-mon-panel" aria-label="Execution budget">
          <h4>Execution budget</h4>
          <p className="ugc-mon-ratio"><strong>{usd(spend.currentUsd)}</strong><span> settled</span></p>
          <div className="ugc-mon-bar" role="img" aria-label={budgetPercent == null ? 'Authorized budget unavailable' : `${budgetPercent}% of the authorized collection budget is accounted`}>
            <i style={{ width: budgetPercent == null ? '0%' : `${budgetPercent}%` }} />
          </div>
          <dl className="ugc-inf-facts">
            <Fact label="Current spend">{usd(spend.currentUsd)}{spend.unresolvedUsd > 0 ? ` plus ${usd(spend.unresolvedUsd)} unresolved` : ''}</Fact>
            <Fact label="Reserved">{usd(spend.reservedUsd)}</Fact>
            <Fact label="Remaining authorized budget">{usd(spend.remainingAuthorizedUsd)}{collection.authorization ? ` of ${usd(collection.authorization.maxAuthorizedUsd)}` : ''}</Fact>
            <Fact label="Last checkpoint">{checkpoint?.savedAt ? `${stamp(checkpoint.savedAt)}${checkpoint.oldestPublishedAt ? `, posts back to ${day(checkpoint.oldestPublishedAt)}` : ''}` : 'No batch stored yet'}</Fact>
          </dl>
          <p className="ugc-inf-hint">{spend.basis} This is the authorized collection budget, not the provider account balance.</p>
        </section>
      </div>
      <ProcessingDetails accountId={collection.accountId} />
      <dl className="ugc-inf-facts ugc-mon-secondary">
        <Fact label="Previously existing">{count(progress.previouslyExisting)}</Fact>
        <Fact label="Duplicates skipped">{count(progress.duplicates)}</Fact>
        <Fact label="Failed">{count(progress.failed)}</Fact>
        <Fact label="Collaborator posts">{count(progress.collaboratorContent)}</Fact>
      </dl>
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
  const [checkedAt, setCheckedAt] = useState(null);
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
    setCheckedAt(new Date().toISOString());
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
  const live = RUNNING.includes(status);
  const freshness = {
    error: Boolean(error),
    label: error && data ? 'Reconnecting' : error ? 'Status unavailable' : live ? 'Live monitoring' : `Last updated ${stamp(checkedAt || collection?.updatedAt)}`,
  };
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
    let timer = 0;
    const start = () => {
      window.clearInterval(timer);
      if (document.hidden) return;
      timer = window.setInterval(() => { if (!document.hidden) load(); }, 5000);
    };
    start();
    const onVisible = () => { if (document.hidden) window.clearInterval(timer); else { load(); start(); } };
    document.addEventListener('visibilitychange', onVisible);
    return () => { window.clearInterval(timer); document.removeEventListener('visibilitychange', onVisible); };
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
      : <div className="ugc-mon-skel" role="status" aria-label="Loading collection monitor" />;
  }

  if (data.activated === false) {
    return (
      <div className="ugc-hist" data-historical-status={status || 'none'}>
        <p className="ugc-inf-callout" role="status">
          {collection
            ? 'A new collection cannot be requested on this server.'
            : `Full historical collection is not activated on this server, so nothing can be requested. ${data.activation?.message || ''}`}
        </p>
        {collection ? <Monitor collection={collection} monitor={data.classificationMonitor} freshness={freshness} onRefresh={load} refreshing={busy} /> : null}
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
          {collection && TERMINAL.includes(status) ? <Monitor collection={collection} monitor={data.classificationMonitor} freshness={freshness} onRefresh={load} refreshing={busy} /> : null}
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
          <Monitor collection={collection} monitor={data.classificationMonitor} freshness={freshness} onRefresh={load} refreshing={busy} />
          <div className="ugc-hist-actions">
            <button type="button" className="ugc-btn" onClick={cancel} disabled={busy || collection.cancelRequested}>{collection.cancelRequested ? 'Cancelling…' : 'Cancel collection'}</button>
          </div>
        </>
      ) : null}

      {error ? <p className="ugc-onboard-error" role="alert">{error}</p> : null}
    </div>
  );
}
