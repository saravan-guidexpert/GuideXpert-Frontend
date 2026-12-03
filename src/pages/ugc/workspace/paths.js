export function safeUgcNext(value) {
  if (typeof value !== 'string') return '/ugc/admin';
  if (!value.startsWith('/ugc/admin') || value.startsWith('//') || value.includes('://') || value.includes('\\')) return '/ugc/admin';
  if (value.startsWith('/ugc/admin/login')) return '/ugc/admin';
  return value;
}
