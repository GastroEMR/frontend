/**
 * Sample documents for the print previews.
 *
 * The configurations themselves used to live here too — fifty-three seeded
 * letterheads standing in for an endpoint. They are served by
 * `/api/settings/practice/print-configurations/` now, so the seeds are gone and
 * what is left is preview fixtures: the documents a letterhead is judged over,
 * which are not data and never had an endpoint to come from.
 */

/* ---------------------------- Sample documents --------------------------- */

/** One labelled block in a sample document. */
export interface SampleField {
  label: string;
  value: string;
}

export interface SampleDocument {
  id: string;
  label: string;
  /** The heading printed under the letterhead. */
  title: string;
  fields: SampleField[];
}

/**
 * What the preview prints under the header.
 *
 * Real documents rather than lorem: the point of a letterhead preview is
 * whether the header sits correctly above the thing it will actually head, and
 * a block of filler text answers that much less well than a prescription does.
 */
export const SAMPLE_DOCUMENTS: SampleDocument[] = [
  {
    id: 'clinical-note',
    label: 'Clinical Note',
    title: 'Clinical Note',
    fields: [
      { label: 'Encounter', value: 'Surveillance colonoscopy · 23 Oct 2025' },
      {
        label: 'Assessment',
        value: 'Two sessile polyps removed from sigmoid colon; histology pending.',
      },
      { label: 'Plan', value: 'Repeat surveillance in 3 years. Continue current therapy.' },
      { label: 'Signed', value: 'Dr. Amara Mensah, MD FACG' },
    ],
  },
  {
    id: 'prescription',
    label: 'Prescription',
    title: 'Prescription',
    fields: [
      { label: 'Patient', value: 'Henna West · MRN 326486 · DOB 20 Feb 1961' },
      { label: 'Prescribed', value: 'Mesalamine 800 mg — 1 tablet orally three times daily' },
      { label: 'Quantity', value: '90 tablets · 2 refills' },
      { label: 'Prescriber', value: 'Dr. Amara Mensah, MD FACG' },
    ],
  },
  {
    id: 'referral',
    label: 'Referral',
    title: 'Referral',
    fields: [
      { label: 'Patient', value: 'Henna West · MRN 326486' },
      { label: 'Referred to', value: 'Lakeside Hepatology Clinic — Dr. Noah Thompson' },
      { label: 'Reason', value: 'Persistently raised transaminases, query autoimmune hepatitis.' },
      { label: 'Urgency', value: 'Routine — within 6 weeks' },
    ],
  },
  {
    id: 'statement',
    label: 'Billing Statement',
    title: 'Statement of Account',
    fields: [
      { label: 'Account', value: 'Henna West · Account 44-208913' },
      { label: 'Period', value: '01 Sep 2025 – 30 Sep 2025' },
      { label: 'Charges', value: 'Colonoscopy with biopsy (45380) — $1,240.00' },
      { label: 'Balance due', value: '$186.40 after insurance' },
    ],
  },
  {
    id: 'receipt',
    label: 'Receipt',
    title: 'Payment Receipt',
    fields: [
      { label: 'Received from', value: 'Henna West' },
      { label: 'Amount', value: '$186.40' },
      { label: 'Method', value: 'Visa ending 4471' },
      { label: 'Received', value: '02 Oct 2025 at 11:04 AM' },
    ],
  },
];
