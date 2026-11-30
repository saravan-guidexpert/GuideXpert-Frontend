import { useEffect, useState } from 'react';
import { formatTimestamp } from './analytics/format';
import { Link } from 'react-router-dom';
import {
  archiveUgcCreator,
  archiveUgcCreatorAccount,
  createUgcCreator,
  createUgcCreatorAccount,
  getUgcCreator,
  getUgcAnalyticsCreator,
  listUgcAnalyticsCreators,
  listUgcCreators,
  restoreUgcCreator,
  restoreUgcCreatorAccount,
  updateUgcCreator,
  updateUgcCreatorAccount,
} from '../../utils/adminApi';

function Field({ label, children }) {
  return (
    <label className="block text-sm text-slate-700">
      <span className="font-medium">{label}</span>
      <div className="mt-1">{children}</div>
    </label>
  );
}

const inputClass = 'w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900';

function identityLabel(creator) {
  if (!creator.accountCount) return 'No accounts';
  const pending = (creator.accounts || []).some((account) => account.identityStatus !== 'verified');
  return pending ? 'Pending verification' : 'Verified';
}

function audienceLabel(row) {
  if (!row?.accounts?.length) return 'No collected analytics';
  return row.accounts.map((account) => (
    account.platform === 'youtube'
      ? `${account.subscribers?.value ?? 'Unavailable'} subscribers`
      : `${account.followers?.value ?? 'Unavailable'} followers`
  )).join(', ');
}

function latestObservation(row) {
  const times = (row?.accounts || []).map((account) => account.lastObservedAt).filter(Boolean).sort();
  return times.length ? formatTimestamp(times[times.length - 1]) : 'Registered';
}

function CreatorForm({ onCancel, onSaved, onPartial }) {
  const [displayName, setDisplayName] = useState('');
  const [organizationName, setOrganizationName] = useState('');
  const [notes, setNotes] = useState('');
  const [instagramUrl, setInstagramUrl] = useState('');
  const [youtubeUrl, setYoutubeUrl] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  async function onSubmit(event) {
    event.preventDefault();
    if (saving) return;
    const name = displayName.trim();
    if (!name) {
      setError('Display name is required.');
      return;
    }
    if (name.length > 120) {
      setError('Display name is too long.');
      return;
    }
    if (notes.trim().length > 2000) {
      setError('Notes are too long.');
      return;
    }
    setSaving(true);
    setError('');
    const created = await createUgcCreator({
      displayName: name,
      organizationName: organizationName.trim(),
      notes: notes.trim(),
    });
    if (!created.success) {
      setError(created.message || 'The creator could not be saved.');
      setSaving(false);
      return;
    }
    const creatorId = created.data.creator.id;
    const failures = [];
    const urls = [
      ['Instagram', instagramUrl.trim()],
      ['YouTube', youtubeUrl.trim()],
    ];
    for (const [platform, profileUrl] of urls) {
      if (!profileUrl) continue;
      const linked = await createUgcCreatorAccount(creatorId, { profileUrl });
      if (!linked.success) failures.push(`${platform}: ${linked.message || 'The account was not linked.'}`);
    }
    setSaving(false);
    if (failures.length > 0) {
      onPartial(creatorId, failures);
      return;
    }
    onSaved();
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4 rounded-lg border border-slate-200 bg-white p-6">
      <h2 className="text-base font-semibold text-slate-900">Add creator</h2>
      <Field label="Display name">
        <input className={inputClass} value={displayName} onChange={(event) => setDisplayName(event.target.value)} />
      </Field>
      <Field label="Organization">
        <input className={inputClass} value={organizationName} onChange={(event) => setOrganizationName(event.target.value)} />
      </Field>
      <Field label="Notes">
        <textarea className={inputClass} rows={3} value={notes} onChange={(event) => setNotes(event.target.value)} />
      </Field>
      <Field label="Instagram profile URL">
        <input className={inputClass} value={instagramUrl} onChange={(event) => setInstagramUrl(event.target.value)} placeholder="https://www.instagram.com/example/" />
      </Field>
      <Field label="YouTube channel URL">
        <input className={inputClass} value={youtubeUrl} onChange={(event) => setYoutubeUrl(event.target.value)} placeholder="https://www.youtube.com/@example" />
      </Field>
      {error && <p className="text-sm text-red-700">{error}</p>}
      <div className="flex gap-3">
        <button type="submit" disabled={saving} className="rounded-md bg-slate-900 px-3 py-2 text-sm font-medium text-white disabled:opacity-60">
          {saving ? 'Saving creator' : 'Save creator'}
        </button>
        <button type="button" onClick={onCancel} className="rounded-md border border-slate-300 px-3 py-2 text-sm">Cancel</button>
      </div>
    </form>
  );
}

function CreatorDetail({ creatorId, notice, onBack }) {
  const [creator, setCreator] = useState(null);
  const [error, setError] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [organizationName, setOrganizationName] = useState('');
  const [notes, setNotes] = useState('');
  const [profileUrl, setProfileUrl] = useState('');
  const [analyticsAccounts, setAnalyticsAccounts] = useState([]);
  const [editingAccount, setEditingAccount] = useState(null);
  const [editUrl, setEditUrl] = useState('');
  const [saving, setSaving] = useState(false);

  async function load() {
    const result = await getUgcCreator(creatorId);
    if (!result.success) {
      setError(result.message || 'The creator could not be loaded.');
      return;
    }
    const next = result.data.creator;
    setCreator(next);
    setDisplayName(next.displayName);
    setOrganizationName(next.organizationName || '');
    setNotes(next.notes || '');
  }

  useEffect(() => {
    let active = true;
    getUgcCreator(creatorId).then((result) => {
      if (!active) return;
      if (!result.success) {
        setError(result.message || 'The creator could not be loaded.');
        return;
      }
      setCreator(result.data.creator);
      setDisplayName(result.data.creator.displayName);
      setOrganizationName(result.data.creator.organizationName || '');
      setNotes(result.data.creator.notes || '');
    });
    if (creatorId) {
      getUgcAnalyticsCreator(creatorId, {}).then((analytics) => {
        if (!active) return;
        const accounts = analytics.success ? analytics.data.creatorOverview?.accounts || [] : [];
        setAnalyticsAccounts(accounts);
      });
    }
    return () => {
      active = false;
    };
  }, [creatorId]);

  async function saveCreator(event) {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    setError('');
    const result = await updateUgcCreator(creatorId, {
      displayName: displayName.trim(),
      organizationName: organizationName.trim(),
      notes: notes.trim(),
    });
    setSaving(false);
    if (!result.success) {
      setError(result.message || 'The creator could not be updated.');
      return;
    }
    setCreator(result.data.creator);
  }

  async function changeStatus(action) {
    if (saving) return;
    setSaving(true);
    setError('');
    const result = await action(creatorId);
    setSaving(false);
    if (!result.success) {
      setError(result.message || 'The creator status could not be changed.');
      return;
    }
    await load();
  }

  async function addAccount(event) {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    setError('');
    const result = await createUgcCreatorAccount(creatorId, { profileUrl: profileUrl.trim() });
    setSaving(false);
    if (!result.success) {
      setError(result.message || 'The account could not be linked.');
      return;
    }
    setProfileUrl('');
    await load();
  }

  async function saveAccount(event) {
    event.preventDefault();
    if (saving || !editingAccount) return;
    setSaving(true);
    setError('');
    const result = await updateUgcCreatorAccount(creatorId, editingAccount, { profileUrl: editUrl.trim() });
    setSaving(false);
    if (!result.success) {
      setError(result.message || 'The account could not be updated.');
      return;
    }
    setEditingAccount(null);
    setEditUrl('');
    await load();
  }

  async function changeAccount(account, action) {
    if (saving) return;
    setSaving(true);
    setError('');
    const result = await action(creatorId, account.id);
    setSaving(false);
    if (!result.success) {
      setError(result.message || 'The account status could not be changed.');
      return;
    }
    await load();
  }

  if (!creator && !error) return <p className="text-sm text-slate-600">Loading creator.</p>;
  if (!creator) return <p className="text-sm text-red-700">{error}</p>;

  return (
    <div className="space-y-6">
      <button type="button" onClick={onBack} className="text-sm text-slate-600">Back to creators</button>
      {notice && <p className="rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">{notice}</p>}
      <form onSubmit={saveCreator} className="space-y-4 rounded-lg border border-slate-200 bg-white p-6">
        <h2 className="text-base font-semibold text-slate-900">{creator.displayName}</h2>
        <p className="text-sm text-slate-600">{creator.status === 'archived' ? 'Archived' : 'Active'}</p>
        <Field label="Display name">
          <input className={inputClass} value={displayName} onChange={(event) => setDisplayName(event.target.value)} />
        </Field>
        <Field label="Organization">
          <input className={inputClass} value={organizationName} onChange={(event) => setOrganizationName(event.target.value)} />
        </Field>
        <Field label="Notes">
          <textarea className={inputClass} rows={3} value={notes} onChange={(event) => setNotes(event.target.value)} />
        </Field>
        {error && <p className="text-sm text-red-700">{error}</p>}
        <div className="flex flex-wrap gap-3">
          <button type="submit" disabled={saving} className="rounded-md bg-slate-900 px-3 py-2 text-sm font-medium text-white disabled:opacity-60">Save changes</button>
          {creator.status === 'active' ? (
            <button type="button" disabled={saving} onClick={() => changeStatus(archiveUgcCreator)} className="rounded-md border border-slate-300 px-3 py-2 text-sm">Archive creator</button>
          ) : (
            <button type="button" disabled={saving} onClick={() => changeStatus(restoreUgcCreator)} className="rounded-md border border-slate-300 px-3 py-2 text-sm">Restore creator</button>
          )}
        </div>
      </form>
      <section className="rounded-lg border border-slate-200 bg-white p-6">
        <h2 className="text-base font-semibold text-slate-900">Platform accounts</h2>
        <ul className="mt-4 space-y-3">
          {(creator.accounts || []).map((account) => (
            <li key={account.id} className="rounded-md border border-slate-200 p-3 text-sm">
              <p className="font-medium capitalize text-slate-900">{account.platform}</p>
              <p className="mt-1 break-all text-slate-600">{account.canonicalProfileUrl}</p>
              <p className="mt-1 text-slate-600">
                {account.identityStatus === 'verified' ? 'Verified' : 'Pending verification'}
                {' · '}
                {account.status === 'archived' ? 'Archived account' : 'Active account'}
                {' · Not synced'}
                {' · '}
                {analyticsAccounts.some((row) => row.accountOverview?.account?.id === account.id && row.accountOverview?.observation?.latestObservedAt)
                  ? 'Collected analytics available'
                  : 'Registered. No collected analytics.'}
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                {account.status === 'active' ? (
                  <button type="button" className="rounded-md border border-slate-300 px-2 py-1" onClick={() => changeAccount(account, archiveUgcCreatorAccount)}>Archive account</button>
                ) : (
                  <button type="button" className="rounded-md border border-slate-300 px-2 py-1" onClick={() => changeAccount(account, restoreUgcCreatorAccount)}>Restore account</button>
                )}
                {account.identityStatus !== 'verified' && account.status === 'active' && (
                  <button type="button" className="rounded-md border border-slate-300 px-2 py-1" onClick={() => { setEditingAccount(account.id); setEditUrl(account.canonicalProfileUrl); }}>Edit URL</button>
                )}
              </div>
            </li>
          ))}
          {(creator.accounts || []).length === 0 && <li className="text-sm text-slate-600">No platform accounts are linked.</li>}
        </ul>
        {editingAccount && (
          <form onSubmit={saveAccount} className="mt-4 space-y-3">
            <Field label="Profile URL">
              <input className={inputClass} value={editUrl} onChange={(event) => setEditUrl(event.target.value)} />
            </Field>
            <button type="submit" disabled={saving} className="rounded-md bg-slate-900 px-3 py-2 text-sm font-medium text-white disabled:opacity-60">Save account</button>
          </form>
        )}
        <form onSubmit={addAccount} className="mt-4 flex flex-col gap-3 sm:flex-row">
          <input className={inputClass} aria-label="New profile URL" value={profileUrl} onChange={(event) => setProfileUrl(event.target.value)} placeholder="https://www.instagram.com/example/" />
          <button type="submit" disabled={saving} className="rounded-md border border-slate-300 px-3 py-2 text-sm">Add account</button>
        </form>
      </section>
    </div>
  );
}

export default function UgcCreatorsPage() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('active');
  const [platform, setPlatform] = useState('');
  const [page, setPage] = useState(1);
  const [mode, setMode] = useState('list');
  const [selectedId, setSelectedId] = useState(null);
  const [notice, setNotice] = useState('');
  const [analyticsByCreator, setAnalyticsByCreator] = useState({});

  async function load(nextPage = page, filters = { q, status, platform }) {
    setLoading(true);
    setError('');
    const response = await listUgcCreators({
      q: filters.q,
      status: filters.status,
      platform: filters.platform,
      page: nextPage,
    });
    setLoading(false);
    if (!response.success) {
      setError(response.message || 'Creators could not be loaded.');
      setResult(null);
      return;
    }
    setResult(response.data);
    const analytics = await listUgcAnalyticsCreators({
      q: filters.q || undefined,
      platform: filters.platform || undefined,
      page: nextPage,
      pageSize: '20',
    });
    if (analytics?.success) {
      const next = {};
      for (const row of analytics.data.creators || []) next[row.creatorId] = row;
      setAnalyticsByCreator(next);
    }
  }

  useEffect(() => {
    let active = true;
    listUgcCreators({ status: 'active', page: 1 }).then((response) => {
      if (!active) return;
      setLoading(false);
      if (!response.success) {
        setError(response.message || 'Creators could not be loaded.');
        return;
      }
      setResult(response.data);
      listUgcAnalyticsCreators({ page: 1, pageSize: '20' }).then((analytics) => {
        if (!active || !analytics?.success) return;
        const next = {};
        for (const row of analytics.data.creators || []) next[row.creatorId] = row;
        setAnalyticsByCreator(next);
      });
    });
    return () => {
      active = false;
    };
  }, []);

  function applyFilters(event) {
    event.preventDefault();
    setPage(1);
    setMode('list');
    load(1, { q, status, platform });
  }

  const creators = result?.creators || [];
  const total = result?.total || 0;
  const limit = result?.limit || 20;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-semibold text-slate-900">Creators</h2>
        {mode === 'list' && (
          <button type="button" onClick={() => { setMode('create'); setNotice(''); }} className="rounded-md bg-slate-900 px-3 py-2 text-sm font-medium text-white">Add creator</button>
        )}
      </div>
      {mode === 'create' && (
        <CreatorForm
          onCancel={() => setMode('list')}
          onSaved={() => { setMode('list'); load(page); }}
          onPartial={(creatorId, failures) => {
            setSelectedId(creatorId);
            setNotice(`The creator was saved, but an account was not linked. ${failures.join(' ')}`);
            setMode('detail');
          }}
        />
      )}
      {mode === 'detail' && selectedId && (
        <CreatorDetail creatorId={selectedId} notice={notice} onBack={() => { setMode('list'); setNotice(''); load(page); }} />
      )}
      {mode === 'list' && (
        <>
          <form onSubmit={applyFilters} className="grid gap-3 rounded-lg border border-slate-200 bg-white p-4 sm:grid-cols-4">
            <Field label="Search creators">
              <input className={inputClass} value={q} onChange={(event) => setQ(event.target.value)} />
            </Field>
            <Field label="Status">
              <select className={inputClass} value={status} onChange={(event) => setStatus(event.target.value)}>
                <option value="active">Active</option>
                <option value="archived">Archived</option>
                <option value="all">All</option>
              </select>
            </Field>
            <Field label="Platform">
              <select className={inputClass} value={platform} onChange={(event) => setPlatform(event.target.value)}>
                <option value="">Any</option>
                <option value="instagram">Instagram</option>
                <option value="youtube">YouTube</option>
              </select>
            </Field>
            <div className="flex items-end">
              <button type="submit" className="rounded-md border border-slate-300 px-3 py-2 text-sm">Search</button>
            </div>
          </form>
          {loading && <p className="text-sm text-slate-600">Loading creators.</p>}
          {!loading && error && <p className="text-sm text-red-700">{error}</p>}
          {!loading && !error && creators.length === 0 && <p className="text-sm text-slate-600">No creators match this view.</p>}
          {!loading && !error && creators.length > 0 && (
            <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
              <table className="min-w-full text-left text-sm">
                <thead className="border-b border-slate-200 text-slate-500">
                  <tr>
                    <th className="px-4 py-3 font-medium">Name</th>
                    <th className="px-4 py-3 font-medium">Organization</th>
                    <th className="px-4 py-3 font-medium">Accounts</th>
                    <th className="px-4 py-3 font-medium">Verification</th>
                    <th className="px-4 py-3 font-medium">Audience</th>
                    <th className="px-4 py-3 font-medium">Collected</th>
                    <th className="px-4 py-3 font-medium">Last observation</th>
                    <th className="px-4 py-3 font-medium">State</th>
                    <th className="px-4 py-3 font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {creators.map((creator) => (
                    <tr key={creator.id} className="border-b border-slate-100">
                      <td className="px-4 py-3 font-medium text-slate-900">{creator.displayName}</td>
                      <td className="px-4 py-3 text-slate-600">{creator.organizationName || 'None'}</td>
                      <td className="px-4 py-3 text-slate-600">
                        {creator.accountCount
                          ? creator.accounts.map((account) => account.handle || account.platform).join(', ')
                          : 'None'}
                      </td>
                      <td className="px-4 py-3 text-slate-600">{identityLabel(creator)}</td>
                      <td className="px-4 py-3 text-slate-600">{audienceLabel(analyticsByCreator[creator.id])}</td>
                      <td className="px-4 py-3 text-slate-600">{analyticsByCreator[creator.id]?.collected?.tracked ?? 'No collected analytics'}</td>
                      <td className="px-4 py-3 text-slate-600">{latestObservation(analyticsByCreator[creator.id])}</td>
                      <td className="px-4 py-3 text-slate-600">{creator.status === 'archived' ? 'Archived' : 'Active'}</td>
                      <td className="px-4 py-3">
                        <button type="button" className="text-slate-900 underline" onClick={() => { setSelectedId(creator.id); setNotice(''); setMode('detail'); }}>Open</button>
                        {creator.status === 'active' ? <Link className="ml-3 underline" to={`/ugc/admin/creators/${creator.id}`}>View analytics</Link> : null}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {!loading && !error && total > limit && (
            <div className="flex items-center gap-3 text-sm">
              <button type="button" disabled={page <= 1} className="rounded-md border border-slate-300 px-3 py-2 disabled:opacity-50" onClick={() => { const next = page - 1; setPage(next); load(next); }}>Previous</button>
              <span>Page {page}</span>
              <button type="button" disabled={page * limit >= total} className="rounded-md border border-slate-300 px-3 py-2 disabled:opacity-50" onClick={() => { const next = page + 1; setPage(next); load(next); }}>Next</button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
