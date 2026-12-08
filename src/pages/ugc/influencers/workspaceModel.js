import { FALLBACK_GENRES, genreName } from '../analytics/genre/constants';

const PRIORITY_RANK = { high: 0, normal: 1, low: 2 };
const GENRE_TAXONOMY = FALLBACK_GENRES.map(([id, name]) => ({ id, name }));

export function metricNumber(metric) {
  if (!metric || (metric.availability !== 'present' && metric.availability !== 'zero')) return null;
  return typeof metric.value === 'number' && Number.isFinite(metric.value) ? metric.value : null;
}

export function metricString(metric) {
  if (!metric || metric.availability !== 'present' || typeof metric.value !== 'string') return '';
  return metric.value.trim();
}

export function percent(part, whole) {
  if (!Number.isFinite(part) || !Number.isFinite(whole) || whole <= 0) return null;
  return Math.max(0, Math.min(100, Math.round((part / whole) * 100)));
}

export function avatarHue(seed) {
  let hash = 0;
  for (const char of String(seed || 'x')) hash = (hash * 31 + char.charCodeAt(0)) % 360;
  return hash;
}

export function initials(name) {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return 'I';
  return `${parts[0][0] || ''}${parts[1]?.[0] || ''}`.toUpperCase();
}

function latestIso(values) {
  const valid = (values || [])
    .filter(Boolean)
    .map((value) => ({ raw: value, ts: new Date(value).getTime() }))
    .filter((item) => Number.isFinite(item.ts));
  if (!valid.length) return null;
  valid.sort((a, b) => b.ts - a.ts);
  return valid[0].raw;
}

function earliestIso(values) {
  const valid = (values || [])
    .filter(Boolean)
    .map((value) => ({ raw: value, ts: new Date(value).getTime() }))
    .filter((item) => Number.isFinite(item.ts));
  if (!valid.length) return null;
  valid.sort((a, b) => a.ts - b.ts);
  return valid[0].raw;
}

function normalizeVerification(accounts) {
  if (!accounts.length) return { label: 'No accounts', tone: 'muted', state: 'none' };
  const verified = accounts.filter((a) => a.identityStatus === 'verified').length;
  const pending = accounts.filter((a) => a.identityStatus === 'pending_verification').length;
  const failed = accounts.filter((a) => a.identityStatus === 'verification_failed' || a.onboardingStage === 'verification_failed').length;
  if (verified === accounts.length) return { label: 'Verified', tone: 'verified', state: 'verified' };
  if (pending === accounts.length) return { label: 'Pending verification', tone: 'pending', state: 'pending_verification' };
  if (failed === accounts.length) return { label: 'Verification failed', tone: 'failed', state: 'failed' };
  const parts = [];
  if (verified) parts.push(`${verified} verified`);
  if (pending) parts.push(`${pending} pending`);
  if (failed) parts.push(`${failed} failed`);
  return {
    label: parts.join(' · ') || 'Review accounts',
    tone: verified > 0 ? 'pending' : 'other',
    state: verified > 0 ? 'partial' : (failed > 0 ? 'failed' : 'pending_verification'),
  };
}

function resolveAccountRow(account, creator, maps) {
  const id = account.id || account._id || account.accountId;
  const inf = maps.infByAccount.get(id) || null;
  const ana = maps.anaByAccount.get(id) || null;
  const ops = maps.opsByAccount.get(id) || null;
  const auto = maps.autoByAccount.get(id) || null;
  const history = maps.historyByAccount.get(id) || [];
  const platform = account.platform || inf?.platform || ana?.platform || ops?.platform || 'instagram';
  const isYouTube = platform === 'youtube';

  const handle = inf?.username
    || metricString(ana?.handle)
    || account.handle
    || ops?.handle
    || '';

  const followers = !isYouTube
    ? (inf?.followersAvailable && Number.isFinite(inf.followers)
      ? inf.followers
      : (metricNumber(ana?.followers) ?? (Number.isFinite(ops?.followers) ? ops.followers : null)))
    : null;

  const subscribers = isYouTube
    ? (metricNumber(ana?.subscribers) ?? (Number.isFinite(ops?.subscribers) ? ops.subscribers : null))
    : null;

  const providerReportedPosts = inf?.providerReportedPostsAvailable && Number.isFinite(inf.providerReportedPosts)
    ? inf.providerReportedPosts
    : (metricNumber(ana?.providerReportedContentCount) ?? (Number.isFinite(ops?.providerReportedContentCount) ? ops.providerReportedContentCount : null));

  const collectedContent = Number.isInteger(inf?.collectedContent)
    ? inf.collectedContent
    : (typeof ana?.collected === 'number' ? ana.collected : (typeof ops?.collectedCount === 'number' ? ops.collectedCount : null));

  const identityStatus = inf?.identityStatus || account.identityStatus || ops?.identityStatus || 'pending_verification';
  const status = account.status || inf?.status || ops?.accountStatus || 'active';

  const automaticSynchronization = inf?.automaticSynchronization
    || (auto?.automaticSync?.paused ? 'paused' : (auto?.automaticSync?.enabled ? 'enabled' : null))
    || account.automaticSynchronization
    || ops?.schedule?.automatic
    || 'disabled';

  const lastSuccessfulSynchronization = latestIso([
    inf?.lastSuccessfulSynchronization,
    account.youtubeCollection?.completedAt,
    auto?.automaticSync?.lastSucceededAt,
    ops?.schedule?.lastSucceededAt,
    ops?.synchronization?.status === 'completed' ? ops.synchronization.completedAt : null,
    account.lastSyncedAt,
  ]);

  const nextEligibleSynchronization = isYouTube
    ? (account.youtubeCollection?.nextAt || null)
    : (inf?.nextEligibleSynchronization
      || auto?.automaticSync?.nextEligibleAt
      || ops?.schedule?.nextEligibleAt
      || null);

  const latestCollectionStatus = status === 'archived' ? 'archived'
    : (inf?.latestCollectionStatus || (account.youtubeCollection?.status === 'processing'
      ? 'collecting' : account.youtubeCollection?.status)
      || (identityStatus !== 'verified' ? 'awaiting_verification'
        : (collectedContent > 0 ? 'completed' : (ops?.state === 'collecting' ? 'collecting' : 'not_started'))));

  const latestAttempt = history[0] || ops?.synchronization || null;
  const consecutiveFailures = Number.isFinite(auto?.automaticSync?.consecutiveFailures)
    ? auto.automaticSync.consecutiveFailures
    : (latestAttempt?.status === 'failed' ? 1 : 0);

  return {
    id,
    creatorId: creator.id,
    creatorName: creator.displayName,
    organizationName: creator.organizationName || '',
    creatorStatus: creator.status,
    platform,
    username: handle,
    displayName: inf?.displayName || metricString(ana?.displayName) || creator.displayName || handle,
    canonicalProfileUrl: account.canonicalProfileUrl || inf?.canonicalProfileUrl || ana?.profileUrl || '',
    platformAccountId: account.platformAccountId || inf?.platformAccountId || null,
    identityStatus,
    onboardingStage: inf?.onboardingStage || account.onboardingStage || null,
    status,
    syncStatus: account.syncStatus || null,
    priority: inf?.priority || account.priority || 'normal',
    tags: inf?.tags || account.tags || [],
    managementNotes: inf?.managementNotes || account.managementNotes || '',
    profileImageRef: inf?.profileImageRef || '',
    followers,
    followersAvailable: followers != null,
    subscribers,
    subscribersAvailable: subscribers != null,
    providerReportedPosts,
    providerReportedPostsAvailable: providerReportedPosts != null,
    collectedContent,
    latestCollectionStatus,
    historicalCollection: inf?.historicalCollection || null,
    automaticSynchronization,
    cadence: inf?.cadence || (automaticSynchronization === 'enabled' ? 'twice_daily_ist' : null),
    lastSuccessfulSynchronization,
    nextEligibleSynchronization,
    lastObservedAt: ana?.lastObservedAt || ops?.latestObservedAt || null,
    averageEngagement: ana?.averageEngagement || null,
    schedule: ops?.schedule || null,
    synchronization: ops?.synchronization || null,
    latestAttempt,
    consecutiveFailures,
    pauseReason: auto?.automaticSync?.pauseReason || null,
    blockers: ops?.blockers || [],
    actions: ops?.actions || null,
    updatedAt: account.updatedAt || creator.updatedAt || null,
  };
}

function genreLookup(genreData) {
  const map = new Map();
  const list = genreData?.influencers || [];
  for (const row of list) {
    const id = row.creatorId || row.id;
    if (!id) continue;
    const rawGenre = row.dominantGenre || row.primaryGenre || row.genre || null;
    if (!rawGenre || rawGenre === 'unclassified') continue;
    const label = row.dominantGenreName || genreName(GENRE_TAXONOMY, rawGenre) || rawGenre;
    map.set(id, { id: rawGenre, label });
  }
  return map;
}

export function buildUnifiedCreators({
  creators = [],
  creatorListAvailable = false,
  influencers = [],
  analyticsCreators = [],
  operationsAccounts = [],
  automationAccounts = [],
  history = [],
  genreData = null,
} = {}) {
  const deleted = new Set([
    ...influencers, ...operationsAccounts, ...automationAccounts,
    ...creators.flatMap((row) => row.accounts || []),
    ...analyticsCreators.flatMap((row) => row.accounts || []),
  ].filter((row) => row.deletionStatus != null).map((row) => String(row.accountId || row.id)));
  const visible = (row) => !deleted.has(String(row.accountId || row.id));
  const infByAccount = new Map((influencers || []).map((row) => [row.id, row]));
  const anaByCreator = new Map((analyticsCreators || []).map((row) => [row.creatorId, row]));
  const anaByAccount = new Map();
  for (const row of analyticsCreators || []) {
    for (const acc of row.accounts || []) {
      anaByAccount.set(acc.accountId, acc);
    }
  }
  const opsByAccount = new Map((operationsAccounts || []).map((row) => [row.accountId, row]));
  const autoByAccount = new Map((automationAccounts || []).map((row) => [row.accountId, row]));
  const historyByAccount = new Map();
  for (const item of history || []) {
    if (!item?.accountId) continue;
    const list = historyByAccount.get(item.accountId) || [];
    list.push(item);
    historyByAccount.set(item.accountId, list);
  }
  const genresByCreator = genreLookup(genreData);

  const maps = { infByAccount, anaByAccount, opsByAccount, autoByAccount, historyByAccount };

  // Fallback: if creators list wasn't returned (e.g. legacy mock tests), synthesize creator groups from influencers.
  let sourceCreators = creators;
  if (!creatorListAvailable && (!sourceCreators || sourceCreators.length === 0) && influencers.length > 0) {
    const grouped = new Map();
    for (const row of influencers.filter(visible)) {
      const cid = row.creatorId || row.id;
      if (!grouped.has(cid)) {
        grouped.set(cid, {
          id: cid,
          displayName: row.displayName || row.username || 'Unnamed influencer',
          organizationName: '',
          notes: row.managementNotes || '',
          status: row.status === 'archived' ? 'archived' : 'active',
          accounts: [],
          updatedAt: row.lastSuccessfulSynchronization || null,
        });
      }
      grouped.get(cid).accounts.push({
        id: row.id,
        creatorId: cid,
        platform: row.platform || 'instagram',
        handle: row.username || null,
        canonicalProfileUrl: row.canonicalProfileUrl || '',
        platformAccountId: row.platformAccountId || null,
        status: row.status || 'active',
        identityStatus: row.identityStatus || 'pending_verification',
        onboardingStage: row.onboardingStage || null,
      });
    }
    sourceCreators = [...grouped.values()];
  }

  return sourceCreators.flatMap((creator) => {
    const anaCreator = anaByCreator.get(creator.id) || null;
    const rawAccounts = creator.accounts || [];
    const accounts = rawAccounts.filter(visible).map((acc) => resolveAccountRow(acc, creator, maps));
    if (rawAccounts.length && !accounts.length) return [];
    const scopeChanged = (creator.accountCount ?? rawAccounts.length) !== (anaCreator?.accountCount ?? accounts.length)
      || accounts.length !== rawAccounts.length;
    const igAccounts = accounts.filter((a) => a.platform === 'instagram');
    const ytAccounts = accounts.filter((a) => a.platform === 'youtube');
    const verification = normalizeVerification(accounts);

    const collectedValues = accounts.map((a) => a.collectedContent).filter((v) => Number.isInteger(v));
    const totalCollected = !scopeChanged && typeof anaCreator?.collected?.tracked === 'number'
      ? anaCreator.collected.tracked
      : (collectedValues.length ? collectedValues.reduce((sum, v) => sum + v, 0) : null);

    const tags = [...new Set(accounts.flatMap((a) => a.tags || []))];
    const priority = accounts.reduce((best, a) => (
      (PRIORITY_RANK[a.priority] ?? 1) < (PRIORITY_RANK[best] ?? 1) ? a.priority : best
    ), 'normal');

    const profileImageRef = accounts.find((a) => a.profileImageRef)?.profileImageRef || '';
    const lastSuccessfulSynchronization = latestIso(accounts.map((a) => a.lastSuccessfulSynchronization));
    const nextEligibleSynchronization = earliestIso(
      igAccounts.filter((a) => a.status === 'active' && a.automaticSynchronization === 'enabled').map((a) => a.nextEligibleSynchronization)
        .concat(igAccounts.filter((a) => a.status === 'active' && a.nextEligibleSynchronization).map((a) => a.nextEligibleSynchronization)),
    );
    const lastObservedAt = latestIso(accounts.map((a) => a.lastObservedAt));

    let automaticSyncSummary = 'none';
    if (igAccounts.length) {
      if (igAccounts.some((a) => a.automaticSynchronization === 'enabled')) automaticSyncSummary = 'enabled';
      else if (igAccounts.some((a) => a.automaticSynchronization === 'paused')) automaticSyncSummary = 'paused';
      else automaticSyncSummary = 'disabled';
    } else if (ytAccounts.length) {
      automaticSyncSummary = 'restricted';
    }

    const updatedAt = latestIso([creator.updatedAt, ...accounts.map((a) => a.updatedAt)]);
    const genre = genresByCreator.get(creator.id) || null;

    return {
      id: creator.id,
      displayName: creator.displayName || accounts[0]?.displayName || accounts[0]?.username || 'Unnamed creator',
      organizationName: creator.organizationName || '',
      notes: creator.notes || '',
      status: creator.status || 'active',
      accountCount: Math.max(accounts.length, (creator.accountCount ?? rawAccounts.length) - (rawAccounts.length - accounts.length)),
      accounts,
      igAccounts,
      ytAccounts,
      primaryInstagram: igAccounts[0] || null,
      primaryAccount: accounts[0] || null,
      profileImageRef,
      verification,
      totalCollected,
      automaticSyncSummary,
      lastSuccessfulSynchronization,
      nextEligibleSynchronization,
      lastObservedAt,
      priority,
      tags,
      genre,
      updatedAt,
    };
  });
}

export function filterCreators(creators, filters) {
  const needle = String(filters.q || '').trim().toLowerCase().replace(/^@/, '');
  return (creators || []).filter((creator) => {
    if (filters.status && filters.status !== 'all') {
      const matchesStatus = creator.status === filters.status && !creator.accounts.length
        || creator.accounts.some((account) => (creator.status === 'archived' ? 'archived' : account.status) === filters.status);
      if (!matchesStatus) return false;
    }
    if (filters.platform && !creator.accounts.some((a) => a.platform === filters.platform)) return false;
    if (filters.verification) {
      if (filters.verification === 'verified' && !creator.accounts.some((a) => a.identityStatus === 'verified')) return false;
      if (filters.verification === 'pending_verification' && !creator.accounts.some((a) => a.identityStatus === 'pending_verification')) return false;
      if (filters.verification === 'failed' && !creator.accounts.some((a) => a.identityStatus === 'verification_failed' || a.onboardingStage === 'verification_failed')) return false;
    }
    if (filters.synchronization) {
      const matchSync = creator.accounts.some((a) => (
        a.automaticSynchronization === filters.synchronization || a.latestCollectionStatus === filters.synchronization
      ));
      if (!matchSync) return false;
    }
    if (filters.priority && creator.priority !== filters.priority) return false;
    if (needle) {
      const haystack = [
        creator.displayName,
        creator.organizationName,
        creator.notes,
        creator.genre?.label,
        ...creator.tags,
        ...creator.accounts.flatMap((a) => [a.username, a.displayName, a.managementNotes]),
      ].filter(Boolean).join(' ').toLowerCase();
      if (!haystack.includes(needle)) return false;
    }
    return true;
  });
}

export function sortCreators(creators, sort) {
  const rows = [...(creators || [])];
  if (sort === 'name') {
    return rows.sort((a, b) => a.displayName.localeCompare(b.displayName) || a.id.localeCompare(b.id));
  }
  if (sort === 'priority') {
    return rows.sort((a, b) => (PRIORITY_RANK[a.priority] ?? 1) - (PRIORITY_RANK[b.priority] ?? 1) || a.displayName.localeCompare(b.displayName));
  }
  if (sort === 'collected') {
    return rows.sort((a, b) => (b.totalCollected ?? -1) - (a.totalCollected ?? -1) || a.displayName.localeCompare(b.displayName));
  }
  if (sort === 'followers') {
    const igFollowers = (c) => Math.max(-1, ...c.igAccounts.map((a) => (Number.isFinite(a.followers) ? a.followers : -1)));
    return rows.sort((a, b) => igFollowers(b) - igFollowers(a) || a.displayName.localeCompare(b.displayName));
  }
  return rows.sort((a, b) => {
    const ta = a.updatedAt ? new Date(a.updatedAt).getTime() : 0;
    const tb = b.updatedAt ? new Date(b.updatedAt).getTime() : 0;
    return tb - ta || a.displayName.localeCompare(b.displayName);
  });
}

export function flattenAccountRows(creators) {
  return (creators || []).flatMap((creator) => creator.accounts || []);
}

export function filterAccounts(accounts, filters) {
  const needle = String(filters.q || '').trim().toLowerCase().replace(/^@/, '');
  return (accounts || []).filter((row) => {
    if (filters.status && filters.status !== 'all' && (row.creatorStatus === 'archived' ? 'archived' : row.status) !== filters.status) return false;
    if (filters.platform && row.platform !== filters.platform) return false;
    if (filters.verification) {
      if (filters.verification === 'verified' && row.identityStatus !== 'verified') return false;
      if (filters.verification === 'pending_verification' && row.identityStatus !== 'pending_verification') return false;
      if (filters.verification === 'failed' && row.identityStatus !== 'verification_failed' && row.onboardingStage !== 'verification_failed') return false;
    }
    if (filters.synchronization) {
      if (row.automaticSynchronization !== filters.synchronization && row.latestCollectionStatus !== filters.synchronization) return false;
    }
    if (filters.priority && row.priority !== filters.priority) return false;
    if (needle) {
      const haystack = [row.username, row.displayName, row.creatorName, row.organizationName, row.managementNotes, ...(row.tags || [])]
        .filter(Boolean).join(' ').toLowerCase();
      if (!haystack.includes(needle)) return false;
    }
    return true;
  });
}

export function sortAccounts(accounts, sort) {
  const rows = [...(accounts || [])];
  if (sort === 'name' || sort === 'username') {
    return rows.sort((a, b) => (a.username || a.displayName).localeCompare(b.username || b.displayName));
  }
  if (sort === 'priority') {
    return rows.sort((a, b) => (PRIORITY_RANK[a.priority] ?? 1) - (PRIORITY_RANK[b.priority] ?? 1));
  }
  if (sort === 'collected') {
    return rows.sort((a, b) => (b.collectedContent ?? -1) - (a.collectedContent ?? -1));
  }
  return rows.sort((a, b) => {
    const ta = a.updatedAt ? new Date(a.updatedAt).getTime() : 0;
    const tb = b.updatedAt ? new Date(b.updatedAt).getTime() : 0;
    return tb - ta;
  });
}
