/**
 * The in-room kiosk as a design: a tablet in the exam room asks the patient what changed in the medical history and
 * about symptoms, and the visit keeps its time markers. No tablet exists behind it, so it shows only on the dummy
 * data. The questions are samples: the clinic supplies the final ones.
 */

export interface KioskQuestion { id: string; ask: string; /** How the note names it. */ label: string }

/** Has anything changed since the last visit? Yes opens a text box. */
export const HISTORY_QUESTIONS: KioskQuestion[] = [
  { id: 'medicines', ask: 'Have your medicines changed since your last visit?', label: 'Medicines' },
  { id: 'allergies', ask: 'Do you have any new allergies?', label: 'Allergies' },
  { id: 'surgeries', ask: 'Have you had any surgery or hospital stay since your last visit?', label: 'Surgeries' },
  { id: 'conditions', ask: 'Has a doctor told you about any new health condition?', label: 'New conditions' },
];

export const SYMPTOM_QUESTIONS: KioskQuestion[] = [
  { id: 'pain', ask: 'Do you have belly pain today?', label: 'Belly pain' },
  { id: 'bowel', ask: 'Have your bowel movements changed?', label: 'Bowel movements' },
  { id: 'bleeding', ask: 'Have you seen blood in your stool?', label: 'Blood in the stool' },
];

/** One answer by question id: yes or no, and what the patient typed after a yes. */
export type KioskAnswers = Record<string, { yes: boolean; text: string } | undefined>;

/** The time markers of the visit, as shown. A marker not reached yet is missing. */
export interface KioskMarkers {
  /** Who took the patient from the lobby to the exam room, and when. */
  roomedBy?: string;
  roomedAt?: string;
  kioskStartedAt?: string;
  clinicianInAt?: string;
  clinicianOutAt?: string;
}

export interface RoomKioskVisit {
  markers: KioskMarkers;
  /** What the patient answered on the kiosk. None while the kiosk was not used. */
  answers?: KioskAnswers;
  /** Who checked the notes and added them to the chart (sample), when that is already done. */
  addedBy?: string;
}

const ANSWERS: KioskAnswers = {
  medicines: { yes: true, text: 'Started ibuprofen for knee pain, most days.' },
  allergies: { yes: false, text: '' },
  surgeries: { yes: false, text: '' },
  conditions: { yes: true, text: 'High blood pressure, found by my family doctor last month.' },
  pain: { yes: true, text: 'Burning under the ribs after meals, for 2 weeks.' },
  bowel: { yes: false, text: '' },
  bleeding: { yes: false, text: '' },
};

/** Three of today's clinic visits in different states, by MRN (`dummy-data/data/schedule.ts`). */
export const SAMPLE_ROOM_KIOSK: Record<string, RoomKioskVisit> = {
  // Answers are in. The MA has not checked them yet.
  10360: { markers: { roomedBy: 'Jordan Ellis, MA', roomedAt: '09:52 AM', kioskStartedAt: '09:54 AM' }, answers: ANSWERS },
  // Checked and in the chart. The clinician is in the room.
  10325: { markers: { roomedBy: 'Priya Nair, MA', roomedAt: '09:08 AM', kioskStartedAt: '09:10 AM', clinicianInAt: '09:24 AM' }, answers: ANSWERS, addedBy: 'Priya Nair, MA' },
  // Still in the lobby: nothing saved yet.
  10262: { markers: {} },
};

/** Every other visit: finished, with all four markers. */
export const DONE_ROOM_KIOSK: RoomKioskVisit = {
  markers: { roomedBy: 'Jordan Ellis, MA', roomedAt: '08:31 AM', kioskStartedAt: '08:33 AM', clinicianInAt: '08:47 AM', clinicianOutAt: '09:06 AM' },
  answers: ANSWERS, addedBy: 'Jordan Ellis, MA',
};
