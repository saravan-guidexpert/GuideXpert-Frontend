import { formatNumber, formatTimestamp } from '../analytics/format';

export const CADENCES = [
  ['twice_daily_ist', 'Twice daily, 6:00 AM and 4:00 PM IST'],
  ['manual_only', 'Manual only'],
];

export const COLLECTION_LABELS = {
  pending_initial_collection: 'Pending initial collection',
  awaiting_verification: 'Awaiting verification',
  completed: 'Collected',
  collecting: 'Collecting',
  not_started: 'Not started',
  archived: 'Archived',
};

export const TRACKING_LABELS = {
  enabled: 'Automatic tracking on',
  paused: 'Tracking paused',
  disabled: 'Tracking off',
  restricted: 'Automation restricted',
};

export const HISTORICAL_LABELS = {
  requested: 'Historical collection requested',
  awaiting_verification: 'Historical collection waiting for verification',
  awaiting_cost_approval: 'Historical collection waiting for confirmation',
  authorized: 'Historical collection confirmed',
  queued: 'Historical collection queued',
  collecting: 'Collecting historical posts',
  ingesting: 'Storing historical posts',
  completed: 'Historical collection complete',
  partially_completed: 'Historical collection incomplete',
  budget_exhausted: 'Historical collection stopped at an earlier limit',
  failed: 'Historical collection failed',
  cancelled: 'Historical collection cancelled',
};

export const HISTORICAL_SHORT_LABELS = {
  requested: 'Historical requested',
  awaiting_verification: 'Historical awaiting verification',
  awaiting_cost_approval: 'Historical waiting confirmation',
  authorized: 'Historical confirmed',
  queued: 'Historical queued',
  collecting: 'Historical collecting',
  ingesting: 'Historical storing',
  completed: 'Historical complete',
  partially_completed: 'Historical partial',
  budget_exhausted: 'Historical stopped',
  failed: 'Historical failed',
  cancelled: 'Historical cancelled',
};

export const HISTORICAL_RUNNING = new Set(['authorized', 'queued', 'collecting', 'ingesting']);

export function countText(value, available = value != null) {
  return available && Number.isFinite(value) ? formatNumber(value) : 'Unavailable';
}

export function when(value) {
  return value ? formatTimestamp(value, 'Asia/Kolkata') : 'Not scheduled';
}

export function shortWhen(value) {
  if (!value) return 'Not scheduled';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Not scheduled';
  const day = new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short', timeZone: 'Asia/Kolkata' }).format(date);
  const time = new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'Asia/Kolkata' }).format(date).toLowerCase();
  return `${day} · ${time}`;
}

export function cadenceLabel(value) {
  return CADENCES.find(([id]) => id === value)?.[1] || (value ? String(value).replaceAll('_', ' ') : 'Not set');
}

export function identityLabel(status) {
  if (status === 'verified') return 'Verified';
  if (status === 'pending_verification') return 'Pending verification';
  if (status === 'verification_failed') return 'Failed verification';
  if (!status) return 'Unavailable';
  return String(status).replaceAll('_', ' ');
}

export function identityTone(status) {
  if (status === 'verified') return 'verified';
  if (status === 'pending_verification') return 'pending';
  if (status === 'verification_failed') return 'failed';
  return 'other';
}

export function collectionTone(row) {
  if (row.status === 'archived' || row.latestCollectionStatus === 'archived') return 'muted';
  if (row.latestCollectionStatus === 'completed') return 'ok';
  if (row.latestCollectionStatus === 'pending_initial_collection' || row.latestCollectionStatus === 'awaiting_verification' || row.latestCollectionStatus === 'collecting') return 'wait';
  return 'neutral';
}

export function nextSyncDisplay(row) {
  if (!row) return { text: 'Unavailable', title: 'Account unavailable', tone: 'muted' };
  if (row.status === 'archived') return { text: 'Not scheduled', title: 'Archived accounts are not scheduled.', tone: 'muted' };
  if (row.platform === 'youtube') return { text: 'Restricted', title: 'YouTube synchronization remains restricted per operational policy.', tone: 'muted' };
  if (row.identityStatus !== 'verified') return { text: 'Not scheduled', title: 'Verify account before scheduling synchronization.', tone: 'muted' };
  if (row.automaticSynchronization === 'paused') return { text: 'Paused', title: 'Automatic synchronization is currently paused.', tone: 'wait' };
  if (row.automaticSynchronization === 'disabled' && !row.nextEligibleSynchronization) {
    return { text: 'Not scheduled', title: 'Automatic synchronization is turned off.', tone: 'muted' };
  }
  if (!row.nextEligibleSynchronization) {
    return { text: 'Not scheduled', title: 'No upcoming eligibility window recorded.', tone: 'muted' };
  }
  return {
    text: shortWhen(row.nextEligibleSynchronization),
    title: `Next eligible synchronization window: ${formatTimestamp(row.nextEligibleSynchronization, 'Asia/Kolkata')} IST (eligibility window, not guaranteed execution).`,
    tone: 'ready',
  };
}

export function monitoringLine(row) {
  if (!row) return 'Not scheduled';
  if (row.platform === 'youtube') return 'YouTube automation restricted';
  if (!row.nextEligibleSynchronization || row.latestCollectionStatus === 'archived' || row.status === 'archived') {
    return 'Not scheduled';
  }
  return `Next eligible: ${shortWhen(row.nextEligibleSynchronization)}`;
}

export function historicalProgressLine(job) {
  const stored = formatNumber(Number.isInteger(job.stored) ? job.stored : 0);
  const reported = Number.isInteger(job.reported) ? ` of ${formatNumber(job.reported)} reported` : '';
  const detail = job.message ? `. ${job.message}` : '';
  return `${stored} stored${reported}${detail}`;
}

export function disableReason(row, action) {
  if (!row) return 'No account selected.';
  if (row.status === 'archived') return 'Archived accounts stay stored. This action is unavailable.';
  if (row.platform === 'youtube') {
    if (['verify', 'collect', 'sync', 'schedule', 'pause', 'resume', 'edit'].includes(action)) {
      return 'YouTube automation and verification stay restricted per operational policy.';
    }
  }
  if (action === 'verify' && row.identityStatus === 'verified') return 'This identity is already verified.';
  if (action === 'collect' && row.identityStatus !== 'verified') return 'Verification has to be stored before collection.';
  if (action === 'pause' && row.automaticSynchronization !== 'enabled') return 'Automatic tracking is not on.';
  if (action === 'resume' && row.automaticSynchronization !== 'paused') return 'Tracking is not paused.';
  return '';
}
