/** Canonical admin section keys — must match AdminLayout nav sectionKey and backend adminSectionKeys. */

export const ADMIN_SECTION_OPTIONS = [
  { sectionKey: 'dashboard', label: 'Dashboard' },
  { sectionKey: 'funnel-analytics', label: 'Funnel Analytics' },
  { sectionKey: 'certified-counsellors', label: 'Certified Counsellors' },
  { sectionKey: 'leads', label: 'Lead Funnel' },
  { sectionKey: 'iit-counselling', label: 'IIT Counselling' },
  { sectionKey: 'calling-team', label: 'Calling Team' },
  { sectionKey: 'calling-data', label: 'Calling Data' },
  { sectionKey: 'analytics', label: 'Analytics' },
  { sectionKey: 'meeting-attendance', label: 'User Productivity' },
  { sectionKey: 'iit-meet-attendance', label: 'IIT Meet Attendance' },
  { sectionKey: 'export', label: 'Export Data' },
  { sectionKey: 'slots', label: 'Slots' },
  { sectionKey: 'training-form-responses', label: 'Training Form' },
  { sectionKey: 'college-dost', label: 'CollegeDost' },
  { sectionKey: 'fdp-teacher-attendance', label: 'FDP Teacher Attendance' },
  { sectionKey: 'one-on-one-counseling', label: '1-on-1 Counseling' },
  { sectionKey: 'jee-sessions', label: 'JEE Sessions' },
  { sectionKey: 'lead-intelligence', label: 'Chatbot Lead Intelligence' },
  { sectionKey: 'guidance-slot-bookings', label: 'Guidance Slot Bookings' },
  { sectionKey: 'one-on-one-counselors-admin', label: 'One-on-One Counselors' },
  { sectionKey: 'training-feedback', label: 'Onboarded / certified counsellor forms' },
  { sectionKey: 'counsellor-occupations', label: 'Counsellors occupations' },
  { sectionKey: 'pro-data', label: 'PRO data' },
  { sectionKey: 'influencer-tracking', label: 'Influencer / UTM Tracking' },
  { sectionKey: 'poster-downloads', label: 'Poster downloads' },
  { sectionKey: 'poster-automation', label: 'Poster automation' },
  { sectionKey: 'pro-poster-automation', label: "PRO's poster automation" },
  { sectionKey: 'assessment-results', label: 'Custom Reports' },
  { sectionKey: 'webinar-progress', label: 'Training progress' },
  { sectionKey: 'bulk-certificates', label: 'Bulk Certificates' },
  { sectionKey: 'blogs', label: 'Blog Management' },
  { sectionKey: 'osvi-calls', label: 'OSVI Calls' },
  { sectionKey: 'osvi-calls-data', label: 'OSVI calls Data' },
  { sectionKey: 'ai-calls', label: 'AI Calls' },
  { sectionKey: 'iit-ai-calls-summary', label: 'IITian AI Calls Summary' },
  { sectionKey: 'whatsapp-ops', label: 'WhatsApp ops' },
  { sectionKey: 'student-workspace', label: 'Student panel' },
  { sectionKey: 'resources', label: 'Resources' },
  { sectionKey: 'consultancy-crm', label: 'Consultancy CRM' },
  { sectionKey: 'consultancy-crm-manager', label: 'CRM manager — referral source correction' },
  { sectionKey: 'crm-access-management', label: 'CRM Access Management' },
  // Legacy keys — still valid for existing admin grants; prefer student-workspace for new access
  { sectionKey: 'student-workspace-updates', label: 'Student panel (updates, legacy)' },
  { sectionKey: 'student-testimonials', label: 'Student panel (testimonials, legacy)' },
  { sectionKey: 'settings', label: 'Settings' },
  { sectionKey: 'system-prompt', label: 'System Prompt' },
  { sectionKey: 'answer-studio', label: 'AI Answer Studio' },
  { sectionKey: 'quora-reddit-system-prompt', label: 'Quora and Reddit system prompt' },
  { sectionKey: 'support-email', label: 'Support email' },
  { sectionKey: 'ugc', label: 'UGC Analytics' },
];

export const ADMIN_SECTION_KEYS = ADMIN_SECTION_OPTIONS.map((o) => o.sectionKey);

export const ADMIN_SECTION_GROUPS = [
  {
    id: 'counsellors',
    label: 'GuideXpert Counsellors',
    sectionKeys: [
      'dashboard',
      'funnel-analytics',
      'certified-counsellors',
      'leads',
      'analytics',
      'meeting-attendance',
      'export',
      'slots',
      'training-form-responses',
      'college-dost',
      'fdp-teacher-attendance',
      'training-feedback',
      'counsellor-occupations',
      'pro-data',
      'influencer-tracking',
      'poster-downloads',
      'poster-automation',
      'pro-poster-automation',
      'assessment-results',
      'webinar-progress',
      'blogs',
      'bulk-certificates',
      'osvi-calls',
      'osvi-calls-data',
    ],
  },
  {
    id: 'students',
    label: 'GuideXpert Students',
    sectionKeys: [
      'iit-counselling',
      'iit-meet-attendance',
      'calling-team',
      'calling-data',
      'one-on-one-counseling',
      'jee-sessions',
      'guidance-slot-bookings',
      'one-on-one-counselors-admin',
      'ai-calls',
      'iit-ai-calls-summary',
      'whatsapp-ops',
      'lead-intelligence',
      'student-workspace',
      'resources',
      'consultancy-crm',
      'system-prompt',
    ],
  },
  {
    id: 'admin',
    label: 'Admin',
    sectionKeys: ['settings', 'consultancy-crm-manager', 'crm-access-management', 'answer-studio', 'quora-reddit-system-prompt', 'support-email', 'ugc'],
  },
];

/** Keys shown in Manage Admins UI (hide legacy aliases). */
export const ADMIN_SECTION_OPTIONS_FOR_UI = ADMIN_SECTION_OPTIONS.filter(
  (o) => o.sectionKey !== 'student-workspace-updates' && o.sectionKey !== 'student-testimonials'
);

const labelByKey = Object.fromEntries(ADMIN_SECTION_OPTIONS.map((o) => [o.sectionKey, o.label]));

export function getSectionLabel(sectionKey) {
  return labelByKey[sectionKey] || sectionKey;
}

export function getSectionLabels(keys) {
  if (!Array.isArray(keys)) return [];
  return keys.map((k) => getSectionLabel(k)).filter(Boolean);
}

export const ALL_SECTION_KEYS = [...ADMIN_SECTION_KEYS];
