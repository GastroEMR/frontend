/**
 * The AI Scribe as a design: one made-up conversation and the draft written from it, played on every clinic visit of
 * the dummy data with that visit's patient (`hooks/use-scribe.ts:scribeVisitFor`). Nothing records, listens or writes behind it, so it shows only on the
 * dummy data and is dropped from every build that uses the real API.
 */

export interface ScribeLine {
  /**
   * `gap`: sound the agent could not make out. It drafts nothing from it. `other`: someone who came with the patient, or an
   * interpreter. What they say is never written as the patient's own words: its sentence carries a check.
   */
  who: 'clinician' | 'patient' | 'other' | 'gap';
  /** Seconds into the visit. */
  at: number;
  text: string;
}

export interface ScribeSentence {
  id: string;
  text: string;
  /** The lines it was written from. */
  from: number[];
  /** What the clinician has to settle before it can go into the note. */
  check?: string;
}

export interface ScribeSection {
  /** The note's own section, by its key in the field catalog. */
  field: string;
  title: string;
  sentences: ScribeSentence[];
}

export interface ScribeVisit {
  mrn: string;
  patient: string;
  lines: ScribeLine[];
  sections: ScribeSection[];
  /** Said in the visit and left to the clinician: the scribe never orders or books. */
  toDo: ScribeSentence[];
  /** Sections nothing was said about. */
  blank: string[];
}

/** How many days an unsigned recording and draft are kept. The practice sets one value: the client found 7 days too short. */
export const KEEP_DAYS = [14, 30, 60, 90] as const;
export type KeepDays = (typeof KEEP_DAYS)[number];
/** Our suggested default. The client can change it. */
export const DEFAULT_KEEP_DAYS: KeepDays = 30;

export const SAMPLE_SCRIBE_VISITS: ScribeVisit[] = [{
  mrn: '10360',
  patient: 'Theodore Banks',
  lines: [
    { who: 'clinician', at: 2, text: 'Good morning, Theodore. What brings you in today?' },
    { who: 'patient', at: 6, text: 'Dr. Reed took out some polyps a few weeks ago, so I am here to follow up. I have felt fine since.' },
    { who: 'clinician', at: 14, text: 'Any bleeding or belly pain since the procedure?' },
    { who: 'patient', at: 18, text: 'A little blood the first day. Nothing after that, and no pain.' },
    { who: 'clinician', at: 25, text: 'And the heartburn?' },
    { who: 'patient', at: 28, text: 'Better with the pill. I still get it about twice a week, mostly after a late dinner.' },
    { who: 'clinician', at: 36, text: 'Which pill is that?' },
    { who: 'patient', at: 39, text: 'The ome... something. Twenty milligrams, every morning.' },
    { who: 'clinician', at: 46, text: 'Any trouble swallowing, vomiting or weight loss?' },
    { who: 'patient', at: 50, text: 'No, none of that.' },
    { who: 'gap', at: 53, text: 'Both speaking at once. 6 seconds were not clear.' },
    { who: 'clinician', at: 59, text: 'Let me feel your belly. It is soft. A little tender low on the right side. No, the left side.' },
    { who: 'patient', at: 68, text: 'Yes, just there, a bit.' },
    { who: 'clinician', at: 71, text: 'No lumps and no guarding.' },
    { who: 'clinician', at: 76, text: 'The lab says the polyps were benign, and Dr. Reed removed all of them. He advises a repeat colonoscopy in three years.' },
    { who: 'clinician', at: 85, text: 'Keep taking the same pill, and finish dinner three hours before bed.' },
    { who: 'patient', at: 91, text: 'Okay. Do I come back before then?' },
    { who: 'clinician', at: 94, text: 'Yes, in three months, so we can see how the heartburn is doing.' },
    { who: 'other', at: 99, text: 'He forgets the pill most weekends.' },
    { who: 'clinician', at: 103, text: 'Then take it every day, weekends too.' },
  ],
  sections: [
    { field: 'chief-complaint', title: 'Chief Complaint', sentences: [{ id: 'reason', text: 'Follow-up after polyp removal.', from: [1] }] },
    {
      field: 'history-of-present-illness', title: 'History of Present Illness',
      sentences: [
        { id: 'followup', text: 'Here to follow up after polyp removal a few weeks ago. Has felt fine since.', from: [1] },
        { id: 'blood', text: 'A little blood on the first day after the procedure, none since. No abdominal pain.', from: [2, 3] },
        { id: 'heartburn', text: 'Heartburn is better on medication, and still comes about twice a week, mostly after a late dinner.', from: [4, 5] },
        { id: 'pill', text: 'Takes omeprazole 20 mg every morning.', from: [6, 7], check: 'The name was not clear: it could be omeprazole or esomeprazole. Triage recorded omeprazole 20 mg, once daily.' },
        { id: 'weekend', text: 'Misses the medication most weekends, as reported by the person who came with the patient.', from: [18], check: 'Another person in the room said this, not the patient. Confirm it with the patient.' },
      ],
    },
    { field: 'review-of-systems', title: 'Review of Systems', sentences: [{ id: 'ros', text: 'No trouble swallowing, vomiting or weight loss.', from: [8, 9] }] },
    {
      field: 'physical-exam', title: 'Physical Exam',
      sentences: [
        { id: 'tender', text: 'Abdomen soft. Mild tenderness in the left lower abdomen.', from: [11, 12], check: 'You said right, then corrected it to left.' },
        { id: 'lumps', text: 'No masses and no guarding.', from: [13] },
      ],
    },
    {
      field: 'assessment', title: 'Assessment',
      sentences: [
        { id: 'polyps', text: 'Benign polyps, all removed. Repeat colonoscopy in three years.', from: [14] },
        { id: 'plan', text: 'Heartburn: continue the current medication. Finish dinner three hours before bed.', from: [15] },
        { id: 'return', text: 'Return in three months.', from: [17] },
      ],
    },
  ],
  toDo: [
    { id: 'recall', text: 'Set the recall for a colonoscopy in three years', from: [14] },
    { id: 'visit', text: 'Book the visit in three months', from: [17] },
  ],
  blank: ['Referring Physician(s)'],
}];
