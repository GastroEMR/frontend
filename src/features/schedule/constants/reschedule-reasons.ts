/** KAN-1884: the common reasons, first the ones a pre-procedure checklist turns up. "Other" is typed. */
export const RESCHEDULE_REASONS = [
  'Not fit for sedation',
  'Inadequate bowel prep',
  'Anticoagulant not held',
  'Patient unwell',
  'Patient request',
  'Provider unavailable',
].map((value) => ({ value, label: value }));
export const OTHER_REASON = 'other';
