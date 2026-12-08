import { useEffect, useMemo, useRef, useState } from 'react';
import { LuArchive, LuCheck, LuChevronDown, LuCircleAlert, LuClock3, LuSearch, LuShieldCheck, LuTrash2, LuUndo2, LuX } from 'react-icons/lu';
import {
  advanceUgcAccountDeletion,
  archiveUgcCreatorAccount,
  confirmUgcAccountDeletion,
  createUgcAccountDeletionPreview,
  getUgcAccountLifecycleDashboard,
  getUgcStatus,
  listUgcAccountDeletionHistory,
  listUgcLifecycleAccounts,
  listUgcPendingAccountDeletions,
  restoreUgcCreatorAccount,
} from '../../../utils/adminApi';
import { formatNumber, formatTimestamp } from '../analytics/format';
import { InstagramLogo, YouTubeLogo } from './platformLogos';
import { OpsEmpty, OpsPageHeader } from './operationsUi';
import PrivacyRequestsTab from './PrivacyRequestsTab';
import './accountDeletion.css';

const TABS = [
  ['active', 'Active accounts'],
  ['archived', 'Archived accounts'],
  ['history', 'Deletion history'],
  ['privacy', 'Privacy requests'],
];

const KPI = [
  ['activeAccounts', 'Active registered accounts', 'Live in the workspace'],
  ['archivedAccounts', 'Archived accounts', 'Hidden from operations'],
  ['pendingDeletions', 'Pending deletions', 'Confirmed and in progress'],
  ['permanentlyDeleted', 'Permanently deleted', 'Removed from GuideXpert'],
];

function initials(name) {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
  return `${parts[0]?.[0] || 'A'}${parts[1]?.[0] || ''}`.toUpperCase();
}

function Avatar({ account }) {
  const [failed, setFailed] = useState(false);
  if (account.profileImage && !failed) return <img className="al-avatar" src={account.profileImage} alt="" onError={() => setFailed(true)} />;
  return <span className="al-avatar al-avatar-fallback" aria-hidden="true">{initials(account.creatorName)}</span>;
}

function Platform({ value }) {
  const Icon = value === 'youtube' ? YouTubeLogo : InstagramLogo;
  return <span className="al-platform"><Icon size={16} /><span>{value === 'youtube' ? 'YouTube' : 'Instagram'}</span></span>;
}

function StatusPill({ tone = 'muted', children, icon }) {
  return <span className={`al-pill is-${tone}`}>{icon}{children}</span>;
}

function SkeletonRows() {
  return <div className="al-skeleton-list" aria-label="Loading accounts" role="status">{[0, 1, 2, 3, 4].map((row) => <div className="al-skeleton-row" key={row}><i /><span><b /><b /></span><i /><i /><i /></div>)}</div>;
}

function MetricCards({ counts, loading }) {
  return (
    <section className="al-metrics" aria-label="Account lifecycle counts">
      {KPI.map(([key, label, hint], index) => (
        <article className={`al-metric al-metric-${index}`} key={key}>
          <span className="al-metric-label">{label}</span>
          {loading ? <span className="al-metric-skeleton" aria-label="Loading count" /> : <strong>{formatNumber(counts?.[key] ?? 0)}</strong>}
          <span className="al-metric-hint">{hint}</span>
        </article>
      ))}
    </section>
  );
}

function formatStatus(status) {
  return String(status || '').replaceAll('_', ' ').replace(/^./, (first) => first.toUpperCase());
}

function impactRows(counts = {}) {
  const willDelete = counts.willDelete || {};
  const retained = counts.retained || {};
  return {
    remove: [
      ['Content associations', willDelete.contentAssociations],
      ['Account post metric snapshots', willDelete.accountContentMetricSnapshots],
      ['Account metric snapshots', willDelete.accountMetricSnapshots],
      ['Orphaned content', willDelete.orphanContent],
      ['Orphaned classification records', willDelete.orphanClassifications],
      ['Orphaned classification attempts', willDelete.orphanClassificationAttempts],
      ['Media handoffs for orphaned content', willDelete.mediaHandoffs],
      ['Historical collection records', willDelete.historicalCollections],
      ['Provider execution records', willDelete.providerExecutions],
      ['Ingestion and synchronization records', (willDelete.ingestions || 0) + (willDelete.synchronizations || 0)],
      ['Account operation requests', willDelete.operationRequests],
      ['Synchronization policies', willDelete.syncPolicies],
      ['Account authorization records', (willDelete.operationalAuthorizations || 0) + (willDelete.retryAuthorizations || 0) + (willDelete.syncAuthorizations || 0)],
    ],
    keep: [
      ['Shared content', retained.sharedContent],
      ['Classifications used by shared content', retained.sharedClassifications],
      ['Classification attempts for shared content', retained.sharedClassificationAttempts],
      ['Media handoffs for shared content', retained.sharedMediaHandoffs],
      ['Media recovery financial records', retained.mediaRecoveryRecords],
      ['Classification financial ledger entries', retained.classificationFinancialLedgerEntries],
      ['Privacy request records', retained.privacyRequests],
      ['Pending collection and sync jobs to resolve', counts.pending?.collectionJobs],
      ['In-flight classification on orphaned content', counts.pending?.classificationJobs?.orphanContent],
      ['In-flight classification on shared content', counts.pending?.classificationJobs?.sharedContent],
    ],
  };
}

function ConfirmDeletionDialog({ open, preview, value, setValue, password, setPassword, error, busy, onClose, onConfirm }) {
  const closeRef = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    closeRef.current?.focus();
    function onKeyDown(event) {
      if (event.key === 'Escape' && !busy) onClose();
    }
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [open, busy, onClose]);
  if (!open) return null;
  return (
    <div className="al-modal-backdrop">
      <section className="al-modal al-delete-modal" role="dialog" aria-modal="true" aria-labelledby="al-delete-title" aria-describedby="al-delete-copy">
        <button ref={closeRef} className="al-icon-button" type="button" aria-label="Close" disabled={busy} onClick={onClose}><LuX size={18} /></button>
        <span className="al-delete-mark"><LuTrash2 size={18} /></span>
        <p className="ops-eyebrow">Permanent GuideXpert removal</p>
        <h2 id="al-delete-title">Delete this account’s stored data?</h2>
        <p id="al-delete-copy">This action removes eligible data from GuideXpert for <strong>{preview?.identity?.creatorName}</strong>. It does not delete the social account or source content from Instagram or YouTube.</p>
        <label className="ops-field al-confirm-field">
          <span>Type DELETE to confirm</span>
          <input value={value} onChange={(event) => setValue(event.target.value)} autoComplete="off" spellCheck="false" disabled={busy} />
        </label>
        <label className="ops-field al-confirm-field">
          <span>Super Admin password</span>
          <input type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="current-password" disabled={busy} />
        </label>
        {error ? <div className="al-inline-error" role="alert">{error}</div> : null}
        <div className="al-modal-actions">
          <button className="ops-btn is-ghost" type="button" disabled={busy} onClick={onClose}>Cancel</button>
          <button className="ops-btn is-danger" type="button" disabled={busy || value !== 'DELETE' || !password} onClick={onConfirm}>{busy ? 'Submitting…' : 'Confirm deletion'}</button>
        </div>
      </section>
    </div>
  );
}

function ImpactDrawer({ preview, loading, error, onClose, onContinue }) {
  if (!preview && !loading && !error) return null;
  const rows = impactRows(preview?.counts);
  return (
    <div className="al-drawer-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <aside className="al-drawer" role="dialog" aria-modal="true" aria-labelledby="al-impact-title" aria-describedby="al-impact-copy">
        <div className="al-drawer-head">
          <div><p className="ops-eyebrow">Read only impact preview</p><h2 id="al-impact-title">Review account data</h2></div>
          <button className="al-icon-button" type="button" aria-label="Close preview" onClick={onClose}><LuX size={18} /></button>
        </div>
        {loading ? <div className="al-drawer-loading" role="status">Counting account data…</div> : null}
        {error ? <div className="al-inline-error" role="alert">{error}</div> : null}
        {preview ? (
          <>
            <div className="al-preview-identity">
              <Avatar account={{ profileImage: preview.identity.profileImage, creatorName: preview.identity.creatorName }} />
              <div><strong>{preview.identity.creatorName}</strong><span>{preview.identity.username ? `@${preview.identity.username.replace(/^@+/, '')}` : 'Username unavailable'} · {preview.identity.organizationName || 'Independent creator'}</span></div>
              <Platform value={preview.identity.platform} />
            </div>
            <p id="al-impact-copy" className="al-drawer-intro">These counts are recalculated on confirmation. Any change makes this preview stale and requires a new review.</p>
            <div className="al-impact-section"><h3>Eligible for removal</h3><dl>{rows.remove.map(([label, count]) => <div key={label}><dt>{label}</dt><dd>{formatNumber(count || 0)}</dd></div>)}</dl></div>
            <div className="al-impact-section is-retained"><h3>Retained or resolved first</h3><dl>{rows.keep.map(([label, count]) => <div key={label}><dt>{label}</dt><dd>{formatNumber(count || 0)}</dd></div>)}</dl></div>
            <p className="al-retention-note"><LuShieldCheck size={16} /> Other creators, connected accounts, shared content and their observations remain intact.</p>
            <div className="al-drawer-actions"><button className="ops-btn is-ghost" type="button" onClick={onClose}>Cancel</button><button className="ops-btn is-danger" type="button" onClick={onContinue}>Continue</button></div>
          </>
        ) : null}
      </aside>
    </div>
  );
}

function AccountDirectory({ status, accounts, page, pages, total, loading, error, canDelete, busyRow, onPage, onArchive, onRestore, onDelete }) {
  if (loading) return <SkeletonRows />;
  if (error) return <div className="al-directory-error" role="alert"><LuCircleAlert size={18} />{error}</div>;
  if (!accounts.length) return <OpsEmpty>{status === 'active' ? 'No active registered accounts match these filters.' : 'No archived accounts match these filters.'}</OpsEmpty>;
  return (
    <>
      <div className="ops-table-wrap al-table-wrap">
        <table className="ops-table al-table">
          <thead><tr><th scope="col">Creator</th><th scope="col">Platform</th><th scope="col">Verification</th><th scope="col">Collected / classified</th><th scope="col">Auto sync</th><th scope="col">Account status</th><th scope="col"><span className="al-visually-hidden">Available actions</span></th></tr></thead>
          <tbody>{accounts.map((account) => {
            const rowBusy = busyRow === account.id;
            const accountArchived = account.accountStatus === 'archived';
            return (
              <tr key={account.id}>
                <th scope="row" data-label="Creator"><div className="al-person"><Avatar account={account} /><span><strong>{account.creatorName}</strong><small>{account.username ? `@${account.username.replace(/^@+/, '')}` : 'Username unavailable'}{account.organizationName ? ` · ${account.organizationName}` : ''}</small></span></div></th>
                <td data-label="Platform"><Platform value={account.platform} /></td>
                <td data-label="Verification"><StatusPill tone={account.verificationStatus === 'verified' ? 'success' : 'warning'} icon={account.verificationStatus === 'verified' ? <LuCheck size={13} /> : null}>{account.verificationStatus === 'verified' ? 'Verified' : 'Pending'}</StatusPill></td>
                <td data-label="Collected / classified"><span className="al-post-count"><strong>{formatNumber(account.collectedPosts || 0)}</strong><small>{formatNumber(account.classifiedPosts || 0)} classified</small></span></td>
                <td data-label="Auto sync"><StatusPill tone={account.synchronizationStatus === 'enabled' ? 'success' : account.synchronizationStatus === 'paused' ? 'warning' : 'muted'}>{account.synchronizationStatus === 'enabled' ? 'On' : account.synchronizationStatus === 'paused' ? 'Paused' : 'Off'}</StatusPill></td>
                <td data-label="Account status"><StatusPill tone={account.status === 'active' ? 'success' : 'muted'}>{account.status === 'active' ? 'Active' : 'Archived'}</StatusPill></td>
                <td data-label="Actions" className="al-action-cell"><details className="al-action-menu"><summary aria-label={`Actions for ${account.creatorName}`}><LuChevronDown size={16} /><span>Actions</span></summary><div className="al-action-popover">
                  {status === 'active' ? <button type="button" disabled={rowBusy} onClick={() => onArchive(account)}><LuArchive size={15} />{rowBusy ? 'Saving…' : 'Archive account'}</button> : null}
                  {status === 'archived' && accountArchived ? <button type="button" disabled={rowBusy} onClick={() => onRestore(account)}><LuUndo2 size={15} />{rowBusy ? 'Saving…' : 'Restore account'}</button> : null}
                  {status === 'archived' && !accountArchived ? <span className="al-action-help">Archived with creator</span> : null}
                  {canDelete && !rowBusy ? <button className="is-danger" type="button" onClick={() => onDelete(account)}><LuTrash2 size={15} />Delete GuideXpert data</button> : null}
                </div></details></td>
              </tr>
            );
          })}</tbody>
        </table>
      </div>
      <div className="al-pagination"><span>{formatNumber(total)} accounts</span><div><button type="button" className="ops-btn is-ghost" onClick={() => onPage(page - 1)} disabled={page <= 1}>Previous</button><span>Page {page} of {Math.max(1, pages)}</span><button type="button" className="ops-btn is-ghost" onClick={() => onPage(page + 1)} disabled={page >= pages}>Next</button></div></div>
    </>
  );
}

const PHASE_LABELS = {
  prepare: 'Preparing',
  cancel_work: 'Preparing',
  settle_work: 'Waiting for active work',
  account_records: 'Removing account records',
  content_associations: 'Removing eligible content',
  final_checks: 'Verifying deletion',
};

const BLOCKER_LABELS = {
  providers: 'provider operations',
  providerReconciliation: 'provider operations requiring reconciliation',
  collections: 'historical collections',
  ingestions: 'ingestions',
  synchronizations: 'synchronizations or verifications',
  classifications: 'classification attempts',
  classificationReconciliation: 'classification attempts requiring reconciliation',
  mediaRecovery: 'media recoveries',
  mediaReconciliation: 'media recoveries requiring reconciliation',
  mediaHandoffs: 'media handoffs',
  multimediaUpgrades: 'multimedia upgrades',
};

function deletionStatus(row) {
  if (row.status === 'requested') return 'Queued';
  if (row.status === 'processing' || row.status === 'preparing') return PHASE_LABELS[row.phase] || 'Preparing';
  return formatStatus(row.status);
}

function deletionBlocker(row) {
  if (!['work_in_flight', 'provider_reconciliation_required', 'classification_reconciliation_required', 'media_reconciliation_required'].includes(row.failureCode)) return formatStatus(row.failureCode);
  const blockers = Object.entries(row.blockers || {})
    .filter(([, count]) => count > 0)
    .map(([key, count]) => `${formatNumber(count)} ${BLOCKER_LABELS[key] || key}`);
  return blockers.length ? `Waiting for ${blockers.join(', ')}` : 'Waiting for active work';
}

function DeletionHistory({ rows, loading, error, canDelete, onAdvance, resuming }) {
  if (loading) return <SkeletonRows />;
  if (error && !rows.length) return <div className="al-directory-error" role="alert"><LuCircleAlert size={18} />{error}</div>;
  if (!rows.length) return <OpsEmpty>No account deletions recorded.</OpsEmpty>;
  return (
    <div className="ops-table-wrap al-table-wrap">
      {error ? <div className="al-directory-error" role="alert"><LuCircleAlert size={18} />{error}</div> : null}
      <table className="ops-table al-history-table">
        <thead><tr><th scope="col">Reference</th><th scope="col">Platform / scope</th><th scope="col">Requested by</th><th scope="col">Requested</th><th scope="col">Completed</th><th scope="col">Status and progress</th><th scope="col">Records removed</th></tr></thead>
        <tbody>{rows.map((row) => {
          const totalRemoved = Object.values(row.removedCounts || {}).reduce((sum, value) => sum + (Number(value) || 0), 0);
          const canResume = canDelete && ['blocked', 'failed'].includes(row.status);
          return (
            <tr key={row.id}>
              <th scope="row" data-label="Reference">{row.reference}</th>
              <td data-label="Platform / scope"><Platform value={row.platform} /><small className="al-history-scope">{row.scope}</small></td>
              <td data-label="Requested by">{row.requestedBy || 'Administrator'}</td>
              <td data-label="Requested">{formatTimestamp(row.requestedAt)}</td>
              <td data-label="Completed">{row.completedAt ? formatTimestamp(row.completedAt) : '—'}</td>
              <td data-label="Status and progress">
                <div className="al-history-state">
                  <StatusPill tone={row.status === 'completed' ? 'success' : row.status === 'failed' ? 'danger' : row.status === 'blocked' ? 'warning' : 'pending'} icon={row.status === 'blocked' ? <LuClock3 size={13} /> : null}>{deletionStatus(row)}</StatusPill>
                  {row.failureCode ? <small>{deletionBlocker(row)}</small> : null}
                  {row.status === 'blocked' && row.nextAttemptAt ? <small>Automatic retry {formatTimestamp(row.nextAttemptAt)}</small> : null}
                  {(row.status === 'failed' || (row.status === 'blocked' && !row.nextAttemptAt)) ? <small>Administrator action required</small> : null}
                  {canResume ? <button type="button" className="al-resume-button" disabled={Boolean(resuming)} onClick={() => onAdvance(row.id)}>{resuming === row.id ? 'Resuming…' : 'Resume'}</button> : null}
                </div>
              </td>
              <td data-label="Records removed"><strong>{formatNumber(totalRemoved)}</strong></td>
            </tr>
          );
        })}</tbody>
      </table>
    </div>
  );
}

export default function DeletionPage() {
  const [tab, setTab] = useState('active');
  const [counts, setCounts] = useState(null);
  const [countsLoading, setCountsLoading] = useState(true);
  const [accounts, setAccounts] = useState([]);
  const [directory, setDirectory] = useState({ page: 1, pages: 0, total: 0 });
  const [directoryLoading, setDirectoryLoading] = useState(false);
  const [directoryError, setDirectoryError] = useState('');
  const [history, setHistory] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [historyError, setHistoryError] = useState('');
  const [pending, setPending] = useState([]);
  const [search, setSearch] = useState('');
  const [platform, setPlatform] = useState('');
  const [verification, setVerification] = useState('');
  const [sync, setSync] = useState('');
  const [page, setPage] = useState(1);
  const [canDelete, setCanDelete] = useState(false);
  const [busyRow, setBusyRow] = useState('');
  const [notice, setNotice] = useState('');
  const [preview, setPreview] = useState(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState('');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [confirmationText, setConfirmationText] = useState('');
  const [password, setPassword] = useState('');
  const [confirmError, setConfirmError] = useState('');
  const [confirmBusy, setConfirmBusy] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [directoryRevision, setDirectoryRevision] = useState(0);

  const [resuming, setResuming] = useState('');
  const noticeTimer = useRef(null);

  useEffect(() => {
    let current = true;
    getUgcStatus().then((result) => {
      if (current) setCanDelete(result.success && result.data?.operator?.role?.toLowerCase() === 'super admin');
    }).catch(() => {});
    return () => {
      current = false;
      clearTimeout(noticeTimer.current);
    };
  }, []);

  useEffect(() => {
    if (tab !== 'active' && tab !== 'archived') return undefined;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      setDirectoryLoading(true);
      setDirectoryError('');
      listUgcLifecycleAccounts({
        q: search,
        status: tab,
        platform,
        verification,
        sync,
        page,
        limit: 20,
      }, undefined, { signal: controller.signal }).then((result) => {
        if (controller.signal.aborted || result.aborted) return;
        if (!result.success) {
          setDirectoryError(result.message || 'Accounts could not be loaded.');
          setAccounts([]);
        } else {
          setAccounts(result.data.accounts || []);
          setDirectory({ page: result.data.page || 1, pages: result.data.pages || 0, total: result.data.total || 0 });
        }
        setDirectoryLoading(false);
      }).catch(() => {
        if (controller.signal.aborted) return;
        setDirectoryError('Accounts could not be loaded.');
        setDirectoryLoading(false);
      });
    }, 180);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [tab, search, platform, verification, sync, page, refreshKey, directoryRevision]);

  useEffect(() => {
    const controller = new AbortController();
    const options = { signal: controller.signal };
    let observed;
    let timer;
    let idlePolls = 0;

    const tick = async () => {
      try {
        const result = await listUgcPendingAccountDeletions(undefined, options);
        if (controller.signal.aborted) return;
        const rows = result?.success ? result.data.deletions || [] : null;
        const signature = rows && JSON.stringify(rows);
        if (rows) setPending(rows);
        const changed = signature !== null && signature !== observed;
        const periodic = ++idlePolls >= 8;
        if (observed === undefined || changed || periodic) {
          const [dashboard, audit] = await Promise.allSettled([
            getUgcAccountLifecycleDashboard(undefined, options),
            listUgcAccountDeletionHistory({ page: 1, limit: 50 }, undefined, options),
          ]);
          if (controller.signal.aborted) return;
          if (dashboard.value?.success) setCounts(dashboard.value.data.counts || {});
          if (audit.value?.success) {
            setHistory(audit.value.data.deletions || []);
            setHistoryError('');
          } else {
            setHistoryError(audit.value?.message || 'Deletion history could not be loaded.');
          }
          setCountsLoading(false);
          setHistoryLoading(false);
          if (dashboard.value?.success && audit.value?.success && rows) {
            observed = signature;
            idlePolls = 0;
          }
          if (changed || periodic) setDirectoryRevision((value) => value + 1);
        }
      } catch {
        if (!controller.signal.aborted) {
          setCountsLoading(false);
          setHistoryLoading(false);
          setHistoryError('Deletion status could not be refreshed.');
        }
      } finally {
        if (!controller.signal.aborted) timer = setTimeout(tick, 4000);
      }
    };

    timer = setTimeout(tick, 0);
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [refreshKey]);

  const hasDirectoryFilters = useMemo(() => Boolean(search || platform || verification || sync), [search, platform, verification, sync]);

  function afterLifecycleChange(message) {
    setNotice(message);
    setRefreshKey((value) => value + 1);
    clearTimeout(noticeTimer.current);
    noticeTimer.current = setTimeout(() => setNotice(''), 4500);
  }

  async function changeAccountStatus(account, action) {
    setBusyRow(account.id);
    const result = action === 'archive'
      ? await archiveUgcCreatorAccount(account.creatorId, account.id)
      : await restoreUgcCreatorAccount(account.creatorId, account.id);
    setBusyRow('');
    if (!result.success) {
      setDirectoryError(result.message || `The account could not be ${action}d.`);
      return;
    }
    afterLifecycleChange(action === 'archive' ? 'Account archived. Historical data is preserved.' : 'Account restored to the active workspace.');
  }

  async function openPreview(account) {
    setPreview(null);
    setPreviewError('');
    setPreviewLoading(true);
    const result = await createUgcAccountDeletionPreview({ accountId: account.id });
    setPreviewLoading(false);
    if (!result.success) {
      setPreviewError(result.message || 'A deletion impact preview could not be created.');
      return;
    }
    setPreview(result.data.preview);
  }

  function closePreview() {
    setPreview(null);
    setPreviewError('');
    setConfirmOpen(false);
    setConfirmationText('');
    setPassword('');
    setConfirmError('');
  }

  async function submitDeletion() {
    if (!preview) return;
    setConfirmBusy(true);
    setConfirmError('');
    const result = await confirmUgcAccountDeletion({
      accountId: preview.accountId,
      confirmationKey: preview.confirmationKey,
      typeToConfirm: confirmationText,
      password,
    });
    setConfirmBusy(false);
    if (!result.success) {
      setConfirmError(result.message || 'The deletion was not queued.');
      return;
    }
    closePreview();
    afterLifecycleChange('Deletion has been scheduled. You can safely close this page. The system will continue processing in the background.');
    setTab('history');
  }

  async function resumeDeletion(id) {
    setResuming(id);
    try {
      const result = await advanceUgcAccountDeletion(id);
      if (!result.success) {
        setHistoryError(result.message || 'The deletion could not be resumed.');
        return;
      }
      setRefreshKey((value) => value + 1);
    } finally {
      setResuming('');
    }
  }

  const activeTab = TABS.find(([id]) => id === tab)?.[1] || 'Active accounts';
  return (
    <main className="ops account-lifecycle">
      <OpsPageHeader
        eyebrow="Operations · Account lifecycle"
        title="Account deletion"
        description="Find registered social accounts, preserve or restore their history, and remove eligible GuideXpert data with a reviewed impact preview."
        meta={<span className="al-scope-chip"><LuShieldCheck size={14} /> GuideXpert data only</span>}
      />

      <MetricCards counts={counts} loading={countsLoading} />
      {notice ? <div className="al-toast" role="status"><LuCheck size={16} />{notice}</div> : null}
      {pending.length ? <div className="al-work-status" role="status"><LuClock3 size={15} /> {pending.length} deletion{pending.length === 1 ? '' : 's'} in the recoverable processing queue.</div> : null}

      <nav className="al-tabs" role="tablist" aria-label="Account lifecycle workspace">
        {TABS.map(([id, label]) => <button type="button" role="tab" aria-selected={tab === id} aria-controls={`account-lifecycle-panel-${id}`} id={`account-lifecycle-tab-${id}`} className={tab === id ? 'is-active' : ''} onClick={() => setTab(id)} key={id}>{label}{id === 'history' && counts?.pendingDeletions ? <span className="al-tab-count">{counts.pendingDeletions}</span> : null}</button>)}
      </nav>

      <section className="al-panel" role="tabpanel" id={`account-lifecycle-panel-${tab}`} aria-labelledby={`account-lifecycle-tab-${tab}`}>
        {tab === 'active' || tab === 'archived' ? (
          <>
            <div className="al-directory-head"><div><h2>{activeTab}</h2><p>Search creators, usernames and organizations across Instagram and YouTube.</p></div><span className="al-result-count">{directory.total ? `${formatNumber(directory.total)} results` : 'Account directory'}</span></div>
            <div className="al-toolbar">
              <label className="al-search"><LuSearch size={17} /><span className="al-visually-hidden">Search accounts</span><input value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} placeholder="Search creators, usernames, organizations" /></label>
              <label className="al-select"><span className="al-visually-hidden">Platform</span><select value={platform} onChange={(event) => { setPlatform(event.target.value); setPage(1); }}><option value="">All platforms</option><option value="instagram">Instagram</option><option value="youtube">YouTube</option></select></label>
              <label className="al-select"><span className="al-visually-hidden">Verification</span><select value={verification} onChange={(event) => { setVerification(event.target.value); setPage(1); }}><option value="">All verification</option><option value="verified">Verified</option><option value="pending">Pending</option></select></label>
              <label className="al-select"><span className="al-visually-hidden">Automatic synchronization</span><select value={sync} onChange={(event) => { setSync(event.target.value); setPage(1); }}><option value="">All sync states</option><option value="enabled">Sync on</option><option value="paused">Paused</option><option value="disabled">Sync off</option></select></label>
              {hasDirectoryFilters ? <button type="button" className="al-clear-filters" onClick={() => { setSearch(''); setPlatform(''); setVerification(''); setSync(''); setPage(1); }}>Clear filters</button> : null}
            </div>
            <AccountDirectory
              status={tab}
              accounts={accounts}
              page={directory.page || page}
              pages={directory.pages}
              total={directory.total}
              loading={directoryLoading}
              error={directoryError}
              canDelete={canDelete}
              busyRow={busyRow}
              onPage={setPage}
              onArchive={(account) => changeAccountStatus(account, 'archive')}
              onRestore={(account) => changeAccountStatus(account, 'restore')}
              onDelete={openPreview}
            />
          </>
        ) : null}
        {tab === 'history' ? (
          <>
            <div className="al-directory-head"><div><h2>Deletion history</h2><p>Minimal audit history for internal GuideXpert account removal.</p></div></div>
            <DeletionHistory rows={history} loading={historyLoading} error={historyError} canDelete={canDelete} onAdvance={resumeDeletion} resuming={resuming} />
          </>
        ) : null}
        {tab === 'privacy' ? <PrivacyRequestsTab /> : null}
      </section>

      <ImpactDrawer preview={preview} loading={previewLoading} error={previewError} onClose={closePreview} onContinue={() => { setConfirmOpen(true); setConfirmError(''); }} />
      <ConfirmDeletionDialog open={confirmOpen} preview={preview} value={confirmationText} setValue={setConfirmationText} password={password} setPassword={setPassword} error={confirmError} busy={confirmBusy} onClose={() => setConfirmOpen(false)} onConfirm={submitDeletion} />
    </main>
  );
}
