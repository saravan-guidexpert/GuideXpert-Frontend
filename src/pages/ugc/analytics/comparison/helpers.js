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

/* Subject identity ---------------------------------------------------------
   One colour per selected subject, fixed by the order of the `subjects`
   query parameter. Every panel uses the same colour for the same subject. */
export const SUBJECT_COLOR_COUNT = 5;

export function subjectColorVar(index) {
  const safe = Number.isInteger(index) && index >= 0 ? (index % SUBJECT_COLOR_COUNT) + 1 : 1;
  return `var(--compare-subject-${safe})`;
}

export function subjectIndexFor(subjects, token) {
  const index = (subjects || []).indexOf(token);
  return index >= 0 ? index : 0;
}

/* The server refuses a selection that mixes a creator with one of that
   creator's accounts. Resolve both scopes to the same creator so the
   selector can prevent the conflict before the request is sent. */
export function creatorIdForToken(token, directory) {
  const [type, id] = String(token || '').split(':');
  if (!type || !id) return null;
  if (type === 'creator') return id;
  for (const creator of directory || []) {
    if ((creator.accounts || []).some((account) => account.accountId === id)) {
      return creator.creatorId;
    }
  }
  return null;
}

export function platformLabel(platform) {
  if (platform === 'youtube') return 'YouTube';
  if (platform === 'instagram') return 'Instagram';
  if (platform === 'mixed') return 'Mixed platforms';
  return 'Platform';
}

export function ownerLabel(scope) {
  return scope === 'creator' ? 'Creator' : 'Account';
}

export function handleText(metricValue) {
  const value = textValue(metricValue);
  if (!value) return '';
  return value.startsWith('@') ? value : `@${value}`;
}

export function subjectSummaries(subjects, report, directory) {
  const ordered = subjects || [];
  return ordered.map((token, index) => {
    const [type, id] = String(token).split(':');
    const reportSubject = (report?.subjects || []).find((subject) => (
      subject.key === token
      || (subject.accounts || []).some((account) => subjectToken('account', account.id) === token)
    ));
    if (reportSubject) {
      const accounts = reportSubject.accounts || [];
      const single = accounts.length === 1 ? accounts[0] : null;
      return {
        token,
        index,
        name: reportSubject.creator?.displayName || 'Creator',
        creatorId: reportSubject.creator?.id || null,
        avatarUrl: reportSubject.creator?.avatarUrl || reportSubject.creator?.profileImageUrl || null,
        scope: String(reportSubject.key).startsWith('creator:') ? 'creator' : 'account',
        platform: reportSubject.platform,
        accounts,
        observedAt: single?.observedAt || accounts[0]?.observedAt || null,
        meta: single
          ? `${platformLabel(single.platform)}${handleText(single.handle) ? ` · ${handleText(single.handle)}` : ''}`
          : `${platformLabel(reportSubject.platform)} · ${accounts.length} accounts`,
      };
    }

    for (const creator of directory || []) {
      if (type === 'creator' && creator.creatorId === id) {
        const accounts = creator.accounts || [];
        return {
          token,
          index,
          name: creator.displayName,
          creatorId: creator.creatorId,
          avatarUrl: creator.avatarUrl || creator.profileImageUrl || null,
          scope: 'creator',
          platform: accounts.length === 1 ? accounts[0].platform : 'mixed',
          accounts,
          observedAt: accounts[0]?.lastObservedAt || null,
          meta: accounts.length === 1
            ? `${platformLabel(accounts[0].platform)} · ${handleText(accounts[0].handle) || 'Creator scope'}`
            : `${accounts.length} linked accounts · Creator scope`,
        };
      }
      const account = (creator.accounts || []).find((row) => row.accountId === id);
      if (type === 'account' && account) {
        return {
          token,
          index,
          name: creator.displayName,
          creatorId: creator.creatorId,
          avatarUrl: creator.avatarUrl || creator.profileImageUrl || null,
          scope: 'account',
          platform: account.platform,
          accounts: [account],
          observedAt: account.lastObservedAt || null,
          meta: `${platformLabel(account.platform)} · ${handleText(account.handle) || 'Account scope'}`,
        };
      }
    }

    return {
      token,
      index,
      name: type === 'creator' ? 'Creator' : 'Account',
      creatorId: null,
      avatarUrl: null,
      scope: type === 'creator' ? 'creator' : 'account',
      platform: '',
      accounts: [],
      observedAt: null,
      meta: token,
    };
  });
}

export function subjectRowsOf(report) {
  return (report?.subjects || []).map((subject, index) => ({
    ...subject,
    index,
    color: subjectColorVar(index),
    scope: String(subject.key || '').startsWith('creator:') ? 'creator' : 'account',
    single: subject.accounts?.length === 1 ? subject.accounts[0] : null,
  }));
}

export function metricForSubject(subject, metricId) {
  if (!subject) return null;
  if (!subject.accounts || subject.accounts.length !== 1) {
    return { status: 'limited_comparability', value: null, reason: 'multiple_accounts_are_not_combined' };
  }
  return subject.accounts[0].metrics?.[metricId] || null;
}

/* Metric presentation -----------------------------------------------------
   Missing values are never coerced to zero. The returned `state` drives
   muted styling; `text` is the exact rendered label. */
export function metricState(metric, percent = false) {
  if (!metric) {
    return { state: 'missing', text: '—', title: 'No stored value for this metric.' };
  }
  const status = metric.status || metric.availability;
  if (status === 'withheld') {
    return {
      state: 'restricted',
      text: 'Restricted',
      title: 'The server withholds this value until derived analytics approval is granted.',
    };
  }
  if (status === 'unsupported') {
    return { state: 'unsupported', text: 'Unsupported', title: 'This metric is not defined for this platform.' };
  }
  if (status === 'missing') {
    return { state: 'missing', text: '—', title: 'No stored observation for this metric.' };
  }
  if (status === 'insufficient_data') {
    return { state: 'insufficient', text: '—', title: 'Stored observations are insufficient to calculate this metric.' };
  }
  if (status === 'limited_comparability' || metric.reason === 'multiple_accounts_are_not_combined') {
    return {
      state: 'unsupported',
      text: 'Not combined',
      title: 'Creator-level subjects with multiple accounts do not invent a combined value.',
    };
  }
  if (metric.value == null) {
    return {
      state: 'missing',
      text: '—',
      title: metric.reason ? String(metric.reason).replaceAll('_', ' ') : 'No stored value for this metric.',
    };
  }
  return {
    state: 'present',
    text: percent ? engagementText(metric.value) : formatNumber(metric.value),
    title: metric.contributingCount != null
      ? `${formatNumber(metric.value)} from ${metric.contributingCount} contributing item${metric.contributingCount === 1 ? '' : 's'}.`
      : formatNumber(metric.value),
    value: metric.value,
  };
}

export function contributingText(metric) {
  if (!metric || metric.contributingCount == null) return '';
  return `n=${metric.contributingCount}`;
}

export function coverageOf(account) {
  if (!account) return null;
  const coverage = account.coverage || account.metrics?.coverage;
  const collected = account.metrics?.collectedCount?.value ?? coverage?.collected ?? null;
  const provider = account.metrics?.providerContentCount?.value ?? coverage?.providerReported ?? null;
  const ratio = coverage?.ratio ?? (collected != null && provider ? collected / provider : null);
  return {
    collected,
    provider,
    ratio,
    complete: coverage?.complete === true,
    text: ratio != null ? `${Math.round(ratio * 100)}%` : null,
  };
}

export function coverageText(account) {
  const coverage = coverageOf(account);
  if (!coverage) return { text: '—', title: 'No collection coverage stored.' };
  if (coverage.collected == null) return { text: '—', title: 'No collected content count stored.' };
  if (coverage.provider == null) {
    return { text: `${formatNumber(coverage.collected)} collected`, title: 'The provider-reported lifetime count is unavailable.' };
  }
  return {
    text: `${formatNumber(coverage.collected)} of ${formatNumber(coverage.provider)} · ${Math.round((coverage.ratio || 0) * 100)}%`,
    title: coverage.complete
      ? 'Collected content matches the provider-reported count.'
      : 'Collected content is a sample of the provider-reported lifetime count.',
  };
}

export function dateRangeText(from, to, timezone = 'Asia/Kolkata') {
  if (!from && !to) return 'All stored dates';
  if (from && to) return `${formatShortDate(from, timezone)} → ${formatShortDate(to, timezone)}`;
  if (from) return `From ${formatShortDate(from, timezone)}`;
  return `Until ${formatShortDate(to, timezone)}`;
}

export function humanize(value) {
  return String(value || '')
    .replaceAll('_', ' ')
    .replaceAll('-', ' ')
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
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

export function columnsOf(report, subjects) {
  return (report?.subjects || []).flatMap((subject, fallbackIndex) => {
    const orderedIndex = (subjects || []).indexOf(subject.key);
    const subjectIndex = orderedIndex >= 0 ? orderedIndex : fallbackIndex;
    return subject.accounts.map((account, accountIndex) => ({
      key: `${subject.key}:${account.id}`,
      subject: subject.key,
      subjectIndex,
      accountIndex,
      color: subjectColorVar(subjectIndex),
      name: columnLabel(subject, account),
      subjectName: subject.creator.displayName,
      platform: account.platform,
      handle: handleText(account.handle) || account.id,
      account,
      creatorId: subject.creator.id,
      scope: String(subject.key || '').startsWith('creator:') ? 'creator' : 'account',
      multiAccount: subject.accounts.length > 1,
    }));
  });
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
