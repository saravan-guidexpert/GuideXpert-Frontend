/** Keep in sync with backend/models/JeeMainMockTestLead.js */

export const CURRENT_STUDYING_OPTIONS = [
  'Inter 2nd Year Completed',
  '10th',
  'Inter 1st Year',
  'Inter 2nd Year',
  'Diploma',
  'Other',
];

export const INTER_MARKS_STUDYING_OPTIONS = ['Inter 2nd Year', 'Inter 2nd Year Completed'];

export function requiresInterMarks(currentStudying) {
  return INTER_MARKS_STUDYING_OPTIONS.includes(currentStudying);
}

export const INITIAL_JEE_MAIN_MOCK_TEST_FORM = {
  studentName: '',
  mobileNumber: '',
  whatsappNumber: '',
  email: '',
  currentStudying: '',
  interMarks: '',
  collegeName: '',
  location: '',
  remarks: '',
};
