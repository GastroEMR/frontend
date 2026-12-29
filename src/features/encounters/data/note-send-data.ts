/**
 * Sending a signed note, or a prescription written at the visit, from the note itself. A design: the same sample
 * receivers and prescriptions for every visit, and nothing is sent.
 */

/** Someone the practice already has a fax number or an email for. */
export interface SendReceiver {
  id: string;
  name: string;
  role: 'Referring clinician' | 'Primary care' | 'Pharmacy';
  fax: string;
  email?: string;
}

export const SAMPLE_RECEIVERS: SendReceiver[] = [
  { id: 'referrer', name: 'Dr. Helen Marsh, Lakeside Family Medicine', role: 'Referring clinician', fax: '(555) 555-0510', email: 'referrals@lakeside.example' },
  { id: 'pcp', name: 'Dr. Aaron Cole, Hillcrest Primary Care', role: 'Primary care', fax: '(555) 555-0521' },
  { id: 'pharmacy', name: 'Demo Corner Pharmacy', role: 'Pharmacy', fax: '(555) 555-0190' },
];

export interface VisitPrescription {
  id: string;
  /** Medicine, strength and form. */
  name: string;
  sig: string;
  quantity: string;
  refills: number;
  /** A controlled substance never goes by fax from this screen. */
  controlled?: string;
}

export const SAMPLE_PRESCRIPTIONS: VisitPrescription[] = [
  { id: 'omeprazole', name: 'Omeprazole 20 mg capsule', sig: 'Take 1 capsule by mouth once daily before breakfast', quantity: '30 capsules', refills: 2 },
  { id: 'prep', name: 'Polyethylene glycol bowel prep kit', sig: 'Use as directed before the colonoscopy', quantity: '1 kit', refills: 0 },
  { id: 'diphenoxylate', name: 'Diphenoxylate and atropine 2.5 mg tablet', sig: 'Take 1 tablet by mouth up to 4 times daily as needed', quantity: '20 tablets', refills: 0, controlled: 'Schedule V' },
];
