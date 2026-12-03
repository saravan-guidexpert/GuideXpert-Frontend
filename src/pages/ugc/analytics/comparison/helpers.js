import { formatNumber, formatTimestamp, textValue } from '../format';

export function subjectToken(type, id) {
  return `${type}:${id}`;
}

export function parseSubjects(value) {
  return String(value || '').split(',').map((item) => item.trim()).filter(Boolean);
}

export function engagementText(value) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return 'Unavailable';
  return `${new Intl.NumberFormat('en-US', { maximumFractionDigits: 4 }).format(value)}%`;
}

export function metricText(metric, percent) {
  if (!metric) return 'Unavailable';
  if (metric.status === 'withheld') return 'Approval pending';
  if (metric.status === 'unsupported') return 'Unsupported';
  if (metric.status === 'missing') return 'Missing';
  if (metric.status === 'insufficient_data') return 'Insufficient data';
  if (metric.value == null) {
    return metric.reason === 'multiple_accounts_are_not_combined' ? 'Not combined' : 'Unavailable';
  }
  return percent ? engagementText(metric.value) : formatNumber(metric.value);
}

export function intervalText(metric) {
  if (!metric || metric.status !== 'present' || typeof metric.value !== 'number') return metricText(metric);
  const days = metric.value / 86400000;
  return `${new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 }).format(days)} days`;
}

export function columnLabel(subject, account) {
  const handle = textValue(account.handle);
  const identity = handle ? (handle.startsWith('@') ? handle : `@${handle}`) : account.id;
  const platform = account.platform === 'youtube' ? 'YouTube' : 'Instagram';
  return [subject.creator.displayName, platform, identity].filter(Boolean).join(' · ');
}

export function columnsOf(report) {
  return (report?.subjects || []).flatMap((subject) => subject.accounts.map((account) => ({
    key: `${subject.key}:${account.id}`,
    subject: subject.key,
    name: columnLabel(subject, account),
    subjectName: subject.creator.displayName,
    platform: account.platform,
    account,
    creatorId: subject.creator.id,
    scope: String(subject.key || '').startsWith('creator:') ? 'creator' : 'account',
  })));
}

export function labelForToken(token, directory, report) {
  const [type, id] = String(token).split(':');
  if (report?.subjects) {
    const match = report.subjects.find((subject) => (
      subject.key === token
      || subject.accounts.some((account) => subjectToken('account', account.id) === token)
    ));
    if (match) {
      if (type === 'creator') return `${match.creator.displayName} (creator)`;
      const account = match.accounts.find((row) => row.id === id);
      if (account) return columnLabel(match, account);
    }
  }
  for (const creator of directory) {
    if (type === 'creator' && creator.creatorId === id) return `${creator.displayName} (creator)`;
    const account = (creator.accounts || []).find((row) => row.accountId === id);
    if (account) {
      const handle = textValue(account.handle) || account.accountId;
      return `${creator.displayName} · ${account.platform} · ${handle.startsWith('@') ? handle : `@${handle}`}`;
    }
  }
  return token;
}

export function initials(name) {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] || ''}${parts[1][0] || ''}`.toUpperCase();
}

export function audienceOf(account) {
  if (!account) return null;
  if (account.platform === 'youtube') return account.subscribers;
  return account.followers;
}

export function audienceLabel(account) {
  return account?.platform === 'youtube' ? 'Subscribers' : 'Followers';
}

export function formatAudience(metric) {
  if (!metric) return 'Audience unavailable';
  if (metric.availability === 'present' || metric.status === 'present') {
    return formatNumber(metric.value);
  }
  return 'Audience unavailable';
}

export function objectiveLabel(value, objectives) {
  const match = (objectives || []).find(([key]) => key === value);
  return match ? match[1] : value;
}

export function formatShortDate(value, timezone = 'Asia/Kolkata') {
  if (!value) return 'No observation';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'No observation';
  return new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: timezone,
  }).format(date);
}

export function reportTitle(row) {
  const objective = String(row?.objective || 'comparison').replaceAll('_', ' ');
  const subjects = (row?.subjects || [])
    .map((subject) => `${subject.type}:${subject.id}`)
    .slice(0, 2)
    .join(' · ');
  if (subjects) return `${objective} · ${subjects}`;
  return objective;
}

export { formatNumber, formatTimestamp, textValue };
