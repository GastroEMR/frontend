/**
 * The procedure check-in's steps and option lists (design: `data/checkin.js`).
 * Values match the backend enums in `scheduling/models.py`.
 */

export type CheckInSectionId = 'procedure' | 'insurance' | 'privacy' | 'directives' | 'arrival' | 'notes';
export type SignableDocument = 'procedure' | 'insurance' | 'privacy';

/** The rail: every step, in the order it is worked. */
export const CHECKIN_SECTIONS: { id: CheckInSectionId; title: string; optional?: true }[] = [
  { id: 'procedure', title: 'Procedure Consent Form' },
  { id: 'insurance', title: 'Insurance Authorization Form' },
  { id: 'privacy', title: 'Notice of Privacy Practices' },
  { id: 'directives', title: 'Advance Directives' },
  { id: 'arrival', title: 'Arrival & Discharge' },
  { id: 'notes', title: 'Additional Notes', optional: true },
];

export const SIGNABLE_DOCUMENTS: SignableDocument[] = ['procedure', 'insurance', 'privacy'];

export const ARRIVAL_MODES = [
  { value: 'self_drove', label: 'Self-drove' },
  { value: 'family_member', label: 'Family member' },
  { value: 'friend', label: 'Friend' },
  { value: 'rideshare', label: 'Taxi / rideshare' },
  { value: 'public_transport', label: 'Public transportation' },
  { value: 'medical_transport', label: 'Medical transport' },
  { value: 'ambulance', label: 'Ambulance' },
];

export const DISCHARGE_ARRANGEMENTS = [
  { value: 'designated_driver', label: 'Designated driver' },
  { value: 'family_pickup', label: 'Family member pickup' },
  { value: 'rideshare', label: 'Taxi / rideshare' },
  { value: 'public_transport', label: 'Public transportation' },
  { value: 'extended_recovery', label: 'Extended recovery stay' },
];

/** Sedation: these leave with someone the desk has to be able to ring. Taxi and
 *  public transport deliberately don't qualify — that is the case the rule prevents. */
export const DRIVER_REQUIRED = ['designated_driver', 'family_pickup'];

export const YES_NO = [
  { code: 'yes', label: 'Yes' },
  { code: 'no', label: 'No' },
];

export const DIRECTIVE_OUTCOMES = [
  { code: 'received', label: 'Received' },
  { code: 'declined', label: 'Declined' },
];

export const labelOf = (options: { value: string; label: string }[], value: string) =>
  options.find((o) => o.value === value)?.label ?? '';
