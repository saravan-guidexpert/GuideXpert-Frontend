import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { LuCheck, LuX } from 'react-icons/lu';
import {
  configureUgcInfluencerSchedule,
  getUgcInfluencerStatus,
  registerUgcInfluencer,
  requestUgcInfluencerCollection,
  requestUgcInfluencerVerification,
  setUgcInfluencerCollectionMode,
} from '../../utils/adminApi';
import HistoricalCollection from './HistoricalCollection';

const STORAGE_KEY = 'ugc-onboarding-account';

const STEPS = [
  ['Account', 'Public identity and preference'],
  ['Review', 'Check details before registration'],
  ['Verification', 'Stored provider identity'],
  ['Collection', 'Initial public collection'],
  ['Automation', 'Automatic collection'],
  ['Finish', 'What is actually complete'],
];

const STAGE_TITLES = [
  'Account information',
  'Review registration',
  'Identity verification',
  'Initial collection',
  'Automatic collection',
  'Onboarding summary',
];

const COLLECTION_OPTIONS = [
  ['latest_five', 'Fetch latest 5 posts', 'The default. One public collection of the five newest posts.'],
  ['historical', 'Fetch all historical posts', 'Collects the account’s full public post history in batches with checkpoints. It needs a verified profile. You confirm the scope and choose whether the posts are classified.'],
  ['register_only', 'Register account only', 'Keeps the account registered and verified without collecting any content now.'],
];

function normalizeIdentity(value) {
  const raw = String(value || '').trim();
  if (!raw || /[\s\\]/.test(raw) || raw.length > 500) return null;
  if (/^[a-z][a-z0-9+.-]*:/i.test(raw) && !/^https:\/\//i.test(raw)) return null;
  let candidate = raw;
  if (!/^https:\/\//i.test(raw)) {
    const handle = raw.replace(/^@/, '');
    if (!/^[A-Za-z0-9._]{1,30}$/.test(handle) || handle.startsWith('.') || handle.endsWith('.') || handle.includes('..')) return null;
    candidate = `https://www.instagram.com/${handle}/`;
  }
  try {
    const url = new URL(candidate);
    const host = url.hostname.toLowerCase();
    if (url.username || url.password || url.protocol !== 'https:') return null;
    if (host.endsWith('youtube.com')) return { youtube: true };
    if (!['instagram.com', 'www.instagram.com', 'm.instagram.com'].includes(host)) return null;
    const parts = url.pathname.split('/').filter(Boolean);
    if (parts.length !== 1) return null;
    const handle = parts[0].toLowerCase();
    if (!/^[a-z0-9._]{1,30}$/.test(handle)) return null;
    return { handle, url: `https://www.instagram.com/${handle}/` };
  } catch {
    return null;
  }
}

function whenStamp(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return `${date.toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })} IST`;
}

function useDialogKey(onRequestClose) {
  const ref = useRef(null);
  const closeRef = useRef(onRequestClose);
  useEffect(() => {
    closeRef.current = onRequestClose;
  });
  useEffect(() => {
    const root = ref.current;
    if (!root) return undefined;
    const previous = document.activeElement;
    function focusable() {
      return [...root.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), summary')];
    }
    const initial = root.querySelector('[data-autofocus]') || focusable()[0] || root;
    initial.focus();
    function onKey(event) {
      if (event.key === 'Escape') {
        event.preventDefault();
        closeRef.current();
        return;
      }
      if (event.key !== 'Tab') return;
      const items = focusable();
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      if (previous instanceof HTMLElement) previous.focus();
    };
  }, []);
  return ref;
}

export default function InfluencerOnboarding({ onClose, admission = null }) {
  const [step, setStep] = useState(0);
  const [platform, setPlatform] = useState('instagram');
  const [identity, setIdentity] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [tags, setTags] = useState('');
  const [priority, setPriority] = useState('normal');
  const [notes, setNotes] = useState('');
  const [autoSync, setAutoSync] = useState(true);
  const [error, setError] = useState('');
  const [registration, setRegistration] = useState(null);
  const [status, setStatus] = useState(null);
  const [collectionMode, setCollectionMode] = useState('latest_five');
  const [savedMode, setSavedMode] = useState(null);
  const [historicalState, setHistoricalState] = useState({ authorized: false });
  const modeSeeded = useRef(false);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const parsed = normalizeIdentity(identity);

  function requestClose() {
    const dirty = !registration && Boolean(
      identity.trim()
      || displayName.trim()
      || tags.trim()
      || notes.trim()
      || priority !== 'normal'
      || platform !== 'instagram'
      || autoSync !== true
      || step > 0,
    );
    if (dirty && !window.confirm('Close onboarding? Unsaved account details will be discarded.')) return;
    onClose(Boolean(registration));
  }

  const dialogRef = useDialogKey(requestClose);
  const stepped = useRef(false);

  async function refreshStatus(accountId) {
    const response = await getUgcInfluencerStatus(accountId);
    if (response?.success) setStatus(response.data);
    return response;
  }

  useEffect(() => {
    if (modeSeeded.current || !status?.initialCollectionMode) return;
    modeSeeded.current = true;
    setCollectionMode(status.initialCollectionMode);
    if (status.initialCollectionMode === 'register_only') setSavedMode('register_only');
  }, [status?.initialCollectionMode]);

  useEffect(() => {
    sessionStorage.removeItem(STORAGE_KEY);
  }, []);

  useEffect(() => {
    const pending = ['queued', 'submitting', 'submitted', 'running', 'verifying'].includes(status?.operation?.status)
      || status?.account?.onboardingStage === 'verifying';
    if (!registration?.id || !pending) return undefined;
    const timer = window.setInterval(() => { refreshStatus(registration.id); }, 4000);
    return () => window.clearInterval(timer);
  }, [registration?.id, status?.operation?.status, status?.account?.onboardingStage]);

  useEffect(() => {
    if (!stepped.current) {
      stepped.current = true;
      return undefined;
    }
    dialogRef.current?.querySelector('[data-stage-title]')?.focus();
    return undefined;
  }, [step, dialogRef]);

  async function guard(work) {
    if (savingRef.current) return null;
    savingRef.current = true;
    setSaving(true);
    setError('');
    try {
      return await work();
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }

  function reviewAccount(event) {
    event.preventDefault();
    if (platform === 'youtube') {
      setError('YouTube onboarding stays restricted until the operational compliance requirements are satisfied.');
      return;
    }
    if (!parsed || parsed.youtube) {
      setError(parsed?.youtube ? 'YouTube onboarding stays restricted.' : 'Enter an Instagram username or HTTPS profile URL.');
      return;
    }
    setError('');
    setStep(1);
  }

  async function submitRegistration() {
    if (!parsed || parsed.youtube) {
      setError('Enter an Instagram username or HTTPS profile URL.');
      return;
    }
    const response = await guard(() => registerUgcInfluencer({
      identity,
      displayName,
      notes,
      priority,
      tags: tags.split(',').map((tag) => tag.trim().toLowerCase()).filter(Boolean),
    }));
    if (!response) return;
    if (!response.success) {
      setRegistration(null);
      setError(response.status === 404
        ? 'Registration is prepared, but the running API has not loaded it. Nothing was verified or collected.'
        : (response.message || 'The influencer was not registered.'));
      return;
    }
    setRegistration(response.data.account);
    await refreshStatus(response.data.account.id);
    setStep(2);
  }

  async function requestVerification() {
    const response = await guard(async () => {
      const result = await requestUgcInfluencerVerification(registration.id);
      await refreshStatus(registration.id);
      return result;
    });
    if (response && !response.success) setError(response.message || 'Verification was not started.');
  }

  async function requestCollection() {
    if (admission && admission.eligible === false) {
      const when = admission.nextEligibleAt ? ` Next eligible time: ${whenStamp(admission.nextEligibleAt)}` : '';
      setError(`${admission.message || 'Initial collection is not eligible.'}${when}`);
      return;
    }
    const response = await guard(async () => {
      const result = await requestUgcInfluencerCollection(registration.id);
      await refreshStatus(registration.id);
      return result;
    });
    if (response && !response.success) setError(response.message || 'Initial collection was not started.');
  }

  async function saveSchedule(event) {
    event.preventDefault();
    const response = await guard(() => configureUgcInfluencerSchedule(registration.id, { cadence: autoSync ? 'twice_daily_ist' : 'manual_only', enabled: autoSync }));
    if (!response) return;
    await refreshStatus(registration.id);
    if (!response.success) {
      setError(response.message || 'The schedule was not saved.');
      return;
    }
    setError('');
    setStep(5);
  }

  const verified = Boolean(status?.identity?.verified);
  const collected = status?.account?.onboardingStage === 'active' && Boolean(status?.baselineAvailable);
  const registerOnlyDone = collectionMode === 'register_only' && savedMode === 'register_only';
  const historicalDone = collectionMode === 'historical' && (historicalState.authorized || Boolean(status?.historical?.authorization));
  const collectionDone = (collectionMode === 'latest_five' && collected) || registerOnlyDone || historicalDone;

  async function saveRegisterOnly() {
    const response = await guard(async () => {
      const result = await setUgcInfluencerCollectionMode(registration.id, 'register_only');
      await refreshStatus(registration.id);
      return result;
    });
    if (!response) return;
    if (!response.success) {
      setError(response.message || 'The choice was not saved.');
      return;
    }
    setSavedMode('register_only');
  }

  function chooseCollectionMode(mode) {
    setError('');
    setCollectionMode(mode);
    // The automatic sync preference is its own choice. The collection mode never changes it.
    if (mode !== 'register_only') setSavedMode(null);
  }

  function stepVisual(index) {
    if (platform === 'youtube' && index > 0 && step === 0) return 'blocked';
    if (index === step) return 'current';
    if (index > step) return 'upcoming';
    if (index === 2 && !verified) return 'pending';
    if (index === 3 && !collectionDone) return 'pending';
    return 'done';
  }
  const operation = status?.operation?.status || 'not_started';
  const running = ['submitting', 'submitted', 'running', 'verifying'].includes(operation);

  const dialog = (
    <div className="ugc-inf-modal" ref={dialogRef}>
      <button type="button" className="ugc-inf-backdrop" aria-label="Close onboarding" tabIndex={-1} onClick={requestClose} />
      <div
        className="ugc-inf-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="ugc-onboard-title"
        aria-describedby="ugc-onboard-note"
      >
        <header className="ugc-inf-dialog-head">
          <div>
            <p className="ugc-inf-kicker">Influencer onboarding</p>
            <h2 id="ugc-onboard-title">Add influencer<span className="ugc-inf-period" aria-hidden="true">.</span></h2>
          </div>
          <button type="button" className="ugc-inf-icon-btn" aria-label="Close" onClick={requestClose}>
            <LuX size={16} aria-hidden="true" />
          </button>
        </header>

        <div className="ugc-inf-dialog-body">
          <aside className="ugc-inf-stepper" aria-label="Onboarding progress">
            <p className="ugc-inf-kicker">Your progress</p>
            <ol className="ugc-inf-steps">
              {STEPS.map(([label, detail], index) => {
                const visual = stepVisual(index);
                return (
                  <li key={label} className={`ugc-inf-step is-${visual}`} aria-current={visual === 'current' ? 'step' : undefined}>
                    <span className="ugc-inf-rail">
                      <span className="ugc-inf-node" aria-hidden="true">
                        {visual === 'done' ? <LuCheck size={14} /> : index + 1}
                      </span>
                    </span>
                    <span className="ugc-inf-step-copy"><strong>{label}</strong></span>
                    <p>{detail}</p>
                  </li>
                );
              })}
            </ol>
            <p className="ugc-inf-step-foot" id="ugc-onboard-note">Registration, verification, collection and automatic collection are separate steps. Moving to the next stage does not complete a provider operation.</p>
          </aside>

          <div className="ugc-inf-stage">
            <div className="ugc-inf-stage-head">
              <p className="ugc-inf-kicker">Step {String(step + 1).padStart(2, '0')} / 06</p>
              <h3 tabIndex={-1} data-stage-title>{STAGE_TITLES[step]}</h3>
            </div>
            <div className="ugc-inf-stage-body" key={step}>
              {step === 0 ? (
                <form id="ugc-onboard-account" className="ugc-inf-form" onSubmit={reviewAccount}>
                  <label className="ugc-field-block"><span>Platform</span>
                    <select aria-label="Platform" value={platform} onChange={(event) => setPlatform(event.target.value)}>
                      <option value="instagram">Instagram</option>
                      <option value="youtube">YouTube — restricted</option>
                    </select>
                  </label>
                  {platform === 'youtube' ? <p className="ugc-inf-callout" role="status">YouTube onboarding stays restricted until the operational compliance requirements are satisfied.</p> : null}
                  <label className="ugc-field-block is-required"><span>Instagram username or profile URL</span>
                    <input data-autofocus value={identity} onChange={(event) => setIdentity(event.target.value)} placeholder="@username or https://www.instagram.com/username/" required={platform === 'instagram'} disabled={platform === 'youtube'} />
                  </label>
                  <div className="ugc-inf-split">
                    <label className="ugc-field-block"><span>Display name</span><input value={displayName} onChange={(event) => setDisplayName(event.target.value)} /></label>
                    <label className="ugc-field-block"><span>Priority</span>
                      <select aria-label="Priority" value={priority} onChange={(event) => setPriority(event.target.value)}>
                        <option value="low">Low</option>
                        <option value="normal">Normal</option>
                        <option value="high">High</option>
                      </select>
                    </label>
                  </div>
                  <label className="ugc-field-block"><span>Tags</span><input value={tags} onChange={(event) => setTags(event.target.value)} placeholder="launch, beauty" /></label>
                  <label className="ugc-hist-check">
                    <input type="checkbox" checked={autoSync} onChange={(event) => setAutoSync(event.target.checked)} aria-label="Automatically synchronize new posts" />
                    <span><strong>Automatically synchronize new posts</strong> once the account is verified.</span>
                  </label>
                  <p className="ugc-inf-hint" id="ugc-sync-schedule">Sync schedule: 6:00 AM IST and 4:00 PM IST, every day. This does not depend on historical collection.</p>
                  <details className="ugc-inf-notes">
                    <summary>Internal notes</summary>
                    <label className="ugc-field-block"><span>Internal notes</span><input value={notes} onChange={(event) => setNotes(event.target.value)} /></label>
                  </details>
                </form>
              ) : null}

              {step === 1 && parsed && !parsed.youtube ? (
                <div className="ugc-inf-review-list">
                  <section className="ugc-inf-review">
                    <h3>Account identity</h3>
                    <dl>
                      <div><dt>Platform</dt><dd>Instagram</dd></div>
                      <div><dt>Username</dt><dd>@{parsed.handle}</dd></div>
                      <div><dt>Profile</dt><dd>{parsed.url}</dd></div>
                    </dl>
                  </section>
                  <section className="ugc-inf-review">
                    <h3>Administrative information</h3>
                    <dl>
                      <div><dt>Display name</dt><dd>{displayName.trim() || 'Not provided'}</dd></div>
                      <div><dt>Internal notes</dt><dd>{notes.trim() || 'None'}</dd></div>
                    </dl>
                  </section>
                  <section className="ugc-inf-review">
                    <h3>Tags and priority</h3>
                    <dl>
                      <div><dt>Tags</dt><dd>{tags.trim() || 'None'}</dd></div>
                      <div><dt>Priority</dt><dd>{priority}</dd></div>
                    </dl>
                  </section>
                  <section className="ugc-inf-review">
                    <h3>Automatic collection</h3>
                    <dl>
                      <div><dt>Automatically synchronize new posts</dt><dd>{autoSync ? 'On. 6:00 AM IST and 4:00 PM IST, after verification.' : 'Off. You can turn it on later.'}</dd></div>
                    </dl>
                  </section>
                  <section className="ugc-inf-review">
                    <h3>What happens next</h3>
                    <dl>
                      <div><dt>Verification</dt><dd>Pending. A valid username is not a verified identity.</dd></div>
                      <div><dt>Collection scope</dt><dd>The five latest posts by default. Collecting all historical posts, or registering only, is chosen after verification.</dd></div>
                      <div><dt>Genre classification</dt><dd>New posts are classified automatically. Historical posts are classified only if you choose it.</dd></div>
                    </dl>
                  </section>
                  <p className="ugc-inf-hint">Reviewing these details does not register the account.</p>
                </div>
              ) : null}

              {step === 2 ? (
                <div className="ugc-inf-stage-stack">
                  <div className={`ugc-inf-statusblock${verified ? ' is-ok' : ' is-wait'}`}>
                    <strong>{verified ? 'Verification complete' : 'Verification pending'}</strong>
                    <p>Registration {registration ? 'was stored' : 'was not stored'}. {verified ? 'The platform identity is stored.' : 'Verification has not started.'}{running ? ' A provider operation is running.' : ''}</p>
                  </div>
                  <dl className="ugc-inf-facts">
                    <div><dt>Registration</dt><dd>{status?.account?.onboardingStage || 'pending verification'}</dd></div>
                    <div><dt>Permission</dt><dd>verify_accounts is required. The current grant is not changed here.</dd></div>
                    <div><dt>Operation</dt><dd>{operation}</dd></div>
                    <div><dt>Verified identity</dt><dd>{verified ? `@${status.identity.username} · ${status.identity.platformAccountId}` : 'Not verified.'}</dd></div>
                  </dl>
                  {(status?.blockers || []).map((reason) => <p key={reason} className="ugc-inf-hint">{reason}</p>)}
                </div>
              ) : null}

              {step === 3 ? (
                <div className="ugc-inf-stage-stack">
                  <div className={`ugc-inf-statusblock${collectionDone ? ' is-ok' : ' is-wait'}`}>
                    <strong>{collectionDone ? (collectionMode === 'latest_five' ? 'Collection completed' : 'Collection choice saved') : (admission?.eligible === false && collectionMode === 'latest_five' ? 'Collection queued' : 'Collection unavailable')}</strong>
                    <p>{collectionDone
                      ? (collectionMode === 'latest_five' ? 'The baseline observation is stored.' : (collectionMode === 'register_only' ? 'The account stays registered without collecting content.' : 'The historical collection is confirmed and runs in batches.'))
                      : 'Initial collection is not complete. Eligibility alone is not a stored baseline.'}</p>
                  </div>
                  <fieldset className="ugc-hist-options" disabled={saving || !verified}>
                    <legend>Initial content collection</legend>
                    {COLLECTION_OPTIONS.map(([value, label, detail]) => (
                      <label key={value} className={`ugc-hist-option${collectionMode === value ? ' is-selected' : ''}`}>
                        <input type="radio" name="ugc-initial-collection" value={value} checked={collectionMode === value} onChange={() => chooseCollectionMode(value)} />
                        <span><strong>{label}</strong><span>{detail}</span></span>
                      </label>
                    ))}
                  </fieldset>
                  {collectionMode === 'latest_five' ? (
                    <>
                      <dl className="ugc-inf-facts">
                        <div><dt>Operation</dt><dd>{operation}</dd></div>
                        <div><dt>Status</dt><dd>{collected ? 'Baseline stored' : 'Not collected.'}</dd></div>
                        <div><dt>Baseline</dt><dd>{collected ? 'Available' : 'No observation is shown as growth.'}</dd></div>
                      </dl>
                      {admission?.eligible === false ? (
                        <p className="ugc-inf-callout" role="status">
                          {admission.message}
                          {admission.nextEligibleAt ? ` Next eligible time: ${whenStamp(admission.nextEligibleAt)}` : ''}
                        </p>
                      ) : null}
                    </>
                  ) : null}
                  {collectionMode === 'register_only' ? (
                    <p className="ugc-inf-hint">No content is collected and no provider request is made. You can collect the latest posts or the full history later from the influencer page.</p>
                  ) : null}
                  {collectionMode === 'historical' && registration?.id && verified ? (
                    <HistoricalCollection accountId={registration.id} variant="wizard" onStateChange={setHistoricalState} />
                  ) : null}
                  {!verified ? <p className="ugc-inf-hint">Verification has to be stored before collection can be requested.</p> : null}
                </div>
              ) : null}

              {step === 4 ? (
                <form id="ugc-onboard-schedule" className="ugc-inf-form" onSubmit={saveSchedule}>
                  <label className="ugc-hist-check">
                    <input type="checkbox" checked={autoSync} onChange={(event) => setAutoSync(event.target.checked)} aria-label="Automatically synchronize new posts" />
                    <span><strong>Automatically synchronize new posts</strong> at 6:00 AM IST and 4:00 PM IST. New posts are retrieved and their metrics are updated.</span>
                  </label>
                  <dl className="ugc-inf-facts">
                    <div><dt>Schedule</dt><dd>{autoSync ? '6:00 AM IST and 4:00 PM IST, every day.' : 'Off. Collect manually from the influencer page.'}</dd></div>
                    <div><dt>Next collection</dt><dd>{autoSync ? (admission?.nextEligibleAt ? whenStamp(admission.nextEligibleAt) : 'The next 6:00 AM or 4:00 PM IST window.') : 'Not scheduled.'}</dd></div>
                    <div><dt>Genre classification</dt><dd>New posts are queued for classification automatically.</dd></div>
                  </dl>
                  <p className="ugc-inf-hint">Pause or stop all automation at any time from Automation settings.</p>
                </form>
              ) : null}

              {step === 5 ? (
                <div className="ugc-inf-stage-stack">
                  <p>{verified && collectionDone ? 'The influencer is verified and the collection choice is recorded.' : 'The influencer remains pending verification and collection.'}</p>
                  <ul className="ugc-inf-outcomes">
                    <li className={registration ? 'is-done' : 'is-pending'}>Account registration {registration ? 'completed' : 'was not stored'}.</li>
                    <li className={verified ? 'is-done' : 'is-pending'}>Identity verification {verified ? 'completed' : 'is pending'}.</li>
                    <li className={collectionDone ? 'is-done' : 'is-pending'}>{collectionMode === 'register_only'
                      ? `Account registered without collecting content${registerOnlyDone ? ', as chosen' : ''}.`
                      : (collectionMode === 'historical'
                        ? `Historical collection ${historicalDone ? 'is confirmed. Progress is shown on the influencer page.' : 'has not been confirmed'}.`
                        : `Initial collection ${collected ? 'completed' : 'is not stored'}.`)}</li>
                    <li className="is-done">Automatic synchronization was saved {autoSync ? 'on (6:00 AM IST and 4:00 PM IST)' : 'off'}.</li>
                  </ul>
                  {(status?.blockers || []).map((reason) => <p key={reason} className="ugc-inf-hint">{reason}</p>)}
                </div>
              ) : null}

              {error ? <p className="ugc-onboard-error" role="alert">{error}</p> : null}
            </div>
          </div>
        </div>

        <footer className="ugc-inf-foot">
          <p className="ugc-inf-progress">
            <span className="ugc-inf-meter" aria-hidden="true">
              {STEPS.map(([label], index) => <i key={label} className={index === step ? 'is-current' : index < step ? 'is-reached' : ''} />)}
            </span>
            <span>Step {step + 1} of 6</span>
          </p>
          <div className="ugc-inf-foot-actions">
            {step === 0 ? <button type="button" className="ugc-btn" onClick={requestClose}>Cancel</button> : null}
            {step === 0 ? <button type="submit" form="ugc-onboard-account" className="ugc-btn is-primary">Review account</button> : null}
            {step === 1 ? <button type="button" className="ugc-btn" onClick={() => { setError(''); setStep(0); }}>Back</button> : null}
            {step === 1 ? <button type="button" className="ugc-btn is-primary" onClick={submitRegistration} disabled={saving}>{saving ? 'Checking…' : 'Register influencer'}</button> : null}
            {step === 2 ? <button type="button" className="ugc-btn" onClick={requestVerification} disabled={saving || verified}>{saving ? 'Checking…' : 'Request verification'}</button> : null}
            {step === 2 ? <button type="button" className="ugc-btn is-primary" onClick={() => { setError(''); setStep(3); }} disabled={!verified}>Continue</button> : null}
            {step === 3 && collectionMode === 'latest_five' ? (
              <button type="button" className="ugc-btn" onClick={requestCollection} disabled={saving || !verified || collected}>
                {admission?.eligible === false ? 'Collection waiting' : (saving ? 'Checking…' : 'Request initial collection')}
              </button>
            ) : null}
            {step === 3 && collectionMode === 'register_only' ? (
              <button type="button" className="ugc-btn" onClick={saveRegisterOnly} disabled={saving || !verified || registerOnlyDone}>
                {saving ? 'Saving…' : (registerOnlyDone ? 'Register only saved' : 'Register account only')}
              </button>
            ) : null}
            {step === 3 ? <button type="button" className="ugc-btn is-primary" onClick={() => { setError(''); setStep(4); }} disabled={!collectionDone}>Continue</button> : null}
            {step === 4 ? <button type="submit" form="ugc-onboard-schedule" className="ugc-btn is-primary" disabled={saving || !verified || !collectionDone}>{saving ? 'Saving…' : 'Finish'}</button> : null}
            {step === 5 && registration?.creatorId ? <Link className="ugc-btn is-primary" to={`/ugc/admin/creators/${registration.creatorId}`}>Open influencer</Link> : null}
            {step === 5 ? <Link className="ugc-btn" to="/ugc/admin/sync">Collection history</Link> : null}
            {step === 5 ? <button type="button" className="ugc-btn" onClick={() => onClose(Boolean(registration))}>Return to directory</button> : null}
          </div>
        </footer>
      </div>
    </div>
  );

  return createPortal(dialog, document.body);
}
