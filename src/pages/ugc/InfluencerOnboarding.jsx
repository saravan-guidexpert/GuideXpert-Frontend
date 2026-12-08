import { discoveryStatus } from './historicalDiscovery';
import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { LuCheck, LuSparkles, LuX } from 'react-icons/lu';
import {
  createUgcCreator,
  createUgcCreatorAccount,
  finalizeUgcOnboarding,
  getUgcInfluencerStatus,
  listUgcCreators,
  registerUgcInfluencer,
  requestUgcInfluencerVerification,
  updateUgcCreator,
} from '../../utils/adminApi';

const STORAGE_KEY = 'ugc-onboarding-account';

const STEPS = [
  ['Account', 'Identity & sync preference'],
  ['Review', 'Confirm onboarding & scope'],
  ['Verification', 'Verify public identity'],
  ['Finish', 'Live onboarding status'],
];

const STAGE_TITLES = [
  'Account information',
  'Review registration',
  'Identity verification',
  'Registration finalized',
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

function normalizeYouTubeChannel(value) {
  const raw = String(value || '').trim();
  if (!raw || /[\s\\]/.test(raw) || raw.length > 500) return null;
  if (/^[a-z][a-z0-9+.-]*:/i.test(raw) && !/^https:\/\//i.test(raw)) return null;
  let candidate = /^UC[A-Za-z0-9_-]{22}$/.test(raw) ? `https://www.youtube.com/channel/${raw}` : raw;
  if (!/^https:\/\//i.test(candidate)) {
    const handle = raw.replace(/^@/, '');
    if (!/^[A-Za-z0-9._-]{3,30}$/.test(handle)) return null;
    candidate = `https://www.youtube.com/@${handle}`;
  }
  try {
    const url = new URL(candidate);
    const host = url.hostname.toLowerCase();
    if (url.username || url.password || url.protocol !== 'https:') return null;
    if (!['youtube.com', 'www.youtube.com', 'm.youtube.com'].includes(host)) return null;
    const parts = url.pathname.split('/').filter(Boolean);
    if (!parts.length) return null;
    const head = parts[0];
    const headKey = head.toLowerCase();
    if (['watch', 'shorts', 'short', 'live', 'embed', 'playlist', 'feed', 'results', 'clip', 'post', 'hashtag', 'premium'].includes(headKey)) {
      return null;
    }
    if (head.startsWith('@') && parts.length === 1 && /^[A-Za-z0-9._-]{3,30}$/.test(head.slice(1))) {
      return { url: `https://www.youtube.com/@${head.slice(1).toLowerCase()}`, handle: `@${head.slice(1).toLowerCase()}` };
    }
    if (headKey === 'channel' && parts.length === 2 && /^UC[A-Za-z0-9_-]{22}$/.test(parts[1])) {
      return { url: `https://www.youtube.com/channel/${parts[1]}`, handle: parts[1] };
    }
    if ((headKey === 'c' || headKey === 'user') && parts.length === 2 && /^[A-Za-z0-9._-]{1,80}$/.test(parts[1])) {
      return { url: `https://www.youtube.com/${headKey}/${parts[1].toLowerCase()}`, handle: parts[1].toLowerCase() };
    }
    return null;
  } catch {
    return null;
  }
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

function creatorOptionLabel(creator) {
  const org = creator.organizationName ? ` · ${creator.organizationName}` : '';
  const handles = (creator.accounts || [])
    .map((a) => `${a.platform === 'youtube' ? 'YT' : 'IG'} @${a.username || a.handle || 'account'}`)
    .slice(0, 3)
    .join(', ');
  return `${creator.displayName}${org}${handles ? ` (${handles})` : ''}`;
}

function deriveVerificationState({ verified, failed, operation, running, finalizing, platform, retryable, failure }) {
  const provider = platform === 'youtube' ? 'YouTube' : 'Instagram';
  if (verified && finalizing) {
    return { tone: 'wait', title: 'Finalizing registration', detail: 'Applying automatic historical collection, classification, and synchronization settings.' };
  }
  if (verified) {
    return { tone: 'ok', title: 'Verification successful', detail: `Public ${provider} identity verified and stored.` };
  }
  if (failure?.title) {
    const next = failure.nextRetryAt
      ? ` Next retry: ${new Date(failure.nextRetryAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })} IST.` : '';
    return { tone: failed ? 'bad' : 'wait', title: failure.title, detail: `${failure.message || ''}${next}` };
  }
  if (failed) {
    return { tone: 'bad', title: 'Verification failed', detail: retryable ? 'Public profile identity could not be confirmed. You can retry verification.' : 'Public profile identity could not be confirmed. Review the verification status.' };
  }
  if (operation === 'queued') {
    return { tone: 'wait', title: 'Verification queued', detail: 'A verification request is queued for background processing.' };
  }
  if (running) {
    return { tone: 'wait', title: 'Verifying account', detail: `Checking the public ${provider} profile with the provider.` };
  }
  return { tone: 'wait', title: 'Waiting for verification', detail: 'Registration was stored without contacting the provider yet. Start verification below.' };
}

function deriveHistoricalRow(status) {
  const hist = status?.historical || null;
  const auto = status?.autoOnboarding || null;

  if (hist) {
    const stored = Number(hist.progress?.stored ?? 0);
    const reported = hist.providerReportedPosts;
    const countCopy = Number.isInteger(reported) ? `${stored} of ${reported} stored` : `${stored} stored`;
    const discovery = discoveryStatus(hist);
    if (discovery) {
      const running = discovery === 'Discovering' || discovery === 'Collecting';
      return { tone: running ? 'running' : 'wait', label: discovery, detail: hist.coverage?.message, discovering: running };
    }
    if (hist.status === 'authorized') {
      return { tone: 'wait', label: 'Queued', detail: 'Historical collection is queued for background batch execution.' };
    }
    if (['queued', 'collecting', 'ingesting'].includes(hist.status)) {
      return { tone: 'running', label: 'Collecting', detail: `${countCopy}. Background batches are running.` };
    }
    if (hist.status === 'completed') {
      return { tone: 'ok', label: 'Completed', detail: `${stored} accessible public posts stored.` };
    }
    if (hist.status === 'partially_completed') {
      return { tone: 'wait', label: 'Partial', detail: hist.coverage?.message || `${countCopy}. Stopped early at provider or ceiling boundary.` };
    }
    if (hist.status === 'failed' || hist.status === 'cancelled') {
      return { tone: 'bad', label: hist.status === 'cancelled' ? 'Cancelled' : 'Failed', detail: hist.error?.message || hist.coverage?.message || 'Collection did not finish.' };
    }
    return { tone: 'wait', label: 'Queued', detail: 'Historical collection is prepared and waiting to advance.' };
  }

  if (auto?.finalizationStatus === 'failed') {
    return { tone: 'bad', label: 'Finalization failed', detail: auto.finalizationMessage || 'Historical collection could not be queued. Retry safely below.' };
  }
  if (auto?.finalizationStatus === 'blocked') {
    return { tone: 'wait', label: 'Blocked', detail: auto.finalizationMessage || 'Historical collection is blocked by profile eligibility.' };
  }
  if (auto?.finalizationCode === 'no_public_posts') {
    return { tone: 'muted', label: 'No public posts', detail: 'No public posts were reported on this profile.' };
  }
  if (auto?.finalizationStatus === 'completed') {
    return { tone: 'wait', label: 'Queued', detail: 'Historical collection is queued.' };
  }
  return { tone: 'wait', label: 'Pending finalization', detail: 'Waiting for backend historical collection preparation.' };
}

function deriveClassificationRow(status, historicalRow) {
  if (historicalRow.label === 'Finalization failed' || historicalRow.label === 'Blocked') {
    return { tone: 'muted', label: 'Waiting for collection', detail: 'Eligible posts will be queued once historical collection proceeds.' };
  }
  if (historicalRow.label === 'No public posts') {
    return { tone: 'muted', label: 'No posts to analyze', detail: 'Automatic genre classification remains enabled for future posts.' };
  }
  const summary = status?.classificationSummary || null;
  if (status?.historical && !Number.isInteger(status.historical.providerReportedPosts) && summary) {
    return {
      tone: summary.queued > 0 ? 'running' : 'wait',
      label: summary.queued > 0 ? 'Queued' : 'Enabled',
      detail: `${summary.queued} queued · ${summary.classified} classified · ${summary.failed} failed`,
    };
  }
  if (summary && summary.classified > 0 && summary.queued === 0) {
    return { tone: 'ok', label: 'Completed', detail: `${summary.classified} posts classified automatically.` };
  }
  if (summary && summary.queued > 0) {
    return { tone: 'running', label: 'Queued', detail: `${summary.queued} collected posts queued for AI genre classification.` };
  }
  return {
    tone: 'wait',
    label: 'Enabled',
    detail: 'Automatic classification enabled — waiting for collected posts.',
  };
}

function deriveSyncRow(status, fallbackAutoSync) {
  const mode = status?.account?.automaticSynchronization
    || (status?.policy ? (status.policy.paused ? 'paused' : (status.policy.enabled ? 'enabled' : 'disabled')) : null)
    || (fallbackAutoSync ? 'enabled' : 'disabled');
  if (mode === 'paused') {
    return { tone: 'wait', label: 'Paused', detail: 'Automatic synchronization is paused in settings.' };
  }
  if (mode === 'enabled') {
    return { tone: 'ok', label: 'Enabled', detail: 'Daily schedule: 6:00 AM IST & 4:00 PM IST (latest new posts).' };
  }
  return { tone: 'muted', label: 'Disabled', detail: 'Explicitly turned off at registration. Manual sync remains available.' };
}

export default function InfluencerOnboarding({ onClose, existingCreators = null, initialCreator = null }) {
  const [creatorMode, setCreatorMode] = useState(initialCreator ? 'existing' : 'new');
  const [selectedCreatorId, setSelectedCreatorId] = useState(initialCreator?.id || '');
  const [creatorSearch, setCreatorSearch] = useState('');
  const [fetchedCreators, setFetchedCreators] = useState(null);
  const [accountlessMode, setAccountlessMode] = useState(false);

  const [step, setStep] = useState(0);
  const [platform, setPlatform] = useState('instagram');
  const [identity, setIdentity] = useState('');
  const [youtubeUrl, setYoutubeUrl] = useState('');
  const [youtubeAutoSync, setYoutubeAutoSync] = useState(true);
  const [displayName, setDisplayName] = useState('');
  const [organizationName, setOrganizationName] = useState('');
  const [tags, setTags] = useState('');
  const [priority, setPriority] = useState('normal');
  const [notes, setNotes] = useState('');
  const [autoSync, setAutoSync] = useState(true);
  const [error, setError] = useState('');
  const [registration, setRegistration] = useState(null);
  const [simpleOutcome, setSimpleOutcome] = useState(null);
  const createdYouTubeCreator = useRef(null);
  const [status, setStatus] = useState(null);
  const [finalizing, setFinalizing] = useState(false);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const autoAdvancedRef = useRef(false);
  const parsed = normalizeIdentity(identity);
  const parsedYouTube = normalizeYouTubeChannel(youtubeUrl);

  const creatorOptions = existingCreators || fetchedCreators || [];
  const filteredCreatorOptions = creatorSearch.trim()
    ? creatorOptions.filter((c) => creatorOptionLabel(c).toLowerCase().includes(creatorSearch.trim().toLowerCase()))
    : creatorOptions;
  const selectedCreator = creatorOptions.find((c) => c.id === selectedCreatorId) || initialCreator || null;

  useEffect(() => {
    if (creatorMode !== 'existing' || existingCreators || fetchedCreators !== null) return undefined;
    let active = true;
    listUgcCreators({ status: 'active', page: '1', limit: '100' }).then((res) => {
      if (!active) return;
      setFetchedCreators(res?.success ? (res.data?.creators || []) : []);
    });
    return () => { active = false; };
  }, [creatorMode, existingCreators, fetchedCreators]);

  function requestClose() {
    const committed = Boolean(registration || simpleOutcome?.creatorId || createdYouTubeCreator.current);
    const dirty = !committed && Boolean(
      identity.trim()
      || youtubeUrl.trim()
      || displayName.trim()
      || organizationName.trim()
      || tags.trim()
      || notes.trim()
      || priority !== 'normal'
      || platform !== 'instagram'
      || autoSync !== true
      || step > 0,
    );
    if (dirty && !window.confirm('Close onboarding? Unsaved account details will be discarded.')) return;
    onClose(committed);
  }

  const dialogRef = useDialogKey(requestClose);
  const stepped = useRef(false);

  const refreshStatus = useCallback(async (accountId) => {
    const response = await getUgcInfluencerStatus(accountId);
    if (response?.success) setStatus(response.data);
    return response;
  }, []);

  useEffect(() => {
    sessionStorage.removeItem(STORAGE_KEY);
  }, []);

  const ensureFinalizedAndAdvance = useCallback(async (accountId, currentStatusData) => {
    if (autoAdvancedRef.current) return;
    const auto = currentStatusData?.autoOnboarding;
    if (auto?.enabled && auto.finalizationStatus === 'pending' && typeof finalizeUgcOnboarding === 'function') {
      setFinalizing(true);
      try {
        await finalizeUgcOnboarding(accountId);
        await refreshStatus(accountId);
      } finally {
        setFinalizing(false);
      }
    }
    autoAdvancedRef.current = true;
    setStep(3);
  }, [refreshStatus]);

  useEffect(() => {
    const op = status?.operation?.status;
    const stage = status?.account?.onboardingStage;
    const verifiedNow = Boolean(status?.identity?.verified);
    if (step === 2 && verifiedNow && !autoAdvancedRef.current && registration?.id) {
      queueMicrotask(() => {
        ensureFinalizedAndAdvance(registration.id, status);
      });
      return undefined;
    }
    const polling = registration?.id && (
      ['queued', 'submitting', 'submitted', 'running', 'verifying'].includes(op)
      || stage === 'verifying'
      || (step === 3 && platform === 'youtube')
      || (step === 3 && ['authorized', 'queued', 'collecting', 'ingesting'].includes(status?.historical?.status))
    );
    if (!polling) return undefined;
    const timer = window.setInterval(() => { refreshStatus(registration.id); }, 4000);
    return () => window.clearInterval(timer);
  }, [ensureFinalizedAndAdvance, refreshStatus, registration?.id, step, status, platform]);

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
    if (creatorMode === 'existing' && !selectedCreatorId) {
      setError('Select an existing creator before continuing.');
      return;
    }
    if (!parsed || parsed.youtube) {
      setError(parsed?.youtube ? 'Select YouTube as the platform above to link a YouTube channel.' : 'Enter an Instagram username or HTTPS profile URL.');
      return;
    }
    setError('');
    setStep(1);
  }

  async function submitAccountlessCreator(event) {
    event.preventDefault();
    const name = displayName.trim();
    if (!name) {
      setError('Display name is required.');
      return;
    }
    if (name.length > 120) {
      setError('Display name is too long.');
      return;
    }
    const response = await guard(() => createUgcCreator({
      displayName: name,
      organizationName: organizationName.trim(),
      notes: notes.trim(),
    }));
    if (!response) return;
    if (!response.success) {
      setError(response.message || 'The creator could not be saved.');
      return;
    }
    const creator = response.data.creator;
    setSimpleOutcome({
      kind: 'creator_only',
      creatorId: creator.id,
      displayName: creator.displayName,
      organizationName: creator.organizationName,
      message: 'Creator record saved without a linked social account. You can link Instagram or YouTube accounts anytime.',
    });
  }

  async function submitYouTube(event) {
    event?.preventDefault();
    if (creatorMode === 'existing' && !selectedCreatorId) {
      setError('Select an existing creator before linking this YouTube channel.');
      return;
    }
    if (creatorMode === 'new' && !displayName.trim()) {
      setError('Display name is required for a new creator.');
      return;
    }
    if (!parsedYouTube) {
      setError('Enter a valid YouTube channel URL (e.g. https://www.youtube.com/@channel) or @handle.');
      return;
    }
    if (step === 0) {
      setStep(1);
      return;
    }
    const result = await guard(async () => {
      let targetCreatorId = selectedCreatorId;
      let targetName = selectedCreator?.displayName || displayName.trim();
      if (creatorMode === 'new' && createdYouTubeCreator.current) {
        ({ id: targetCreatorId, displayName: targetName } = createdYouTubeCreator.current);
      } else if (creatorMode === 'new') {
        const created = await createUgcCreator({
          displayName: displayName.trim(),
          organizationName: organizationName.trim(),
          notes: notes.trim(),
        });
        if (!created?.success) {
          return { ok: false, message: created?.message || 'The creator could not be saved.' };
        }
        targetCreatorId = created.data.creator.id;
        targetName = created.data.creator.displayName;
        createdYouTubeCreator.current = created.data.creator;
      }
      const linked = await createUgcCreatorAccount(targetCreatorId, { profileUrl: parsedYouTube.url, deferYouTubeVerification: true, ...(!youtubeAutoSync ? { youtubeAutoSync: false } : {}) });
      if (!linked?.success) {
        return {
          ok: false,
          partialCreatorId: creatorMode === 'new' ? targetCreatorId : null,
          partialName: targetName,
          message: linked?.message || 'The YouTube channel could not be linked.',
        };
      }
      return {
        ok: true,
        creatorId: targetCreatorId,
        displayName: targetName,
        account: linked.data?.account,
      };
    });
    if (!result) return;
    if (!result.ok) {
      setError(result.partialCreatorId
        ? `Creator "${result.partialName}" was saved. ${result.message} You can retry linking the channel.`
        : result.message);
      return;
    }
    if (!result.account?.id) {
      setError('The linked channel could not be loaded.');
      return;
    }
    autoAdvancedRef.current = false;
    setRegistration(result.account);
    setStep(2);
    await refreshStatus(result.account.id);
  }

  async function submitRegistration() {
    if (!parsed || parsed.youtube) {
      setError('Enter an Instagram username or HTTPS profile URL.');
      return;
    }
    const payload = {
      identity,
      displayName: creatorMode === 'existing' ? (selectedCreator?.displayName || displayName) : displayName,
      notes,
      priority,
      tags: tags.split(',').map((tag) => tag.trim().toLowerCase()).filter(Boolean),
      autoOnboarding: true,
      automaticSynchronization: autoSync,
      classifyAfterCollection: true,
      initialCollectionMode: 'historical',
    };
    if (creatorMode === 'existing' && selectedCreatorId) {
      payload.creatorId = selectedCreatorId;
    }
    const response = await guard(() => registerUgcInfluencer(payload));
    if (!response) return;
    if (!response.success) {
      setRegistration(null);
      setError(response.status === 404
        ? 'Registration is prepared, but the running API has not loaded it. Nothing was verified or collected.'
        : (response.message || 'The influencer was not registered.'));
      return;
    }
    const account = response.data.account;
    if (creatorMode === 'new' && organizationName.trim() && account?.creatorId) {
      await updateUgcCreator(account.creatorId, { organizationName: organizationName.trim() });
    }
    autoAdvancedRef.current = false;
    setRegistration(account);
    await refreshStatus(account.id);
    setStep(2);
  }

  async function requestVerification() {
    if (!registration?.id) return;
    const response = await guard(async () => {
      const result = await requestUgcInfluencerVerification(registration.id);
      const refreshed = await refreshStatus(registration.id);
      return { result, refreshed };
    });
    if (!response) return;
    const { result, refreshed } = response;
    if (!result.success) {
      setError(result.message || 'Verification failed. Retry when ready.');
      return;
    }
    const statusData = refreshed?.success ? refreshed.data : null;
    if (platform === 'youtube' && !statusData && result.data?.stage === 'queued') {
      setStatus({ operation: { status: 'queued' } });
    }
    if (statusData?.identity?.verified || (platform !== 'youtube' && ['verified', 'initial_collection_pending'].includes(result.data?.stage))) {
      await ensureFinalizedAndAdvance(registration.id, statusData);
    }
  }

  async function retryFinalization() {
    if (!registration?.id || typeof finalizeUgcOnboarding !== 'function') return;
    const response = await guard(async () => {
      setFinalizing(true);
      try {
        const res = await finalizeUgcOnboarding(registration.id);
        await refreshStatus(registration.id);
        return res;
      } finally {
        setFinalizing(false);
      }
    });
    if (response && !response.success) {
      setError(response.message || 'Finalization retry failed.');
    }
  }

  const verified = Boolean(status?.identity?.verified);
  const operation = status?.operation?.status || 'not_started';
  const stage = status?.account?.onboardingStage || registration?.onboardingStage || 'pending_verification';
  const failedVerification = stage === 'verification_failed' || ['failed', 'ambiguous_submission', 'timed_out'].includes(operation);
  const running = !verified && (saving || ['submitting', 'submitted', 'running', 'verifying'].includes(operation) || stage === 'verifying');
  const youtube = platform === 'youtube';
  const retryable = !youtube || status?.operation?.retryable === true;
  const verificationView = deriveVerificationState({ verified, failed: failedVerification && !saving, operation, running, finalizing, platform, retryable, failure: youtube && !running ? status?.operation : null });
  const retryAvailable = retryable && (failedVerification || (youtube && operation === 'queued'));
  const waitingInQueue = youtube && operation === 'queued' && !retryable;
  const verifiedHandle = status?.identity?.username ? `@${status.identity.username.replace(/^@/, '')}` : null;
  const simpleFlow = accountlessMode;

  const youtubeCollection = status?.youtubeCollection;
  const youtubeHistorical = youtubeCollection?.status === 'completed'
    ? { tone: 'ok', label: 'Completed' }
    : youtubeCollection?.status === 'partial'
      ? { tone: 'wait', label: 'Partial', detail: `${youtubeCollection.unavailableVideos} unavailable videos reported.` }
      : youtubeCollection?.status === 'blocked'
        ? { tone: 'wait', label: 'Waiting to resume', detail: youtubeCollection.code?.replaceAll('_', ' ') }
        : youtubeCollection?.status === 'processing'
          ? { tone: 'running', label: 'Collecting', detail: `${youtubeCollection.pagesCollected} upload pages processed.` }
          : { tone: 'wait', label: 'Queued', detail: 'Public uploads are queued for background collection.' };
  const historicalRow = youtube ? youtubeHistorical : deriveHistoricalRow(status);
  const classificationRow = !youtube ? deriveClassificationRow(status, historicalRow)
    : status?.youtubeClassification === 'enabled' ? { tone: 'ok', label: 'Enabled', detail: 'Collected videos are queued for AI genre classification.' } : null;
  const syncRow = deriveSyncRow(status, youtube ? youtubeAutoSync : autoSync);
  const officialCount = youtubeCollection?.officialCategoriesCollected;
  const categoryLabel = officialCount > 0 ? `${officialCount} categorized`
    : ['Completed', 'Partial'].includes(historicalRow.label) ? (officialCount === 0 ? 'No labels returned' : 'Count unavailable') : 'Awaiting uploads';
  const canRetryFinalization = step === 3 && verified && ['failed', 'pending'].includes(status?.autoOnboarding?.finalizationStatus);

  function stepVisual(index) {
    if (index === step) return 'current';
    if (index > step) return 'upcoming';
    if (index === 2 && !verified) return 'pending';
    return 'done';
  }

  const portalTarget = (typeof document !== 'undefined' && document.querySelector('.ugc-shell')) || (typeof document !== 'undefined' ? document.body : null);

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
            <p className="ugc-inf-kicker">
              {initialCreator ? `Link account to ${initialCreator.displayName}` : 'Influencer onboarding'}
            </p>
            <h2 id="ugc-onboard-title">
              {initialCreator ? 'Link platform account' : 'Add influencer'}
              <span className="ugc-inf-period" aria-hidden="true">.</span>
            </h2>
          </div>
          <button type="button" className="ugc-inf-icon-btn" aria-label="Close" onClick={requestClose}>
            <LuX size={16} aria-hidden="true" />
          </button>
        </header>

        <div className="ugc-inf-dialog-body">
          <aside className="ugc-inf-stepper" aria-label="Onboarding progress">
            <p className="ugc-inf-kicker">{simpleFlow ? 'Registration flow' : 'Your progress'}</p>
            {simpleFlow ? (
              <div className="ugc-inf-simple-aside">
                <p>
                  {accountlessMode
                    ? 'Create a creator profile first without connecting a social account. You can link Instagram or YouTube accounts later.'
                    : 'YouTube uploads are collected after public channel verification when production collection is enabled.'}
                </p>
              </div>
            ) : (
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
            )}
            <p className="ugc-inf-step-foot" id="ugc-onboard-note">
              {platform === 'youtube' ? 'Public uploads and official YouTube categories are collected after verification.' : 'Historical archive collection and AI classification start automatically after verification succeeds.'}
            </p>
          </aside>

          <div className="ugc-inf-stage">
            <div className="ugc-inf-stage-head">
              <p className="ugc-inf-kicker">
                {simpleFlow ? 'Creator profile' : `Step ${String(step + 1).padStart(2, '0')} / 04`}
              </p>
              <h3 tabIndex={-1} data-stage-title>
                {simpleOutcome
                  ? 'Registration saved'
                  : (accountlessMode ? 'Create creator without social account' : (platform === 'youtube' && step === 0 ? 'YouTube channel registration' : STAGE_TITLES[step]))}
              </h3>
            </div>
            <div className="ugc-inf-stage-body" key={`${step}-${accountlessMode}-${platform}-${simpleOutcome ? 'done' : 'form'}`}>
              {simpleOutcome ? (
                <div className="ugc-inf-stage-stack">
                  <div className="ugc-inf-statusblock is-ok">
                    <strong>Record stored</strong>
                    <p>{simpleOutcome.message}</p>
                  </div>
                  <dl className="ugc-inf-facts">
                    <div><dt>Creator</dt><dd>{simpleOutcome.displayName}</dd></div>
                    {simpleOutcome.organizationName ? <div><dt>Organization</dt><dd>{simpleOutcome.organizationName}</dd></div> : null}
                  </dl>
                </div>
              ) : null}

              {!simpleOutcome && step === 0 ? (
                <>
                  {!initialCreator && !accountlessMode ? (
                    <div className="ugc-onboard-mode" role="group" aria-label="Creator selection mode">
                      <button
                        type="button"
                        className={`ugc-view-tab${creatorMode === 'new' ? ' is-active' : ''}`}
                        aria-pressed={creatorMode === 'new'}
                        onClick={() => { setCreatorMode('new'); setError(''); }}
                      >
                        New creator
                      </button>
                      <button
                        type="button"
                        className={`ugc-view-tab${creatorMode === 'existing' ? ' is-active' : ''}`}
                        aria-pressed={creatorMode === 'existing'}
                        onClick={() => { setCreatorMode('existing'); setError(''); }}
                      >
                        Existing creator
                      </button>
                    </div>
                  ) : null}

                  {accountlessMode ? (
                    <form id="ugc-onboard-creator-only" className="ugc-inf-form" onSubmit={submitAccountlessCreator}>
                      <label className="ugc-field-block is-required"><span>Display name</span>
                        <input data-autofocus required value={displayName} onChange={(event) => setDisplayName(event.target.value)} placeholder="Creator or brand name" />
                      </label>
                      <label className="ugc-field-block"><span>Organization or brand</span>
                        <input value={organizationName} onChange={(event) => setOrganizationName(event.target.value)} placeholder="Optional organization" />
                      </label>
                      <label className="ugc-field-block"><span>Internal notes</span>
                        <input value={notes} onChange={(event) => setNotes(event.target.value)} />
                      </label>
                    </form>
                  ) : (
                    <form
                      id={platform === 'youtube' ? 'ugc-onboard-youtube' : 'ugc-onboard-account'}
                      className="ugc-inf-form"
                      onSubmit={platform === 'youtube' ? submitYouTube : reviewAccount}
                    >
                      {creatorMode === 'existing' ? (
                        <div className="ugc-inf-existing-box">
                          {initialCreator ? (
                            <p className="ugc-inf-callout">
                              Linking to existing creator: <strong>{initialCreator.displayName}</strong>
                              {initialCreator.organizationName ? ` (${initialCreator.organizationName})` : ''}
                            </p>
                          ) : (
                            <>
                              <label className="ugc-field-block"><span>Filter creators</span>
                                <input value={creatorSearch} onChange={(event) => setCreatorSearch(event.target.value)} placeholder="Search existing creator by name or handle" />
                              </label>
                              <label className="ugc-field-block is-required"><span>Select existing creator</span>
                                <select
                                  aria-label="Existing creator"
                                  value={selectedCreatorId}
                                  onChange={(event) => setSelectedCreatorId(event.target.value)}
                                  required
                                >
                                  <option value="">Choose a creator…</option>
                                  {filteredCreatorOptions.map((c) => (
                                    <option key={c.id} value={c.id}>{creatorOptionLabel(c)}</option>
                                  ))}
                                </select>
                              </label>
                            </>
                          )}
                        </div>
                      ) : (
                        <div className="ugc-inf-split">
                          <label className={`ugc-field-block${platform === 'youtube' ? ' is-required' : ''}`}><span>Display name</span>
                            <input
                              value={displayName}
                              onChange={(event) => setDisplayName(event.target.value)}
                              required={platform === 'youtube'}
                              placeholder="Creator or influencer name"
                            />
                          </label>
                          <label className="ugc-field-block"><span>Organization or brand</span>
                            <input value={organizationName} onChange={(event) => setOrganizationName(event.target.value)} placeholder="Optional organization" />
                          </label>
                        </div>
                      )}

                      <label className="ugc-field-block"><span>Platform</span>
                        <select aria-label="Platform" value={platform} onChange={(event) => { setPlatform(event.target.value); setError(''); }}>
                          <option value="instagram">Instagram</option>
                          <option value="youtube">YouTube</option>
                        </select>
                      </label>

                      {platform === 'youtube' ? (
                        <>
                          <p className="ugc-inf-callout" role="status">
                            The background worker verifies the public channel and collects uploads when YouTube collection is active.
                          </p>
                          <label className="ugc-field-block is-required"><span>YouTube channel URL</span>
                            <input
                              data-autofocus
                              value={youtubeUrl}
                              onChange={(event) => setYoutubeUrl(event.target.value)}
                              placeholder="https://www.youtube.com/@channel"
                              required
                            />
                          </label>
                        <label className="ugc-field-block"><span>Automatic synchronization</span>
                          <select value={youtubeAutoSync ? 'on' : 'off'} onChange={(event) => setYoutubeAutoSync(event.target.value === 'on')}>
                            <option value="on">On</option><option value="off">Off after initial collection</option>
                          </select>
                        </label>
                          {creatorMode === 'new' ? (
                            <details className="ugc-inf-notes">
                              <summary>Internal notes</summary>
                              <label className="ugc-field-block"><span>Internal notes</span><input value={notes} onChange={(event) => setNotes(event.target.value)} /></label>
                            </details>
                          ) : null}
                        </>
                      ) : (
                        <>
                          <label className="ugc-field-block is-required"><span>Instagram username or profile URL</span>
                            <input data-autofocus value={identity} onChange={(event) => setIdentity(event.target.value)} placeholder="@username or https://www.instagram.com/username/" required />
                          </label>
                          <div className="ugc-inf-split">
                            <label className="ugc-field-block"><span>Priority</span>
                              <select aria-label="Priority" value={priority} onChange={(event) => setPriority(event.target.value)}>
                                <option value="low">Low</option>
                                <option value="normal">Normal</option>
                                <option value="high">High</option>
                              </select>
                            </label>
                            <label className="ugc-field-block"><span>Tags</span>
                              <input value={tags} onChange={(event) => setTags(event.target.value)} placeholder="launch, beauty" />
                            </label>
                          </div>
                          <div className="ugc-onboard-info-panel" role="note">
                            <LuSparkles size={15} aria-hidden="true" />
                            <p>After successful verification, all accessible historical posts will be collected automatically and eligible content will be analyzed using AI.</p>
                          </div>
                          <label className="ugc-hist-check">
                            <input type="checkbox" checked={autoSync} onChange={(event) => setAutoSync(event.target.checked)} aria-label="Automatically synchronize new posts" />
                            <span><strong>Automatically synchronize new posts</strong> once verified (6:00 AM IST and 4:00 PM IST daily).</span>
                          </label>
                          <details className="ugc-inf-notes">
                            <summary>Internal notes</summary>
                            <label className="ugc-field-block"><span>Internal notes</span><input value={notes} onChange={(event) => setNotes(event.target.value)} /></label>
                          </details>
                        </>
                      )}
                    </form>
                  )}

                  {!initialCreator && creatorMode === 'new' ? (
                    <div className="ugc-onboard-secondary">
                      <button
                        type="button"
                        className="ugc-ci-link"
                        onClick={() => { setAccountlessMode((v) => !v); setError(''); }}
                      >
                        {accountlessMode ? 'Back to social account onboarding' : 'Create creator without social account'}
                      </button>
                    </div>
                  ) : null}
                </>
              ) : null}

              {!simpleOutcome && step === 1 && platform === 'youtube' ? (
                <dl className="ugc-inf-facts">
                  <div><dt>YouTube channel</dt><dd>{parsedYouTube?.url}</dd></div>
                  <div><dt>Initial collection</dt><dd>Accessible public uploads and official video categories</dd></div>
                  <div><dt>Synchronization</dt><dd>{youtubeAutoSync ? '6:00 AM and 4:00 PM IST' : 'Off after initial collection'}</dd></div>
                  <div><dt>Provider quota</dt><dd>Each profile and uploads page uses YouTube Data API quota.</dd></div>
                </dl>
              ) : null}
              {!simpleOutcome && step === 1 && platform !== 'youtube' && parsed && !parsed.youtube ? (
                <div className="ugc-inf-review-list">
                  <section className="ugc-inf-review">
                    <h3>Creator identity</h3>
                    <dl>
                      <div><dt>Target</dt><dd>{creatorMode === 'existing' ? `Existing creator: ${selectedCreator?.displayName || selectedCreatorId}` : 'New creator'}</dd></div>
                      <div><dt>Display name</dt><dd>{creatorMode === 'existing' ? (selectedCreator?.displayName || 'Existing creator') : (displayName.trim() || 'Defaults to username')}</dd></div>
                      {creatorMode === 'new' && organizationName.trim() ? <div><dt>Organization</dt><dd>{organizationName.trim()}</dd></div> : null}
                    </dl>
                  </section>
                  <section className="ugc-inf-review">
                    <h3>Platform account</h3>
                    <dl>
                      <div><dt>Platform</dt><dd>Instagram</dd></div>
                      <div><dt>Username</dt><dd>@{parsed.handle}</dd></div>
                      <div><dt>Profile URL</dt><dd>{parsed.url}</dd></div>
                    </dl>
                  </section>
                  <section className="ugc-inf-review">
                    <h3>Tags, priority &amp; notes</h3>
                    <dl>
                      <div><dt>Tags</dt><dd>{tags.trim() || 'None'}</dd></div>
                      <div><dt>Priority</dt><dd>{priority}</dd></div>
                      <div><dt>Internal notes</dt><dd>{notes.trim() || 'None'}</dd></div>
                    </dl>
                  </section>
                  <section className="ugc-inf-review">
                    <h3>Automation &amp; collection scope</h3>
                    <dl>
                      <div><dt>Historical collection</dt><dd>All accessible public posts</dd></div>
                      <div><dt>AI genre classification</dt><dd>Automatically enabled</dd></div>
                      <div><dt>Automatic synchronization</dt><dd>{autoSync ? 'Enabled' : 'Disabled'}</dd></div>
                      <div><dt>Synchronization schedule</dt><dd>{autoSync ? '6:00 AM IST and 4:00 PM IST, daily' : 'Manual only'}</dd></div>
                    </dl>
                  </section>
                  <p className="ugc-inf-callout" role="note">
                    Confirming registration authorizes automatic historical collection and AI genre classification for accessible public posts once identity verification succeeds. Provider &amp; AI model usage charges apply where applicable, and collection completeness depends on public accessibility and provider limits.
                  </p>
                  <p className="ugc-inf-hint">Reviewing these details does not register the account. A username is not a verified identity.</p>
                </div>
              ) : null}

              {step === 2 ? (
                <div className="ugc-inf-stage-stack">
                  <div className={`ugc-inf-statusblock is-${verificationView.tone}`} role="status" aria-live="polite">
                    <strong>{verificationView.title}</strong>
                    <p>{verificationView.detail}</p>
                    {(running || operation === 'queued') && <progress aria-label="Identity verification progress" />}
                  </div>
                  <dl className="ugc-inf-facts">
                    <div><dt>Onboarding stage</dt><dd>{status?.account?.onboardingStage || 'pending verification'}</dd></div>
                    <div><dt>Permission</dt><dd>verify_accounts grant required</dd></div>
                    <div><dt>Operation</dt><dd>{operation}</dd></div>
                    <div><dt>Verified identity</dt><dd>{verified ? [verifiedHandle, status.identity.platformAccountId].filter(Boolean).join(' · ') : 'Not verified yet'}</dd></div>
                  </dl>
                  {(status?.blockers || []).map((reason) => <p key={reason} className="ugc-inf-hint">{reason}</p>)}
                </div>
              ) : null}

              {step === 3 ? (
                <div className="ugc-inf-stage-stack">
                  <div className={`ugc-inf-statusblock is-${historicalRow.tone === 'bad' ? 'wait' : 'ok'}`}>
                    <strong>Successfully registered and verified</strong>
                    <p>
                      {verifiedHandle || status?.identity?.displayName || `@${parsed?.handle || 'influencer'}`} is verified. Processing continues automatically in the background after you close this modal.
                    </p>
                  </div>
                  <div className="ugc-onboard-finish-rows" aria-label="Onboarding finalization status">
                    <div className="ugc-onboard-finish-row">
                      <div>
                        <strong>Identity verification</strong>
                        {youtube && status?.identity?.displayName ? <p>{status.identity.displayName}</p> : null}
                        <p>{verified ? ['Verified', verifiedHandle, status.identity.platformAccountId].filter(Boolean).join(' · ') : 'Pending verification'}</p>
                        {youtube && status?.identity?.canonicalProfileUrl ? (
                          <p><a href={status.identity.canonicalProfileUrl} target="_blank" rel="noreferrer">View verified YouTube channel</a></p>
                        ) : null}
                        {youtube && status?.identity?.biography ? <p>{status.identity.biography}</p> : null}
                      </div>
                      <span className={`ugc-onboard-pill is-${verified ? 'ok' : 'wait'}`}>{verified ? 'Verified' : 'Pending'}</span>
                    </div>
                    <div className="ugc-onboard-finish-row">
                      <div>
                        <strong>{youtube ? 'Historical video collection' : 'Historical content collection'}</strong>
                        {youtube && historicalRow.tone === 'running' ? <progress aria-label="Historical video collection progress" /> : null}
                        {status?.historical && !Number.isInteger(status.historical.providerReportedPosts) ? (
                          <>
                            <p>Collected posts: {status.historical.progress?.stored ?? 0} · Total available posts: Unknown</p>
                            {historicalRow.discovering ? <progress aria-label="Historical collection progress" /> : null}
                          </>
                        ) : null}
                        {historicalRow.detail ? <p>{historicalRow.detail}</p> : null}
                      </div>
                      <span className={`ugc-onboard-pill is-${historicalRow.tone}`}>{historicalRow.label}</span>
                    </div>
                    {youtube ? (
                      <div className="ugc-onboard-finish-row">
                        <div>
                          <strong>Official YouTube categories</strong>
                          <p>Genre source: YouTube. Videos without an official category show as Category unavailable.</p>
                        </div>
                        <span className={`ugc-onboard-pill is-${officialCount > 0 ? 'ok' : 'wait'}`}>{categoryLabel}</span>
                      </div>
                    ) : null}
                    {classificationRow ? (
                      <div className="ugc-onboard-finish-row">
                        <div>
                          <strong>AI genre classification</strong>
                          <p>{classificationRow.detail}</p>
                        </div>
                        <span className={`ugc-onboard-pill is-${classificationRow.tone}`}>{classificationRow.label}</span>
                      </div>
                    ) : null}
                    <div className="ugc-onboard-finish-row">
                      <div>
                        <strong>Automatic synchronization</strong>
                        <p>{youtube && syncRow.label === 'Disabled' ? 'Automatic synchronization is off. Initial collection runs after verification.' : syncRow.detail}</p>
                      </div>
                      <span className={`ugc-onboard-pill is-${syncRow.tone}`}>{syncRow.label}</span>
                    </div>
                  </div>
                </div>
              ) : null}

              {error ? <p className="ugc-onboard-error" role="alert">{error}</p> : null}
            </div>
          </div>
        </div>

        <footer className="ugc-inf-foot">
          <p className="ugc-inf-progress">
            {simpleFlow || simpleOutcome ? (
              <span>{simpleOutcome ? 'Complete' : (accountlessMode ? 'Creator only' : 'YouTube channel')}</span>
            ) : (
              <>
                <span className="ugc-inf-meter" aria-hidden="true">
                  {STEPS.map(([label], index) => <i key={label} className={index === step ? 'is-current' : index < step ? 'is-reached' : ''} />)}
                </span>
                <span>Step {step + 1} of 4</span>
              </>
            )}
          </p>
          <div className="ugc-inf-foot-actions">
            {simpleOutcome ? (
              <>
                {simpleOutcome.creatorId ? <Link className="ugc-btn is-primary" to={`/ugc/admin/creators/${simpleOutcome.creatorId}`}>Open influencer</Link> : null}
                <button type="button" className="ugc-btn" onClick={() => onClose(true)}>Return to directory</button>
              </>
            ) : null}
            {!simpleOutcome && step === 0 ? <button type="button" className="ugc-btn" onClick={requestClose}>Cancel</button> : null}
            {!simpleOutcome && step === 0 && accountlessMode ? (
              <button type="submit" form="ugc-onboard-creator-only" className="ugc-btn is-primary" disabled={saving}>{saving ? 'Saving…' : 'Create creator'}</button>
            ) : null}
            {!simpleOutcome && step === 0 && !accountlessMode && platform === 'youtube' ? (
              <button type="submit" form="ugc-onboard-youtube" className="ugc-btn is-primary" disabled={saving}>{saving ? 'Saving…' : 'Review YouTube channel'}</button>
            ) : null}
            {!simpleOutcome && step === 0 && !accountlessMode && platform === 'instagram' ? (
              <button type="submit" form="ugc-onboard-account" className="ugc-btn is-primary">Review account</button>
            ) : null}
            {step === 1 ? <button type="button" className="ugc-btn" onClick={() => { setError(''); setStep(0); }}>Back</button> : null}
            {step === 1 ? <button type="button" className="ugc-btn is-primary" onClick={platform === 'youtube' ? submitYouTube : submitRegistration} disabled={saving}>{saving ? 'Registering…' : (platform === 'youtube' ? 'Register YouTube channel' : 'Register influencer')}</button> : null}
            {step === 2 ? (
              <button type="button" className="ugc-btn is-primary" onClick={requestVerification} disabled={saving || finalizing || verified || (youtube && (running || waitingInQueue || (failedVerification && !retryable)))}>
                {saving ? 'Verifying…' : (finalizing ? 'Finalizing…' : (waitingInQueue ? 'Verification queued' : (youtube && running ? 'Verifying…' : (retryAvailable ? 'Retry verification' : 'Request verification'))))}
              </button>
            ) : null}
            {step === 3 && canRetryFinalization ? (
              <button type="button" className="ugc-btn" onClick={retryFinalization} disabled={saving || finalizing}>
                {finalizing ? 'Retrying…' : 'Retry finalization'}
              </button>
            ) : null}
            {step === 3 && registration?.creatorId ? (
              <Link className="ugc-btn" to={`/ugc/admin/creators/${registration.creatorId}?section=collection`}>View collection progress</Link>
            ) : null}
            {step === 3 ? (
              <button type="button" className="ugc-btn is-primary" onClick={() => onClose(Boolean(registration))}>Done</button>
            ) : null}
          </div>
        </footer>
      </div>
    </div>
  );

  return portalTarget ? createPortal(dialog, portalTarget) : dialog;
}
