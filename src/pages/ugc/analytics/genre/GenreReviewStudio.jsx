import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import ClassificationMonitor from './ClassificationMonitor';
import PipelineNotice from './PipelineNotice';
import EvidenceInspector from './EvidenceInspector';
import GenreHeader from './GenreHeader';
import HumanDecisionPanel from './HumanDecisionPanel';
import ReviewQueue from './ReviewQueue';
import { contentIdentity, hasInsufficientEvidence } from './constants';
import { summarizeLoadedAttempts } from './executionMonitor';
import { filterQueue, loadedCounts, neighborId, nextEligibleId, recordId } from './reviewSession';
import { useGenreWorkspaceData } from './useGenreWorkspaceData';

export default function GenreReviewStudio() {
  const [showProcessingMonitor, setShowProcessingMonitor] = useState(false);
  const monitorTriggerRef = useRef(null);
  const monitorSectionRef = useRef(null);
  const scrollMonitorOnOpenRef = useRef(false);
  const {
    items,
    selected,
    setSelected,
    taxonomy,
    loadingQueue,
    saving,
    notice,
    saveReview,
    monitor,
    data,
    queue,
    refreshStatus,
  } = useGenreWorkspaceData({ pollMonitor: showProcessingMonitor });
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('');
  const [platform, setPlatform] = useState('');
  const [sort, setSort] = useState('');
  const [tab, setTab] = useState('needs');
  const [autoAdvance, setAutoAdvance] = useState(true);
  const [reviewed, setReviewed] = useState(() => new Set());
  const [skipped, setSkipped] = useState(() => new Set());
  const [correctToken, setCorrectToken] = useState(0);
  const [mobileView, setMobileView] = useState('queue');
  const draftRef = useRef(false);
  const onDraftChange = useCallback((value) => {
    draftRef.current = value;
  }, []);

  const queueInfo = queue?.success ? queue.data : null;
  const queueTotal = Number(queueInfo?.total);
  const awaitingQueue = Number(queueInfo?.awaitingQueue) || 0;
  const truncated = queueInfo?.truncated === true && Number.isFinite(queueTotal);
  const counts = useMemo(() => loadedCounts(items, reviewed), [items, reviewed]);
  const visible = useMemo(
    () => filterQueue(items, { query, status, platform, tab, reviewedIds: reviewed, sort }),
    [items, query, status, platform, tab, reviewed, sort],
  );

  useEffect(() => {
    if (visible.some((item) => recordId(item) === selected)) return;
    const first = visible.find((item) => recordId(item));
    const nextId = first ? recordId(first) : '';
    if (nextId !== selected) setSelected(nextId);
  }, [visible, selected, setSelected]);
  const displayed = visible.find((item) => recordId(item) === selected) || visible[0] || null;
  const selectedId = recordId(displayed);
  const selectedIndex = visible.findIndex((item) => recordId(item) === selectedId);
  const positionLabel = selectedIndex >= 0
    ? `${selectedIndex + 1} of ${visible.length}`
    : 'No record in this filter';
  const unreviewedPool = useMemo(
    () => filterQueue(items, { query, status, platform, tab: 'needs', reviewedIds: reviewed, sort }),
    [items, query, status, platform, reviewed, sort],
  );
  const skippedOnly = unreviewedPool.length > 0
    && unreviewedPool.every((item) => skipped.has(recordId(item)));

  function confirmLeave() {
    if (!draftRef.current) return true;
    const ok = window.confirm('This correction draft belongs to the current record. Leave and discard it?');
    if (!ok) return false;
    draftRef.current = false;
    return true;
  }

  function selectRecord(id) {
    if (!id) return;
    if (id === selectedId) {
      setMobileView('detail');
      return;
    }
    if (!confirmLeave()) return;
    setSelected(id);
    setMobileView('detail');
  }

  async function handleSave(form) {
    const id = selectedId;
    const result = await saveReview(form);
    if (!result?.success) return result;
    const nextReviewed = new Set(reviewed);
    nextReviewed.add(id);
    setReviewed(nextReviewed);
    if (autoAdvance) {
      const pool = filterQueue(items, {
        query,
        status,
        platform,
        tab: 'needs',
        reviewedIds: nextReviewed,
        sort,
      });
      const nextId = nextEligibleId(pool, id, { reviewedIds: nextReviewed, skippedIds: skipped });
      if (nextId) setSelected(nextId);
    }
    return result;
  }

  function skip() {
    if (!selectedId || !confirmLeave()) return;
    const nextSkipped = new Set(skipped);
    nextSkipped.add(selectedId);
    setSkipped(nextSkipped);
    const nextId = nextEligibleId(unreviewedPool, selectedId, { reviewedIds: reviewed, skippedIds: nextSkipped });
    if (nextId) setSelected(nextId);
  }

  function revisitSkipped() {
    if (!confirmLeave()) return;
    setSkipped(new Set());
    const nextId = nextEligibleId(unreviewedPool, selectedId, { reviewedIds: reviewed, skippedIds: new Set(), includeSkipped: true });
    if (nextId) setSelected(nextId);
  }

  useEffect(() => {
    function onKey(event) {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const tag = event.target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || event.target?.isContentEditable) return;
      if (document.querySelector('[role="dialog"]')) return;
      const key = event.key.toLowerCase();
      if (key === 'j') {
        const next = neighborId(visible, selectedId, 1);
        if (next) {
          event.preventDefault();
          selectRecord(next);
        }
      } else if (key === 'k') {
        const previous = neighborId(visible, selectedId, -1);
        if (previous) {
          event.preventDefault();
          selectRecord(previous);
        }
      } else if (key === 'e') {
        event.preventDefault();
        setCorrectToken((value) => value + 1);
      } else if (key === 's') {
        event.preventDefault();
        skip();
      } else if (key === '/') {
        event.preventDefault();
        document.getElementById('review-queue-search')?.focus();
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const previousId = neighborId(visible, selectedId, -1);
  const nextId = neighborId(visible, selectedId, 1);
  const humanRecords = items.filter((item) => item.classificationId);
  const finished = !loadingQueue && humanRecords.length > 0 && counts.needsReview === 0;

  const executionSummary = useMemo(() => summarizeLoadedAttempts(items), [items]);
  const monitorStatus = useMemo(() => {
    if (!queue || loadingQueue) return { label: '', tone: 'idle' };
    if (monitor.phase === 'reconnecting') return { label: 'Reconnecting', tone: 'warning' };
    if (monitor.phase === 'unavailable' || queue.success === false) return { label: 'Unavailable', tone: 'failure' };
    if (executionSummary.processing > 0) return { label: `${executionSummary.processing} processing`, tone: 'active' };
    if (executionSummary.failed > 0) return { label: `${executionSummary.failed} failed`, tone: 'failure' };
    return { label: 'Idle', tone: 'idle' };
  }, [queue, loadingQueue, monitor.phase, executionSummary]);

  useEffect(() => {
    if (!showProcessingMonitor || !scrollMonitorOnOpenRef.current) return;
    scrollMonitorOnOpenRef.current = false;
    monitorSectionRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
  }, [showProcessingMonitor]);

  const toggleMonitor = useCallback(() => {
    if (showProcessingMonitor) {
      setShowProcessingMonitor(false);
      monitorTriggerRef.current?.focus?.();
      return;
    }
    scrollMonitorOnOpenRef.current = true;
    setShowProcessingMonitor(true);
    refreshStatus();
  }, [showProcessingMonitor, refreshStatus]);

  const closeMonitor = useCallback(() => {
    setShowProcessingMonitor(false);
    monitorTriggerRef.current?.focus?.();
  }, []);

  return (
    <div className="ugc-genre ugc-genre-review-shell" aria-label="Review mode">
      <GenreHeader
        mode="review"
        monitorOpen={showProcessingMonitor}
        onToggleMonitor={toggleMonitor}
        monitorStatus={monitorStatus.label}
        monitorStatusTone={monitorStatus.tone}
        monitorTriggerRef={monitorTriggerRef}
      />
      <section className="ugc-review-metrics" aria-label="Loaded review counts">
        <dl>
          <div>
            <dd>{counts.needsReview}</dd>
            <dt>Needs review</dt>
          </div>
          <div>
            <dd>{counts.insufficient}</dd>
            <dt>Insufficient evidence</dt>
          </div>
          <div>
            <dd>{counts.reviewed}</dd>
            <dt>Reviewed</dt>
          </div>
          <div>
            <dd>{counts.queued}</dd>
            <dt>Queued</dt>
          </div>
        </dl>
        <p>
          {truncated
            ? `Showing the newest ${items.length} of ${queueTotal} attempts. Older attempts are not loaded.`
            : `${items.length} attempts loaded.`}
          {' '}A queued attempt is not human review.
        </p>
      </section>
      <div className="ugc-review-workspace" data-view={mobileView}>
        <ReviewQueue
          items={visible}
          source={items}
          selectedId={selectedId}
          loading={loadingQueue}
          onSelect={selectRecord}
          query={query}
          onQuery={setQuery}
          status={status}
          onStatus={setStatus}
          platform={platform}
          onPlatform={setPlatform}
          sort={sort}
          onSort={setSort}
          tab={tab}
          onTab={setTab}
          reviewedCount={counts.reviewed}
          needsCount={counts.needsReview}
        />
        <section className="ugc-review-main" aria-label="Reviewing content">
          <header className="ugc-review-nav">
            <div>
              <button type="button" className="ugc-review-back" onClick={() => setMobileView('queue')}>
                Back to queue
              </button>
              <h2>Reviewing content</h2>
              <p className="ugc-review-position" aria-live="polite">{displayed ? positionLabel : 'No record in this filter'}</p>
            </div>
            <div className="ugc-review-nav-actions">
              <button type="button" className="ugc-genre-btn" onClick={() => selectRecord(previousId)} disabled={!previousId}>Previous</button>
              <button type="button" className="ugc-genre-btn" onClick={() => selectRecord(nextId)} disabled={!nextId}>Next</button>
            </div>
          </header>
          {notice ? (
            <p className={`ugc-genre-feedback${notice.startsWith('The human review was saved') ? ' is-ok' : ' is-error'}`} role="status">{notice}</p>
          ) : null}
          {finished ? (
            <div className="ugc-review-complete" role="status">
              <strong>Loaded queue reviewed</strong>
              <p>{reviewed.size} records reviewed during this session. No remaining human-review records are in this loaded set. The queue read is capped, so this is not a database-wide completion.</p>
              <button type="button" className="ugc-genre-btn" onClick={() => setTab('reviewed')}>Review completed records</button>
              <button type="button" className="ugc-genre-btn" onClick={() => { setQuery(''); setStatus(''); setPlatform(''); setSort(''); setTab('needs'); }}>Change filters</button>
            </div>
          ) : null}
          <EvidenceInspector item={displayed} taxonomy={taxonomy} />
          <HumanDecisionPanel
            item={displayed}
            taxonomy={taxonomy}
            selectedId={selectedId}
            saving={saving}
            notice={notice}
            onSave={handleSave}
            autoAdvance={autoAdvance}
            onAutoAdvance={setAutoAdvance}
            onSkip={skip}
            onDraftChange={onDraftChange}
            correctToken={correctToken}
            sessionCount={reviewed.size}
            remaining={counts.needsReview}
            skippedOnly={skippedOnly}
            onRevisitSkipped={revisitSkipped}
          />
        </section>
      </div>
      {showProcessingMonitor ? (
        <div
          id="ugc-processing-control-center"
          ref={monitorSectionRef}
          className="ugc-review-monitor-shell"
        >
          <div className="ugc-review-monitor-bar">
            <div className="ugc-review-monitor-heading">
              <span className="ugc-review-monitor-title">Processing monitor</span>
              {monitorStatus.label ? (
                <span className={`ugc-genre-monitor-status is-${monitorStatus.tone}`}>
                  {monitorStatus.label}
                </span>
              ) : null}
            </div>
            <button type="button" className="ugc-genre-btn" onClick={closeMonitor}>
              Close monitor
            </button>
          </div>
          {truncated || awaitingQueue > 0 ? (
            <p className="ugc-genre-feedback is-error" role="status">
              {truncated ? `Only the newest ${items.length} of ${queueTotal} attempts are loaded. Older attempts are not shown. ` : ''}
              {awaitingQueue > 0 ? `${awaitingQueue} stored historical posts do not have a classification attempt yet. They are added to the queue in batches and will appear here once queued.` : ''}
            </p>
          ) : null}
          <PipelineNotice pipeline={queueInfo?.pipeline} />
          <ClassificationMonitor items={items} monitor={monitor} sample={data?.sample || null} onRefresh={refreshStatus} />
        </div>
      ) : null}
      <details className="ugc-genre-methodology">
        <summary>
          Classification methodology and evidence limitations
          <span className="ugc-genre-meta">Stored intelligence only</span>
        </summary>
        <div className="ugc-genre-method-body">
          <ul>
            <li>This studio reads stored evidence and classifications only. Opening a record or saving a review does not call Gemini or OpenAI.</li>
            <li>Metadata-only rows may lack image, transcript, or spoken evidence. Missing modalities are not invented.</li>
            <li>Confidence indicators and numeric confidence are uncalibrated review signals. Values below 0.85 are a review cue, not measured accuracy.</li>
            <li>Missing numeric confidence is reported as not reported. Zero is never invented.</li>
            <li>Human review can approve, correct, or mark unclassified. Those actions persist audited decisions and do not start a model request.</li>
            <li>Original content opens the stored permalink in a new tab. That does not download media, start a provider run, or create a classification attempt.</li>
            <li>Queue search, status, platform, and sort apply only to currently loaded records. The queue read returns the newest stored attempts up to a cap and has no server pagination.</li>
            <li>The server does not return a revision token. A later review can overwrite an earlier one. This page does not claim concurrent-edit protection.</li>
          </ul>
        </div>
      </details>
      <p className="ugc-sr" aria-live="polite">
        {displayed ? `Selected ${contentIdentity(displayed)}` : ''}
        {hasInsufficientEvidence(displayed) ? ' Insufficient evidence.' : ''}
      </p>
    </div>
  );
}
