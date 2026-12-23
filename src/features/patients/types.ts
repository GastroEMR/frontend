import type { LabResultRow } from './hooks/use-patient-lab-results';
import type { AlertPriority, AllergyStatus, ConditionStatus, DiagnosisStatus } from './constants/patient-chart-constants';

/** Shapes for the Patients feature. */

/** A person the desk may ring (emergency) and/or tell things (HIPAA). */
export interface SupportPerson {
  id: string;
  firstName: string;
  lastName: string;
  relationship: string;
  phone: string;
  email: string;
  /** The two permissions are independent — "both" is both flags set. */
  emergency: boolean;
  hipaa: boolean;
}

/** A provider attached to the record; Role tells PCP and referrer apart. */
export interface PatientProviderEntry {
  id: string;
  /** Catalogue provider uuid, or null for an "Other" (typed-in) provider. */
  providerUuid: string | null;
  name: string;
  role: string;
  specialty: string;
  institution: string;
  phone: string;
  email: string;
  status: string;
}

export interface PatientPharmacyEntry {
  id: string;
  name: string;
  type: string;
  address: string;
  phone: string;
  /** DrFirst RCopia pharmacy identifier, for e-prescribing. */
  rcopiaId: string;
}

/** One row of the clinician catalogue the provider picker chooses from. */
export interface Clinician {
  id: string;
  name: string;
  specialty: string;
  institution: string;
  phone: string;
  email: string;
}

/** One row of the pharmacy directory the picker filters. */
export interface PharmacyRecord {
  id: string;
  /** DrFirst RCopia pharmacy identifier, for e-prescribing. */
  rcopiaId: string;
  name: string;
  type: string;
  address: string;
  city: string;
  phone: string;
  status: 'Active' | 'Inactive';
}

/* ---- Patients directory (list screen) ---- */

export type PatientStatus = 'Active' | 'Inactive' | 'Archived';

/** Portal Access — the second status, beside the chart's: the API's `portal_status`. */
export type PortalAccess = 'Active' | 'Invited' | 'Not Invited' | 'No Email';

/** One directory row, as the API sends it. Dates are ISO (YYYY-MM-DD). */
export interface Patient {
  /** The API's uuid. */
  id: string;
  mrn: string;
  firstName: string;
  lastName: string;
  /** Bucket URL of the photo, '' when none — read through the API's avatar route, not directly. */
  avatarUrl: string;
  /** Birth-sex initial for the name cell — 'F', 'M', 'U', or '' when unknown. */
  sex: string;
  /** Raw ISO from the API — `formatDate` turns it into MM-DD-YYYY at render. */
  dob: string;
  phone: string;
  /** No appointments app yet, so always null. */
  lastAppointment: string | null;
  hasInsurance: boolean;
  /** The Insurance cell: primary payer's name, 'Self Pay', or '-' when insured with no policy on file. */
  insurance: string;
  /** The chip beside the payer: `active`, `not_verified`, `not_contracted` or `self_pay`. */
  coverageStatus: string;
  status: PatientStatus;
  /** Portal invite sent, no password yet. */
  invitePending: boolean;
  /** The Portal Access column. */
  portal: PortalAccess;
}

/* ---- Patient detail (`GET /api/patients/<uuid>/`) — relation rows the SDK types loosely ---- */

/** One policy as the detail endpoint returns it — labels and ISO dates. */
export interface ApiPolicy {
  uuid: string;
  payer_uuid: string | null; payer_name: string; payer_type: string;
  /** "Other" payer — not in the master; `payer_name` already reads it. */
  other_payer_id: string; other_payer_name: string;
  coverage_order: string; member_id: string; group_number: string;
  effective_start: string | null; effective_end: string | null;
  relationship_to_insured: string; relationship_other: string;
  subscriber_first_name: string; subscriber_last_name: string;
  subscriber_dob: string | null; subscriber_sex: string; subscriber_same_address: boolean;
  subscriber_line1: string; subscriber_line2: string; subscriber_city: string;
  subscriber_state: string; subscriber_zip: string;
  /** Photographs of the card, uploaded from the portal; blank until then. */
  card_front_url?: string; card_back_url?: string;
}

export interface ApiProviderLink {
  provider_uuid: string; name: string; email: string; phone: string;
  specialty: string; status: string; role: string;
}

export interface ApiPharmacyLink {
  pharmacy_uuid: string; name: string; pharmacy_type: string;
  phone: string; address: string; rcopia_id?: string; is_preferred?: boolean;
}

export interface ApiSupportPerson {
  first_name: string; last_name: string; relationship: string; phone: string;
  email: string; is_emergency_contact: boolean; is_hipaa_approved: boolean;
}

/**
 * The guarantor as the detail endpoint returns it — relationship as its display
 * label and the address nested, so a retrieve → prefill → resubmit round-trip
 * is lossless. Null on a chart that has none, which is every adult.
 */
export interface ApiGuarantor {
  uuid: string;
  relationship: string;
  first_name: string; middle_name: string; last_name: string; suffix: string;
  dob: string | null; gender: string; ssn: string;
  cell_phone: string; home_phone: string; work_phone: string; email: string;
  address: {
    line1: string; line2: string; city: string;
    state: string; zip: string; country: string;
  } | null;
  comments: string;
}

export interface PatientDetailRelations {
  pharmacies?: ApiPharmacyLink[];
  providers?: ApiProviderLink[];
  support_persons?: ApiSupportPerson[];
  insurances?: ApiPolicy[];
  guarantor?: ApiGuarantor | null;
  last_signed?: { name: string; signed_at: string } | null;
}

/** Filter-panel state. Badge count and the panel read/write the same object. */
export interface PatientFilters {
  statuses: PatientStatus[];
  insurance: ('Insured' | 'Self-pay')[];
  /** Payer uuids — only sent while Insured is the insurance pick. */
  payers: string[];
  /** Where the primary policy stands — the design's Coverage filter (`coverage_status`). */
  coverage: ('Active' | 'Not verified' | 'Not contracted' | 'Self-pay')[];
  portal: PortalAccess[];
  /** ISO `YYYY-MM-DD` bounds on the last completed appointment, or ''. */
  lastAppointmentFrom: string;
  lastAppointmentTo: string;
  name: string;
  mrn: string;
  /** ISO `YYYY-MM-DD`, or '' — the wire shape, never the display one. */
  dob: string;
}

export type PatientSortKey =
  | 'mrn' | 'name' | 'dob' | 'phone' | 'lastAppointment' | 'insurance' | 'status';
export type SortDirection = 'asc' | 'desc';
export interface PatientSortState {
  key: PatientSortKey;
  direction: SortDirection;
}

/* ---- Patient chart ---- */

export interface ChartProvider {
  uuid: string;
  name: string;
  role: string;
  specialty: string;
  phone: string;
  email: string;
  status: string;
}

export interface ChartPharmacy {
  uuid: string;
  name: string;
  type: string;
  phone: string;
  address: string;
  isPreferred: boolean;
}

export interface ChartSupportPerson {
  name: string;
  relationship: string;
  phone: string;
  email: string;
  isEmergency: boolean;
  isHipaa: boolean;
}

export interface ChartInsurance {
  uuid: string;
  coverageOrder: string;
  payerName: string;
  /** "Other" insurer's typed Payer ID; '' for a master payer. */
  otherPayerId: string;
  /** The payer's type ("Commercial", "Medicare") — the plan line on the card. */
  payerType: string;
  memberId: string;
  groupNumber: string;
  /** "start – end", "start – Present", or —. */
  dateRange: string;
  relationship: string;
  subscriberName: string;
  subscriberDob: string;
  subscriberSex: string;
  /** "Same as patient" or the joined address line. */
  subscriberAddress: string;
  cardFrontUrl: string;
  cardBackUrl: string;
}

/** Everything the chart renders, pre-formatted: blanks are already `—`. */
export interface ChartPatient {
  uuid: string;
  /** The patient's account — who chat's Message patient opens a thread with. */
  userUuid: string;
  mrn: string;
  firstName: string;
  lastName: string;
  fullName: string;
  status: PatientStatus;
  /** Not Active: every chart action is disabled except "Activate User". */
  locked: boolean;
  /** The portal invite's recipient has never set a password — "Resend" applies. */
  invitePending: boolean;
  /** Formatted date of the latest completed appointment, or `BLANK`. */
  lastVisit: string;
  /** Name of the provider who signed the newest encounter note (visit note / procedure report), or `BLANK`. */
  lastSigned: string;
  /** What open invoices still ask for (debit) and any unapplied credit, formatted; null when the role may not see it. */
  balance: { debit: string; credit: string | null; creditAmount: number } | null;
  inCollections: boolean;
  /** Portal Access; `Inactive` whenever the chart is not Active (its login is shut). */
  portal: PortalAccess | 'Inactive';
  age: number | null;
  isMinor: boolean;
  dobLabel: string;
  /** Date of birth, ISO; '' when unknown. */
  born: string;
  /** The stored photo's URL — read through the API's avatar route, not directly. */
  avatarUrl: string;
  birthSex: string;
  genderIdentity: string;
  pronouns: string;
  language: string;
  mobilePhone: string;
  /** Why there is no mobile phone ("Skip & add note"); blank when there is one. */
  mobileNote: string;
  homePhone: string;
  workPhone: string;
  email: string;
  /** Why there is no email ("Skip & add note"); blank when there is one. */
  emailNote: string;
  contactPreference: string;
  preferredLab: string;
  address: string;
  ssnMasked: string;
  preferredName: string;
  previousName: string;
  patientType: string;
  nationality: string;
  race: string;
  ethnicity: string;
  tribalAffiliation: string;
  maritalStatus: string;
  sexualOrientation: string;
  sexForClinicalUse: string;
  registeredOn: string;
  sharing: {
    privacyPolicy: string;
    protectData: string;
    medicationHistory: string;
    cahps: string;
    residesInNursingHome: string;
    incarcerated: string;
    declinesReminders: string;
    excludedFromReports: string;
  };
  providers: ChartProvider[];
  primaryProvider: ChartProvider | null;
  pharmacies: ChartPharmacy[];
  supportPersons: ChartSupportPerson[];
  insurances: ChartInsurance[];
  /** Null on a chart without one — every adult. */
  guarantor: ChartGuarantor | null;
}

export interface ChartGuarantor {
  name: string;
  relationship: string;
  dob: string;
  phone: string;
  email: string;
  address: string;
}

/* ---- Chart: vitals and notes (display rows, pre-formatted) ---- */

export interface VitalRow {
  uuid: string;
  /** Wire values, for prefilling the edit form. */
  recordedOn: string;
  recordedTime: string;
  date: string;
  time: string;
  height: string;
  weight: string;
  bmi: string;
  bloodPressure: string;
  pulse: string;
  /** Taken at triage (KAN-1909); the chart's form does not ask for them. */
  temperature: string;
  respiratoryRate: string;
  pain: string;
  notes: Record<VitalNoteKey, string>;
  createdBy: string;
}

export type VitalNoteKey = 'height' | 'weight' | 'bmi' | 'bloodPressure' | 'pulse' | 'temperature' | 'respiratoryRate' | 'pain';

export interface NoteRow {
  uuid: string;
  text: string;
  author: string;
  date: string;
}

export interface AlertNoteRow extends NoteRow {
  visibleAt: string;
  priority: AlertPriority;
  isActive: boolean;
  inactiveReason: string;
}

/* ---- Chart: documents ---- */

export type DocumentSortKey = 'name' | 'type' | 'date';

export interface DocumentSortState {
  key: DocumentSortKey;
  direction: SortDirection;
}

/* ---- Chart: payment cards ---- */

export interface PaymentCardRow {
  uuid: string;
  brand: string;
  last4: string;
  /** `•••• •••• •••• 4242` — the only form the number is ever shown in. */
  maskedNumber: string;
  /** `09-2027`. */
  expiry: string;
  cardholderName: string;
  status: string;
  billingZip: string;
  nickname: string;
  isDefault: boolean;
  /** `Inactive` cards are kept for the record but no longer offered. */
  isActive: boolean;
  isExpired: boolean;
  addedOn: string;
  addedBy: string;
}

/* ---- History ---- */

export interface MedicalHistoryRow {
  uuid: string;
  condition: string;
  status: ConditionStatus;
  /** ISO dates; blank when unknown. */
  onsetDate: string;
  /** Set only while the status is Resolved. */
  resolvedDate: string;
  recordedDate: string;
  recordedBy: string;
  note: string;
}

export interface SurgicalHistoryRow {
  uuid: string;
  procedure: string;
  date: string;
  surgeon: string;
  facility: string;
  recordedDate: string;
  recordedBy: string;
  note: string;
}

/** An answer to one question in `SOCIAL_QUESTIONS`; a question may be answered more than once. */
export interface SocialHistoryRow {
  uuid: string;
  problemType: string;
  response: string;
  detail: string;
  /** Form-ready quantities, '' when not recorded. */
  packsPerDay: string;
  yearsSmoked: string;
  drinksPerWeek: string;
  /** e.g. "1.5 packs/day · 20 years (30 pack-years)" or "6 drinks/week"; '' when none. */
  quantity: string;
  recordedDate: string;
  recordedBy: string;
}

/** One diagnosis on the chart: an ICD-10 code from the coding master. */
export interface DiagnosisRow {
  uuid: string;
  /** The coding master row's uuid, and what it reads as. */
  icdUuid: string;
  code: string;
  description: string;
  type: string;
  /** ISO dates; blank when unknown. */
  onsetDate: string;
  recordedDate: string;
  resolveDate: string;
  status: DiagnosisStatus;
  note: string;
}

export interface LabResult {
  category: string;
  result: string;
  range: string;
  /** Outside the normal range — drawn in red. */
  abnormal?: boolean;
}

/** What the lab sent back. The API stores no results yet, so every test reads `null`. */
export interface LabReport {
  sample: string;
  panel: string;
  requestingDoctor: string;
  clinic: string;
  conditions: string;
  collectionDate: string;
  receivedDate: string;
  reportDate: string;
  results: LabResult[];
}

export interface LabOrderIcd {
  uuid: string;
  code: string;
  description: string;
}

export interface LabOrderTest {
  uuid: string;
  name: string;
  description: string;
  icds: LabOrderIcd[];
  lab: string;
  report: LabReport | null;
}

/** One named order holding one or more tests. */
export interface LabOrder {
  uuid: string;
  name: string;
  appointmentUuid: string;
  /** Who placed it — the API's `created_by_name`. */
  orderedBy: string;
  instructions: string;
  recordedDate: string;
  /** `HH:mm`, what the time picker holds. */
  recordedTime: string;
  tests: LabOrderTest[];
  /** Uploaded results, newest first; empty until one is uploaded. */
  results: LabResultRow[];
  /** A result uploaded without an order, listed among the orders: no tests, no edit / delete. */
  standalone?: boolean;
}

/** A dose given in one of the patient's procedures (chart Medication tab). */
export interface MedicationRow {
  uuid: string;
  name: string;
  dose: string;
  route: string;
  /** The inventory drug's category; blank for a typed name. */
  category: string;
  isReversal: boolean;
  /** ISO date of the procedure, `HH:mm:ss` the dose was given. */
  givenOn: string;
  givenAt: string;
  givenBy: string;
  procedure: string;
  location: string;
  encounterStatus: string;
  /** Typed on the chart (`chart.edit_medications`) — the only rows the tab may edit or remove. */
  isChartEntry: boolean;
  frequency: string;
  note: string;
}

export interface AllergyRow {
  uuid: string;
  allergen: string;
  type: string;
  severity: string;
  reaction: string;
  status: AllergyStatus;
  /** ISO dates; blank when unknown. */
  onsetDate: string;
  recordedDate: string;
  note: string;
}
