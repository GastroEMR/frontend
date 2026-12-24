import type { DirectoryPatient, Lead, LeadStatus } from '../types';

/**
 * Leads display metadata + the (still mock) duplicate-check directory.
 *
 * The inbox itself now comes from `GET /api/leads/` (see
 * `hooks/use-leads-table.ts`); what remains here is presentation metadata and
 * the patient-directory scoring, which stays local until a patient-search
 * endpoint exists. Names, numbers, MRNs and emails are invented. No real PHI.
 */

/** Label + chip tone per status. `open` is what the pager's suffix counts. */
export const LEAD_STATUS_META: Record<
  LeadStatus,
  { label: string; tone: 'informative' | 'warning' | 'positive' | 'negative'; open: boolean }
> = {
  new: { label: 'New', tone: 'informative', open: true },
  draft: { label: 'Draft', tone: 'warning', open: true },
  converted: { label: 'Converted', tone: 'positive', open: false },
  rejected: { label: 'Rejected', tone: 'negative', open: false },
};

/** Where a lead can come from. The agents' channels are designs on the dummy data. */
export const LEAD_SOURCES = import.meta.env.VITE_USE_DUMMY_DATA === 'true' ? ['Website', 'QR card', 'Referral link', 'Voicemail'] : ['Website'];

/**
 * Chosen, not typed: "why was this person turned away" has to be answerable
 * from a report later, which free text cannot be. Mirrors the backend's
 * `LeadRejectionReason` values verbatim — edits must touch both repos.
 */
export const REJECTION_REASONS = [
  'Duplicate submission',
  'Test or spam submission',
  'Outside our catchment area',
  'Service not offered by this practice',
  'Could not contact the patient',
  'Patient no longer wants an appointment',
  'Other',
];

/** What the website form collects; a blank one gets a warning in the details. */
const REQUIRED_FIELDS: { key: 'firstName' | 'lastName' | 'dob' | 'phone' | 'email'; label: string }[] = [
  { key: 'firstName', label: 'First name' },
  { key: 'lastName', label: 'Last name' },
  { key: 'dob', label: 'Date of birth' },
  { key: 'phone', label: 'Phone' },
  { key: 'email', label: 'Email' },
];

export function fullName(lead: Lead): string {
  return `${lead.firstName} ${lead.lastName}`.trim();
}

/** Labels of required website fields the submission left empty. */
export function missingFields(lead: Lead): string[] {
  return REQUIRED_FIELDS.filter(({ key }) => !(lead[key] ?? '').trim()).map(
    ({ label }) => label,
  );
}

/** Lower-cased alphanumerics only, so "(701) 555-0142" matches "7015550142". */
const normalize = (value: string | null | undefined) =>
  (value ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');

/**
 * Patients this lead might already be. Scored rather than exact-matched — a
 * returning patient rarely types everything the way their chart has it:
 * name +2, DOB +2, phone +1, email +1; 3+ counts as a match. Strongest first,
 * capped at three so the dialog stays a decision, not a search result.
 */
export function findDuplicates(lead: Lead, directory: DirectoryPatient[]): DirectoryPatient[] {
  const name = normalize(fullName(lead));
  const dob = normalize(lead.dob);
  const phone = normalize(lead.phone);
  const email = normalize(lead.email);

  return directory
    .map((patient) => {
      let score = 0;
      if (name && normalize(patient.name) === name) score += 2;
      if (dob && normalize(patient.dob) === dob) score += 2;
      if (phone && normalize(patient.phone) === phone) score += 1;
      if (email && normalize(patient.email) === email) score += 1;
      return { patient, score };
    })
    .filter(({ score }) => score >= 3)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .map(({ patient }) => patient);
}

/** The chart roster the duplicate check runs against — mock until a patient-search endpoint exists. */
export const PATIENT_DIRECTORY: DirectoryPatient[] = [
  { mrn: '100009', name: 'Maya Lindqvist', dob: '1978-04-11', phone: '(701) 555-1180', email: 'maya.lindqvist@example.com' },
  { mrn: '100002', name: 'Yusuf Demir', dob: '1953-12-04', phone: '(701) 555-1172', email: 'yusuf.demir@example.com' },
  { mrn: '100001', name: 'Elias Fontaine', dob: '1985-09-27', phone: '(701) 555-1171', email: 'elias.fontaine@example.com' },
  { mrn: '100000', name: 'Grace Abbott', dob: '1962-05-18', phone: '(701) 555-1170', email: 'grace.abbott@example.com' },
  { mrn: '326486', name: 'Henna West', dob: '1961-02-20', phone: '(202) 555-0188', email: 'hennawest@outlook.com' },
  { mrn: '318204', name: 'John Carver', dob: '1985-05-12', phone: '(701) 555-0142', email: 'john.carver@email.com' },
  { mrn: '320917', name: 'Maria Delgado', dob: '1978-11-03', phone: '(701) 555-0173', email: 'maria.delgado@gmail.com' },
  { mrn: '311650', name: 'Robert Ellison', dob: '1954-07-29', phone: '(701) 555-0119', email: 'r.ellison@outlook.com' },
  { mrn: '324772', name: 'Priya Raman', dob: '1990-03-16', phone: '(612) 555-0147', email: 'priya.raman@yahoo.com' },
  { mrn: '315388', name: 'Walter Nguyen', dob: '1948-12-05', phone: '(701) 555-0195', email: 'walter.nguyen@gmail.com' },
  { mrn: '322041', name: 'Dana Whitfield', dob: '1969-09-22', phone: '(218) 555-0126', email: 'dana.whitfield@icloud.com' },
  { mrn: '327519', name: 'Samuel Ortiz', dob: '1982-01-30', phone: '(701) 555-0164', email: 'samuel.ortiz@email.com' },
];
