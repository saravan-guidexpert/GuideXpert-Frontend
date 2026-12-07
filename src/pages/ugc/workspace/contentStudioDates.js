const DAY = 86400000;
const calendarFormatter = (zone) => new Intl.DateTimeFormat('en', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' });
function keyFrom(format, date) {
  const parts = Object.fromEntries(format.formatToParts(date).map(({ type, value }) => [type, value]));
  return parts.year + '-' + parts.month + '-' + parts.day;
}
export const dayKey = (date, zone) => keyFrom(calendarFormatter(zone), date);
export const shiftDay = (date, days) => new Date(Date.parse(date) + days * DAY).toISOString().slice(0, 10);
export const weekStart = (date) => shiftDay(date, -((new Date(date).getUTCDay() + 6) % 7));
export const monthStart = (date) => date.slice(0, 7) + '-01';
export const shiftMonth = (date, offset) => {
  const value = new Date(monthStart(date));
  value.setUTCMonth(value.getUTCMonth() + offset);
  return value.toISOString().slice(0, 10);
};
export function dayBoundary(date, zone, end = false) {
  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return date || undefined;
  const day = end ? shiftDay(date, 1) : date;
  const format = calendarFormatter(zone);
  let low = Date.parse(day) - DAY;
  let high = Date.parse(day) + DAY;
  while (high - low > 1) {
    const mid = Math.floor((low + high) / 2);
    if (keyFrom(format, mid) < day) low = mid;
    else high = mid;
  }
  return new Date(high - Number(end)).toISOString();
}
export function visibleDates(anchor, scale) {
  if (scale === 'day') return [anchor];
  const first = weekStart(scale === 'week' ? anchor : monthStart(anchor));
  const count = scale === 'week' ? 7 : 7 * Math.ceil((Date.parse(shiftMonth(anchor, 1)) - Date.parse(first)) / (7 * DAY));
  return Array.from({ length: count }, (_, index) => shiftDay(first, index));
}
export function publicationPreset(preset, today) {
  switch (preset) {
    case 'today': return [today, today];
    case 'yesterday': return [shiftDay(today, -1), shiftDay(today, -1)];
    case 'week': return [weekStart(today), today];
    case 'month': return [monthStart(today), today];
    case 'lastMonth': return [shiftMonth(today, -1), shiftDay(monthStart(today), -1)];
    case '7': case '30': case '90': return [shiftDay(today, 1 - Number(preset)), today];
    default: return ['', ''];
  }
}
