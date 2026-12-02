export function formatNumber(value) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return 'Unavailable';
  return new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 }).format(value);
}

export function formatCompactNumber(value) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null;
  if (Math.abs(value) < 10000) return formatNumber(value);
  return new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 }).format(value);
}

export function formatPercent(value) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return 'Unavailable';
  const digits = value !== 0 && Math.abs(value) < 0.01 ? 6 : 2;
  return `${new Intl.NumberFormat('en-US', { maximumFractionDigits: digits, minimumFractionDigits: Math.min(digits, 2) }).format(value)}%`;
}

export function metricText(metric) {
  if (!metric) return 'Unavailable';
  if (metric.availability === 'present' || metric.availability === 'zero') {
    if (typeof metric.value === 'number') return formatNumber(metric.value);
    if (typeof metric.value === 'string' && metric.value) return metric.value;
    if (metric.availability === 'zero') return '0';
    return 'Unavailable';
  }
  if (metric.availability === 'hidden') return 'Hidden';
  if (metric.availability === 'unsupported') return 'Unsupported';
  return 'Unavailable';
}

export function formatTimestamp(value, timezone = 'Asia/Kolkata') {
  if (!value) return 'No observation';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'No observation';
  return new Intl.DateTimeFormat('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: timezone,
  }).format(date);
}

export function coverageCount(coverage) {
  if (!coverage) return 0;
  return ['present', 'zero', 'missing', 'hidden', 'unsupported'].reduce((sum, key) => sum + (coverage[key] || 0), 0);
}

export function availableCount(coverage) {
  if (!coverage) return 0;
  return (coverage.present || 0) + (coverage.zero || 0);
}

export function textValue(metric) {
  if (!metric || metric.availability !== 'present' || typeof metric.value !== 'string' || !metric.value) return '';
  return metric.value;
}
