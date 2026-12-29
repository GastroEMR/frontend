import type { DirectoryPatient, DocumentType, OcrExtract } from '../types';

/**
 * Fixed lists the referral screens still read: rejection reasons, the document
 * types the OCR review classifies, the OCR scrim's step line, and — for the
 * process-view tests — one sample extract and a few directory rows. Names
 * and numbers are invented. No real PHI.
 */

export const REJECTION_REASONS = [
  'Duplicate referral',
  'Not for this practice',
  'Incomplete clinical information',
  'Outside our scope of practice',
  'Patient not eligible — out of area',
  'Insurance not contracted',
  'Referred in error',
];

export const DOCUMENT_TYPES: DocumentType[] = [
  { id: 'demographics', label: 'Patient demographics' },
  { id: 'insurance', label: 'Insurance documents' },
  { id: 'history', label: 'Patient medical history' },
  { id: 'referral', label: 'Referral documents' },
  { id: 'id', label: 'Patient ID' },
  { id: 'other', label: 'Other' },
];

/** The OCR scrim's step line, in order. */
export const OCR_STEPS = [
  'Reading the fax pages.',
  'Extracting demographics, insurance and diagnosis codes.',
  'Matching against the patient directory.',
  'Classifying the attached documents.',
];

/**
 * What the machine read off the document, keyed by referral id.
 *
 * `confidence` is the point of this shape: a field the OCR is unsure about is
 * marked for the desk to check; flattening it away would make every field
 * equally suspicious, which in practice means none get checked.
 */
export const OCR_EXTRACTS: Record<string, OcrExtract> = {
  ri1: {
    match: 'exact',
    documents: ['demographics', 'insurance'],
    fields: {
      firstName: { value: 'Henna', confidence: 0.98 },
      middleName: { value: 'John', confidence: 0.71 },
      lastName: { value: 'West', confidence: 0.99 },
      dob: { value: '1992-09-14', confidence: 0.94 },
      gender: { value: 'Female', confidence: 0.88 },
      mrn: { value: 'EXT-44219', confidence: 0.91 },
      phone: { value: '569-822-4144', confidence: 0.86 },
      email: { value: 'hennawest@example.com', confidence: 0.62 },
      address1: { value: '8642 Yule Street', confidence: 0.93 },
      city: { value: 'Williston', confidence: 0.95 },
      state: { value: 'ND', confidence: 0.9 },
      zip: { value: '80007', confidence: 0.97 },
      insurer: { value: 'Northern Plains Health Plan', confidence: 0.89 },
      memberId: { value: 'NPH-4471-8820', confidence: 0.84 },
      reason: { value: 'Continuity of care — relocating patient', confidence: 0.79 },
      diagnosis: { value: 'D50.9 · R10.31', confidence: 0.82 },
    },
  },
};

/**
 * Patient-directory rows the duplicate check runs against. A subset of the
 * reference directory — the rows the match dialog can actually surface.
 */
export const PATIENT_DIRECTORY: DirectoryPatient[] = [
  { mrn: '326486', name: 'Henna West', dob: '02-20-1961', phone: '202-555-0188' },
  { mrn: '326480', name: 'Phoenix Baker', dob: '03-25-1962', phone: '512-555-9393' },
  { mrn: '326478', name: 'Lana Steiner', dob: '30-04-1963', phone: '303-555-8374' },
  { mrn: '326483', name: 'Demi Wilkinson', dob: '05-05-1964', phone: '718-555-2929' },
  { mrn: '326479', name: 'Candice Wu', dob: '10-06-1965', phone: '617-555-0385' },
  { mrn: '326477', name: 'Natali Craig', dob: '15-07-1966', phone: '949-555-7564' },
];
