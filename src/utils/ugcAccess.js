export const UGC_SECTION_KEY = 'ugc';

export function canAccessUgc(user) {
  if (!user || typeof user !== 'object') return false;
  if (user.isSuperAdmin === true) return true;
  return Array.isArray(user.sectionAccess) && user.sectionAccess.includes(UGC_SECTION_KEY);
}
