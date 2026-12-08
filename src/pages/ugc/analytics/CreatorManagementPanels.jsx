import { useState } from 'react';
import { Link } from 'react-router-dom';
import { LuArrowUpRight, LuBadgeCheck, LuPause, LuPlay, LuPlus, LuRefreshCw } from 'react-icons/lu';
import {
  archiveUgcCreator,
  archiveUgcCreatorAccount,
  archiveUgcInfluencer,
  configureUgcInfluencerSchedule,
  postUgcOperation,
  requestUgcInfluencerCollection,
  requestUgcInfluencerVerification,
  restoreUgcCreator,
  restoreUgcCreatorAccount,
  updateUgcCreator,
  updateUgcCreatorAccount,
  updateUgcInfluencer,
} from '../../../utils/adminApi';
import HistoricalCollection from '../HistoricalCollection.jsx';
import { shortWhen, TRACKING_LABELS } from '../influencers/constants';
import { ConfirmDialog, PlatformGlyph } from '../influencers/sharedUi';
import { formatTimestamp } from './format';

export function ConnectedAccountsSection({
  creator,
  influencerRows,
  operationsAccounts,
  onLinkAccount,
  onRefresh,
}) {
  const [busyId, setBusyId] = useState('');
  const [editingUrlId, setEditingUrlId] = useState('');
  const [urlDraft, setUrlDraft] = useState('');
  const [editingMetaRow, setEditingMetaRow] = useState(null);
  const [metaDraft, setMetaDraft] = useState({ displayName: '', tags: '', priority: 'normal', notes: '' });
  const [confirming, setConfirming] = useState(null);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  const accounts = creator?.accounts || [];
  const infById = new Map((influencerRows || []).map((r) => [r.id, r]));
  const opsById = new Map((operationsAccounts || []).map((r) => [r.accountId, r]));

  async function act(id, fn, msg) {
    setBusyId(id);
    setNotice('');
    setError('');
    const res = await fn();
    setBusyId('');
    if (!res?.success) {
      setError(res?.message || 'The action could not be completed.');
      return false;
    }
    setNotice(res.message || res.data?.message || msg || 'Saved.');
    onRefresh?.();
    return true;
  }

  async function saveUrl(account) {
    const ok = await act(
      account.id,
      () => updateUgcCreatorAccount(creator.id, account.id, { profileUrl: urlDraft.trim() }),
      'Account profile URL updated.',
    );
    if (ok) {
      setEditingUrlId('');
      setUrlDraft('');
    }
  }

  async function saveMeta(event) {
    event.preventDefault();
    if (!editingMetaRow) return;
    const ok = await act(
      editingMetaRow.id,
      () => updateUgcInfluencer(editingMetaRow.id, {
        displayName: metaDraft.displayName,
        notes: metaDraft.notes,
        priority: metaDraft.priority,
        tags: metaDraft.tags.split(',').map((t) => t.trim().toLowerCase()).filter(Boolean),
      }),
      'Account metadata updated.',
    );
    if (ok) setEditingMetaRow(null);
  }

  return (
    <div className="ugc-studio-stack">
      <section className="ugc-studio-card">
        <div className="ugc-ci-performance-head">
          <div>
            <h2>Connected platform accounts</h2>
            <p>Manage Instagram and YouTube identities linked to {creator?.displayName || 'this influencer'}. Account archival is independent of creator archival.</p>
          </div>
          {creator?.status === 'active' ? (
            <button type="button" className="ugc-studio-btn is-primary" onClick={onLinkAccount}>
              <LuPlus size={14} aria-hidden="true" /> Link platform account
            </button>
          ) : null}
        </div>

        {notice ? <p className="ugc-inf-toast" role="status">{notice}</p> : null}
        {error ? <p className="ugc-inf-toast is-error" role="alert">{error}</p> : null}

        {!accounts.length ? (
          <p className="ugc-studio-empty">No platform accounts are linked to this creator yet.</p>
        ) : (
          <div className="ugc-detail-accounts">
            {accounts.map((account) => {
              const inf = infById.get(account.id);
              const ops = opsById.get(account.id);
              const isIg = account.platform === 'instagram';
              const verified = account.identityStatus === 'verified';
              const isBusy = busyId === account.id;
              return (
                <article key={account.id} className={`ugc-detail-account-card${account.status === 'archived' ? ' is-archived' : ''}`}>
                  <header className="ugc-detail-account-head">
                    <div className="ugc-detail-account-id">
                      <span className={`ugc-inf-acct-pill is-${account.platform}`}>
                        <PlatformGlyph platform={account.platform} size={14} />
                        <strong>{isIg ? 'Instagram' : 'YouTube'}</strong>
                      </span>
                      <span className="ugc-detail-handle">@{account.handle || inf?.username || 'handle unavailable'}</span>
                      <span className={`ugc-inf-identity is-${verified ? 'verified' : 'pending'}`}>
                        <i aria-hidden="true" />
                        {verified ? 'Verified' : 'Pending verification'}
                      </span>
                      {account.status === 'archived' ? <span className="ugc-inf-archived-tag">Archived</span> : null}
                    </div>
                    <div className="ugc-detail-account-links">
                      <Link className="ugc-studio-btn" to={`/ugc/admin/accounts/${account.id}`}>
                        Account analytics <LuArrowUpRight size={13} aria-hidden="true" />
                      </Link>
                      {account.canonicalProfileUrl ? (
                        <a className="ugc-studio-btn" href={account.canonicalProfileUrl} target="_blank" rel="noreferrer">
                          External profile <LuArrowUpRight size={13} aria-hidden="true" />
                        </a>
                      ) : null}
                    </div>
                  </header>

                  <dl className="ugc-detail-account-facts">
                    <div><dt>Profile URL</dt><dd>{account.canonicalProfileUrl || 'Unavailable'}</dd></div>
                    <div><dt>Sync state</dt><dd>{isIg ? (TRACKING_LABELS[inf?.automaticSynchronization || ops?.schedule?.automatic || 'disabled'] || 'Off') : 'YouTube automation restricted'}</dd></div>
                    {isIg && inf ? (
                      <>
                        <div><dt>Priority</dt><dd>{inf.priority || 'normal'}</dd></div>
                        <div><dt>Tags</dt><dd>{(inf.tags || []).length ? inf.tags.join(', ') : 'None'}</dd></div>
                      </>
                    ) : null}
                    <div><dt>Last sync</dt><dd>{inf?.lastSuccessfulSynchronization ? shortWhen(inf.lastSuccessfulSynchronization) : (account.lastSyncedAt ? shortWhen(account.lastSyncedAt) : 'Not recorded')}</dd></div>
                  </dl>

                  {editingUrlId === account.id ? (
                    <div className="ugc-detail-inline-edit">
                      <label className="ugc-field-block">
                        <span>Profile URL</span>
                        <input value={urlDraft} onChange={(e) => setUrlDraft(e.target.value)} />
                      </label>
                      <div className="ugc-inf-foot-actions">
                        <button type="button" className="ugc-btn" onClick={() => setEditingUrlId('')}>Cancel</button>
                        <button type="button" className="ugc-btn is-primary" disabled={isBusy} onClick={() => saveUrl(account)}>Save URL</button>
                      </div>
                    </div>
                  ) : null}

                  <div className="ugc-detail-account-actions">
                    {isIg && account.status === 'active' && !verified ? (
                      <button
                        type="button"
                        className="ugc-btn"
                        disabled={isBusy}
                        onClick={() => act(account.id, () => requestUgcInfluencerVerification(account.id), 'Verification requested.')}
                      >
                        Verify account
                      </button>
                    ) : null}
                    {isIg && account.status === 'active' ? (
                      <button
                        type="button"
                        className="ugc-btn"
                        disabled={isBusy}
                        onClick={() => {
                          setEditingMetaRow(inf || { id: account.id, displayName: creator.displayName, tags: [], priority: 'normal', managementNotes: '' });
                          setMetaDraft({
                            displayName: inf?.displayName || creator.displayName || '',
                            tags: (inf?.tags || []).join(', '),
                            priority: inf?.priority || 'normal',
                            notes: inf?.managementNotes || '',
                          });
                        }}
                      >
                        Edit metadata
                      </button>
                    ) : null}
                    {!verified && account.status === 'active' ? (
                      <button
                        type="button"
                        className="ugc-btn"
                        onClick={() => { setEditingUrlId(account.id); setUrlDraft(account.canonicalProfileUrl || ''); }}
                      >
                        Edit URL
                      </button>
                    ) : null}
                    {account.status === 'active' ? (
                      <button
                        type="button"
                        className="ugc-btn"
                        disabled={isBusy}
                        onClick={() => setConfirming({ type: 'archive', account })}
                      >
                        Archive account
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="ugc-btn"
                        disabled={isBusy}
                        onClick={() => setConfirming({ type: 'restore', account })}
                      >
                        Restore account
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {editingMetaRow ? (
        <section className="ugc-studio-card" aria-label="Edit account metadata">
          <h3>Edit account metadata</h3>
          <form className="ugc-inf-form" onSubmit={saveMeta}>
            <div className="ugc-inf-split">
              <label className="ugc-field-block"><span>Display name</span><input value={metaDraft.displayName} onChange={(e) => setMetaDraft((d) => ({ ...d, displayName: e.target.value }))} /></label>
              <label className="ugc-field-block"><span>Priority</span>
                <select value={metaDraft.priority} onChange={(e) => setMetaDraft((d) => ({ ...d, priority: e.target.value }))}>
                  <option value="low">Low</option>
                  <option value="normal">Normal</option>
                  <option value="high">High</option>
                </select>
              </label>
            </div>
            <label className="ugc-field-block"><span>Tags</span><input value={metaDraft.tags} onChange={(e) => setMetaDraft((d) => ({ ...d, tags: e.target.value }))} placeholder="launch, beauty" /></label>
            <label className="ugc-field-block"><span>Notes</span><input value={metaDraft.notes} onChange={(e) => setMetaDraft((d) => ({ ...d, notes: e.target.value }))} /></label>
            <div className="ugc-inf-foot-actions">
              <button type="button" className="ugc-btn" onClick={() => setEditingMetaRow(null)}>Cancel</button>
              <button type="submit" className="ugc-btn is-primary" disabled={busyId === editingMetaRow.id}>Save metadata</button>
            </div>
          </form>
        </section>
      ) : null}

      {confirming?.type === 'archive' ? (
        <ConfirmDialog
          title={`Archive @${confirming.account.handle || confirming.account.platform}?`}
          message="Archiving this platform account stops scheduled sync for this account only. The creator record and other connected accounts remain active."
          confirmLabel="Archive account"
          busy={busyId === confirming.account.id}
          onCancel={() => setConfirming(null)}
          onConfirm={async () => {
            const acc = confirming.account;
            const ok = await act(
              acc.id,
              () => (acc.platform === 'instagram'
                ? archiveUgcInfluencer(acc.id)
                : archiveUgcCreatorAccount(creator.id, acc.id)),
              'Platform account archived.',
            );
            if (ok) setConfirming(null);
          }}
        />
      ) : null}
      {confirming?.type === 'restore' ? (
        <ConfirmDialog
          title={`Restore @${confirming.account.handle || confirming.account.platform}?`}
          message="This restores the platform account to active status."
          confirmLabel="Restore account"
          tone="primary"
          busy={busyId === confirming.account.id}
          onCancel={() => setConfirming(null)}
          onConfirm={async () => {
            const acc = confirming.account;
            const ok = await act(
              acc.id,
              () => restoreUgcCreatorAccount(creator.id, acc.id),
              'Platform account restored.',
            );
            if (ok) setConfirming(null);
          }}
        />
      ) : null}
    </div>
  );
}

export function CollectionSyncSection({
  creator,
  selectedAccountId,
  influencerRows,
  operationsAccounts,
  syncHistory,
  onRefresh,
}) {
  const [busyId, setBusyId] = useState('');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  const accounts = creator?.accounts || [];
  const igAccounts = accounts.filter((a) => a.platform === 'instagram');
  const activeIg = igAccounts.find((a) => a.id === selectedAccountId) || igAccounts[0] || null;
  const inf = (influencerRows || []).find((r) => r.id === activeIg?.id) || null;
  const ops = (operationsAccounts || []).find((r) => r.accountId === activeIg?.id) || null;

  async function act(id, fn, msg) {
    setBusyId(id);
    setNotice('');
    setError('');
    const res = await fn();
    setBusyId('');
    if (!res?.success) {
      setError(res?.message || 'Action failed.');
      return;
    }
    setNotice(res.message || res.data?.message || msg || 'Action recorded.');
    onRefresh?.();
  }

  return (
    <div className="ugc-studio-stack">
      {notice ? <p className="ugc-inf-toast" role="status">{notice}</p> : null}
      {error ? <p className="ugc-inf-toast is-error" role="alert">{error}</p> : null}

      {activeIg ? (
        <section className="ugc-studio-card">
          <div className="ugc-ci-performance-head">
            <div>
              <h2>Synchronization &amp; collection controls</h2>
              <p>@{activeIg.handle || inf?.username || 'instagram'} · Schedule: 6:00 AM and 4:00 PM IST</p>
            </div>
            <div className="ugc-detail-account-links">
              <Link className="ugc-studio-btn" to={`/ugc/admin/sync?accountId=${activeIg.id}`}>
                <LuRefreshCw size={13} aria-hidden="true" /> Full sync history
              </Link>
              <Link className="ugc-studio-btn" to="/ugc/admin/automation">Automation settings</Link>
            </div>
          </div>

          <dl className="ugc-detail-account-facts">
            <div><dt>Verification</dt><dd>{activeIg.identityStatus === 'verified' ? 'Verified' : 'Pending verification'}</dd></div>
            <div><dt>Automatic tracking</dt><dd>{TRACKING_LABELS[inf?.automaticSynchronization || ops?.schedule?.automatic || 'disabled'] || 'Off'}</dd></div>
            <div><dt>Last success</dt><dd>{inf?.lastSuccessfulSynchronization ? formatTimestamp(inf.lastSuccessfulSynchronization, 'Asia/Kolkata') : 'Not recorded'}</dd></div>
            <div><dt>Next eligible</dt><dd>{inf?.nextEligibleSynchronization ? formatTimestamp(inf.nextEligibleSynchronization, 'Asia/Kolkata') : 'Not scheduled'}</dd></div>
          </dl>

          <div className="ugc-detail-account-actions">
            {activeIg.identityStatus !== 'verified' && activeIg.status === 'active' ? (
              <button type="button" className="ugc-btn is-primary" disabled={busyId === activeIg.id} onClick={() => act(activeIg.id, () => requestUgcInfluencerVerification(activeIg.id), 'Verification requested.')}>
                <LuBadgeCheck size={14} aria-hidden="true" /> Verify account
              </button>
            ) : null}
            {activeIg.identityStatus === 'verified' && activeIg.status === 'active' ? (
              <>
                <button type="button" className="ugc-btn" disabled={busyId === activeIg.id} onClick={() => act(activeIg.id, () => requestUgcInfluencerCollection(activeIg.id), 'Initial collection requested.')}>
                  Initial collection
                </button>
                <button type="button" className="ugc-btn" disabled={busyId === activeIg.id} onClick={() => act(activeIg.id, () => postUgcOperation(activeIg.id, 'synchronize', {}), 'Manual synchronization queued.')}>
                  <LuRefreshCw size={13} aria-hidden="true" /> Sync now
                </button>
                {inf?.automaticSynchronization === 'enabled' ? (
                  <button
                    type="button"
                    className="ugc-btn"
                    disabled={busyId === activeIg.id}
                    onClick={() => act(activeIg.id, () => configureUgcInfluencerSchedule(activeIg.id, { cadence: inf.cadence === 'manual_only' ? 'twice_daily_ist' : (inf.cadence || 'twice_daily_ist'), enabled: true, paused: true }), 'Automatic tracking paused.')}
                  >
                    <LuPause size={13} aria-hidden="true" /> Pause automatic tracking
                  </button>
                ) : (
                  <button
                    type="button"
                    className="ugc-btn"
                    disabled={busyId === activeIg.id}
                    onClick={() => act(activeIg.id, () => configureUgcInfluencerSchedule(activeIg.id, { cadence: 'twice_daily_ist', enabled: true, paused: false }), 'Automatic tracking enabled (6:00 AM and 4:00 PM IST).')}
                  >
                    <LuPlay size={13} aria-hidden="true" /> {inf?.automaticSynchronization === 'paused' ? 'Resume automatic tracking' : 'Enable automatic tracking'}
                  </button>
                )}
              </>
            ) : null}
          </div>
        </section>
      ) : (
        <section className="ugc-studio-card">
          <h2>Collection &amp; synchronization</h2>
          <p>Automatic synchronization and historical collection apply to Instagram accounts. YouTube automation remains restricted per operational policy.</p>
        </section>
      )}

      {activeIg ? (
        <section aria-label="Content collection">
          <HistoricalCollection key={activeIg.id} accountId={activeIg.id} variant="detail" />
        </section>
      ) : null}

      <section className="ugc-studio-card">
        <h3>Recent synchronization history</h3>
        {!(syncHistory || []).length ? (
          <p className="ugc-studio-empty">No synchronization runs recorded for this creator yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="ugc-studio-table">
              <thead>
                <tr>
                  <th>Account</th>
                  <th>Scope</th>
                  <th>Status</th>
                  <th>Completed / Updated</th>
                  <th>Error</th>
                </tr>
              </thead>
              <tbody>
                {syncHistory.slice(0, 10).map((run) => (
                  <tr key={run.id || run._id || `${run.accountId}-${run.createdAt}`}>
                    <td>{run.handle ? `@${run.handle}` : run.platform || 'Account'}</td>
                    <td>{run.scope || 'sync'}</td>
                    <td>{run.status}</td>
                    <td>{formatTimestamp(run.completedAt || run.updatedAt || run.createdAt, 'Asia/Kolkata')}</td>
                    <td>{run.error?.message || run.error?.code || '—'}</td>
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

export function CreatorSettingsSection({ creator, onRefresh }) {
  const [displayName, setDisplayName] = useState(creator?.displayName || '');
  const [organizationName, setOrganizationName] = useState(creator?.organizationName || '');
  const [notes, setNotes] = useState(creator?.notes || '');
  const [saving, setSaving] = useState(false);
  const [confirmAction, setConfirmAction] = useState(null);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  if (!creator) return null;

  async function saveMetadata(event) {
    event.preventDefault();
    if (saving) return;
    if (!displayName.trim()) {
      setError('Display name is required.');
      return;
    }
    setSaving(true);
    setNotice('');
    setError('');
    const res = await updateUgcCreator(creator.id, {
      displayName: displayName.trim(),
      organizationName: organizationName.trim(),
      notes: notes.trim(),
    });
    setSaving(false);
    if (!res?.success) {
      setError(res?.message || 'The creator could not be updated.');
      return;
    }
    setNotice('Creator metadata updated.');
    onRefresh?.();
  }

  async function toggleArchiveCreator() {
    setSaving(true);
    setNotice('');
    setError('');
    const fn = creator.status === 'active' ? archiveUgcCreator : restoreUgcCreator;
    const res = await fn(creator.id);
    setSaving(false);
    setConfirmAction(null);
    if (!res?.success) {
      setError(res?.message || 'Creator status could not be updated.');
      return;
    }
    setNotice(creator.status === 'active' ? 'Creator archived.' : 'Creator restored.');
    onRefresh?.();
  }

  return (
    <div className="ugc-studio-stack">
      <section className="ugc-studio-card">
        <h2>Creator profile settings</h2>
        <p>Edit the parent creator identity. Platform-specific settings and individual account archival live under Connected Accounts.</p>
        {notice ? <p className="ugc-inf-toast" role="status">{notice}</p> : null}
        {error ? <p className="ugc-inf-toast is-error" role="alert">{error}</p> : null}
        <form className="ugc-inf-form" onSubmit={saveMetadata}>
          <div className="ugc-inf-split">
            <label className="ugc-field-block is-required"><span>Display name</span>
              <input value={displayName} onChange={(e) => setDisplayName(e.target.value)} required />
            </label>
            <label className="ugc-field-block"><span>Organization or brand</span>
              <input value={organizationName} onChange={(e) => setOrganizationName(e.target.value)} />
            </label>
          </div>
          <label className="ugc-field-block"><span>Notes</span>
            <textarea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} />
          </label>
          <div className="ugc-inf-foot-actions">
            <button type="submit" className="ugc-btn is-primary" disabled={saving}>{saving ? 'Saving…' : 'Save changes'}</button>
          </div>
        </form>
      </section>

      <section className="ugc-studio-card ugc-danger-card">
        <h2>Creator archival</h2>
        <p>
          Archiving an entire creator hides the creator record from active directories while retaining all historical observations.
          To archive only one social platform account, use the <strong>Connected Accounts</strong> section instead.
        </p>
        <div className="ugc-detail-account-actions">
          {creator.status === 'active' ? (
            <button type="button" className="ugc-btn is-danger" disabled={saving} onClick={() => setConfirmAction('archive')}>
              Archive creator
            </button>
          ) : (
            <button type="button" className="ugc-btn is-primary" disabled={saving} onClick={() => setConfirmAction('restore')}>
              Restore creator
            </button>
          )}
        </div>
      </section>

      {confirmAction === 'archive' ? (
        <ConfirmDialog
          title={`Archive creator "${creator.displayName}"?`}
          message="This archives the entire creator identity. Stored accounts and historical analytics remain preserved and can be restored later."
          confirmLabel="Archive creator"
          busy={saving}
          onCancel={() => setConfirmAction(null)}
          onConfirm={toggleArchiveCreator}
        />
      ) : null}
      {confirmAction === 'restore' ? (
        <ConfirmDialog
          title={`Restore creator "${creator.displayName}"?`}
          message="This restores the creator identity to active status."
          confirmLabel="Restore creator"
          tone="primary"
          busy={saving}
          onCancel={() => setConfirmAction(null)}
          onConfirm={toggleArchiveCreator}
        />
      ) : null}
    </div>
  );
}
