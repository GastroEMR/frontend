import type { ComponentType } from 'react';
import type { SvgIconProps } from '@mui/material';
import type { PermissionRequirement } from '../../navbar/nav-items';
import type { VitalNoteKey } from '../types';
import AssignmentOutlinedIcon from '@mui/icons-material/AssignmentOutlined';
import AttachMoneyIcon from '@mui/icons-material/AttachMoney';
import CalendarTodayOutlinedIcon from '@mui/icons-material/CalendarTodayOutlined';
import CheckOutlinedIcon from '@mui/icons-material/CheckOutlined';
import DescriptionOutlinedIcon from '@mui/icons-material/DescriptionOutlined';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import ErrorOutlineIcon from '@mui/icons-material/ErrorOutline';
import FavoriteBorderIcon from '@mui/icons-material/FavoriteBorder';
import HistoryOutlinedIcon from '@mui/icons-material/HistoryOutlined';
import LayersOutlinedIcon from '@mui/icons-material/LayersOutlined';
import LocalPharmacyOutlinedIcon from '@mui/icons-material/LocalPharmacyOutlined';
import MedicalServicesOutlinedIcon from '@mui/icons-material/MedicalServicesOutlined';
import MedicationOutlinedIcon from '@mui/icons-material/MedicationOutlined';
import PersonOutlineOutlinedIcon from '@mui/icons-material/PersonOutlineOutlined';
import ScienceOutlinedIcon from '@mui/icons-material/ScienceOutlined';
import ShowChartIcon from '@mui/icons-material/ShowChart';
import type { PillTabOption } from '../../../components/common/pill-tabs/pill-tabs';
import type { PatientChipTone } from '../components/patient-add-components/patient-tone-chip';

export const BLANK = '—';

export type ChartSectionId =
  | 'profile'
  | 'clinical'
  | 'appointments'
  | 'visit-notes'
  | 'history'
  | 'diagnoses'
  | 'prescriptions'
  | 'medication'
  | 'allergies'
  | 'orders'
  | 'forms'
  | 'vitals'
  | 'tasks'
  | 'notes'
  | 'documents'
  | 'billing'
  | 'profile-clinical';

export const DEFAULT_CHART_SECTION: ChartSectionId = 'profile';

/**
 * Sidebar rows, in the design's order. The URL path names the section; a
 * section with no module behind it yet shows the "releasing soon" panel.
 * Insurance is a tab of the Profile module, not a row.
 *
 * `permission` is the chart code(s) the row needs — any one of them. The
 * sidebar hides a row the role lacks and the page shows "Access denied" in its
 * place for a typed URL; the API refuses the section's data either way.
 */
export const CHART_NAV: {
  id: ChartSectionId;
  label: string;
  Icon: ComponentType<SvgIconProps>;
  permission: PermissionRequirement;
}[] = [
  { id: 'profile', label: 'Profile', Icon: PersonOutlineOutlinedIcon, permission: 'chart.view_chart' },
  { id: 'clinical', label: 'Clinical', Icon: MedicalServicesOutlinedIcon, permission: 'chart.view_chart' },
  { id: 'appointments', label: 'Appointments', Icon: CalendarTodayOutlinedIcon, permission: 'chart.view_appointments_notes' },
  { id: 'visit-notes', label: 'Visit Notes', Icon: AssignmentOutlinedIcon, permission: 'chart.view_appointments_notes' },
  { id: 'history', label: 'History', Icon: HistoryOutlinedIcon, permission: 'chart.view_history' },
  { id: 'diagnoses', label: 'Diagnoses', Icon: FavoriteBorderIcon, permission: 'chart.view_diagnoses' },
  { id: 'prescriptions', label: 'Prescriptions', Icon: MedicationOutlinedIcon, permission: 'chart.view_prescriptions' },
  { id: 'medication', label: 'Medication', Icon: LocalPharmacyOutlinedIcon, permission: 'chart.view_medications' },
  { id: 'allergies', label: 'Allergies', Icon: ErrorOutlineIcon, permission: 'chart.view_allergies' },
  { id: 'orders', label: 'Orders', Icon: ScienceOutlinedIcon, permission: 'chart.view_orders' },
  { id: 'forms', label: 'Forms', Icon: DescriptionOutlinedIcon, permission: 'chart.view_forms' },
  { id: 'vitals', label: 'Vitals', Icon: ShowChartIcon, permission: 'chart.view_vitals' },
  { id: 'tasks', label: 'Tasks', Icon: CheckOutlinedIcon, permission: 'chart.view_tasks' },
  { id: 'notes', label: 'Notes', Icon: EditOutlinedIcon, permission: 'chart.view_chart' },
  { id: 'documents', label: 'Documents', Icon: LayersOutlinedIcon, permission: 'chart.view_documents' },
  { id: 'billing', label: 'Billing', Icon: AttachMoneyIcon, permission: 'chart.view_billing' },
];


export type ProfileTab = 'info' | 'insurance' | 'cards';

export const PROFILE_TABS: PillTabOption<ProfileTab>[] = [
  { value: 'info', label: 'Profile Info' },
  { value: 'insurance', label: 'Insurance Info' },
  { value: 'cards', label: 'Card Info' },
];

/** Active = the open procedure, Past = closed ones, During Procedure = all of them. */
export type MedicationTab = 'active' | 'past' | 'procedure';

export const MEDICATION_TABS: PillTabOption<MedicationTab>[] = [
  { value: 'active', label: 'Active' },
  { value: 'past', label: 'Past' },
  { value: 'procedure', label: 'During Procedure' },
];

export const ALERT_VISIBLE_AT = ['Scheduling', 'Check-In', 'Encounter', 'Billing'];

/** The six measurements a vitals row carries, in table order, with their note keys. */
export const VITAL_NOTE_FIELDS: [key: VitalNoteKey, label: string][] = [
  ['height', 'Height Note'],
  ['weight', 'Weight Note'],
  ['bmi', 'BMI Note'],
  ['bloodPressure', 'Blood Pressure Note'],
  ['pulse', 'Pulse Note'],
  ['temperature', 'Temperature Note'],
  ['respiratoryRate', 'Respiratory Rate Note'],
  ['pain', 'Pain Score Note'],
];

/** Plain strings as select items, value = label. */
export const toItems = (values: string[]) => values.map((value) => ({ value, label: value }));

/* ---- History ---- */

/** The tab is the path segment after `history`: `/patients/<uuid>/history/social`. */
export type HistoryTab = 'medical' | 'surgical' | 'social';

export const HISTORY_TABS: PillTabOption<HistoryTab>[] = [
  { value: 'medical', label: 'Past Medical History' },
  { value: 'surgical', label: 'Surgical History' },
  { value: 'social', label: 'Social History' },
];

export type ConditionStatus = 'Active' | 'Chronic' | 'Resolved';

export const CONDITION_STATUS_TONE: Record<ConditionStatus, PatientChipTone> = {
  Active: 'warning',
  Chronic: 'informative',
  Resolved: 'positive',
};

/** In `CONDITION_STATUS_TONE`'s order (Active, Chronic, Resolved); newest first within a status. Filtering is the API's (`?status=`). */
const STATUS_ORDER = Object.keys(CONDITION_STATUS_TONE);
export const byConditionStatus = <T extends { status: ConditionStatus; recordedDate: string }>(rows: readonly T[]): T[] =>
  [...rows].sort((a, b) => STATUS_ORDER.indexOf(a.status) - STATUS_ORDER.indexOf(b.status) || b.recordedDate.localeCompare(a.recordedDate));

export const SURGICAL_PROCEDURES = [
  // GI endoscopy and hepatology first: the practice's own procedures.
  'Colonoscopy', 'Colonoscopy with polypectomy', 'EGD / Upper endoscopy', 'Polypectomy', 'Flexible sigmoidoscopy', 'ERCP',
  'Endoscopic ultrasound (EUS)', 'Capsule endoscopy', 'Esophageal dilation', 'Esophageal variceal banding',
  'PEG tube placement', 'Liver biopsy', 'TIPS procedure', 'Liver transplant',
  'Appendectomy', 'Cholecystectomy, laparoscopic', 'Cholecystectomy, open', 'Colectomy, partial', 'Colectomy, total',
  'Small bowel resection', 'Gastrectomy, partial', 'Fundoplication / hiatal hernia repair', 'Hernia repair, inguinal',
  'Hernia repair, umbilical', 'Hemorrhoidectomy', 'Anal fistula repair', 'Bariatric surgery — gastric bypass',
  'Bariatric surgery — sleeve gastrectomy', 'Liver resection', 'Whipple procedure', 'Splenectomy', 'Cesarean section',
  'Hysterectomy', 'Tonsillectomy', 'Thyroidectomy', 'Cholangiography / ERCP with sphincterotomy',
  'Coronary artery bypass graft', 'Total hip replacement', 'Total knee replacement', 'Cataract surgery', 'Other',
];

export const SURGICAL_FACILITIES = [
  'GastroEMR ASC', 'GastroEMR Clinic — Main', 'Red River Infusion Center', 'Moorhead Annex',
  'Sanford Medical Center Fargo', 'Essentia Health — Fargo', 'Altru Hospital, Grand Forks', 'CHI St Alexius Health, Bismarck',
  'Lakeside Orthopedic Center', 'St Luke’s General', 'Other',
];

/** Social history questions, in table order, each with its answer choices. */
export const SOCIAL_QUESTIONS: Record<string, string[]> = {
  'Education Level': ['Less than high school', 'High school diploma or GED', 'Some college', 'Associate degree', 'Bachelor’s degree', 'Graduate degree', 'Still in progress'],
  'Financial Strain': ['Not hard at all','Not very hard', 'Somewhat hard', 'Hard','Very hard'],
  'Exposure to Violence': ['Never', 'Rarely', 'Sometimes', 'Fairly Often', 'Very Often','Frequently','Declined to answer'],
  'Tobacco Use': ['Never smoker', 'Former smoker', 'Current every day smoker', 'Current some day smoker', 'Smokeless tobacco', 'Unknown'],
  'Alcohol Use': ['Never', 'Monthly or less', '2–4 times a month', '2–3 times a week', '4 or more times a week'],
  'Physical Activity': ['None', '1–2 days a week', '3–4 days a week', '5 or more days a week'],
  Stress: ['Not at all', 'Only a little', 'Somewhat', 'Quite a bit', 'Very much'],
  'Sexual Orientation': ['Straight or heterosexual', 'Lesbian or gay', 'Bisexual', 'Something else', 'Don’t know', 'Choose not to disclose'],
  'Nutrition History': ['Regular diet', 'Diabetic diet', 'Low sodium diet', 'Vegetarian', 'Vegan', 'Other'],
  Caffeine: ['None', 'Occasionally', '1–2 cups a day', '3–4 cups a day', '5 or more cups a day'],
  Exercise: ['None', 'Occasionally', '1–2 times a week', '3–4 times a week', '5 or more times a week'],
};

/** Which social answers carry a quantity: packs and years for a smoker, drinks for any drinker. */
const SMOKER_RESPONSES = ['Former smoker', 'Current every day smoker', 'Current some day smoker'];
export const asksSmoking = (problemType: string, response: string) => problemType === 'Tobacco Use' && SMOKER_RESPONSES.includes(response);
export const asksDrinking = (problemType: string, response: string) => problemType === 'Alcohol Use' && !!response && response !== 'Never';

/* ---- Appointments ---- */

/** Past = ended or closed (completed / cancelled / no-show); upcoming = the rest. Both latest date first. */
export type AppointmentsTab = 'upcoming' | 'past';

/** Billing's tabs (KAN-728), in the path: `/patients/<uuid>/billing/claims`. */
export const BILLING_TABS = [
  { value: 'ledger', label: 'Ledger' },
  // Visit Payments is off: the Ledger now reads by appointment (one accordion per visit), which covers it.
  // { value: 'visit-payments', label: 'Visit Payments' },
  { value: 'invoices', label: 'Invoices' },
  { value: 'claims', label: 'Claims' },
  { value: 'payments', label: 'Patient Payment' },
  { value: 'estimates', label: 'Estimates' },
] as const;

export type BillingTab = (typeof BILLING_TABS)[number]['value'];

/* ---- Diagnoses ---- */

export const DIAGNOSIS_TYPES = ['Acute', 'Chronic'];

export type DiagnosisStatus = 'Active' | 'Historical';

export const DIAGNOSIS_STATUS_TONE: Record<DiagnosisStatus, PatientChipTone> = {
  Active: 'positive',
  Historical: 'neutral',
};

/* ---- Allergies ---- */

export const ALLERGY_TYPES = ['Drug', 'Food', 'Environmental', 'Other'];

export const ALLERGY_SEVERITY_TONE: Record<string, PatientChipTone> = {
  Mild: 'informative',
  Moderate: 'warning',
  Severe: 'negative',
};

export type AllergyStatus = 'Active' | 'Inactive';

export const ALLERGY_STATUS_TONE: Record<AllergyStatus, PatientChipTone> = {
  Active: 'positive',
  Inactive: 'negative',
};

export type NotesTab = 'notes' | 'alerts' | 'letters';

export const NOTES_TABS: PillTabOption<NotesTab>[] = [
  { value: 'notes', label: 'Notes' },
  { value: 'alerts', label: 'Alert Notes' },
  // Notes and letters recorded on the patient's encounters (KAN-2027).
  { value: 'letters', label: 'Encounter Letters' },
];

/* ---- Alert notes ---- */

export type AlertPriority = 'High' | 'Medium' | 'Low';

export const ALERT_PRIORITIES: AlertPriority[] = ['High', 'Medium', 'Low'];

export const PRIORITY_TONE: Record<AlertPriority, PatientChipTone> = {
  High: 'negative',
  Medium: 'warning',
  Low: 'informative',
};

/**
 * The lab order Test dropdown. There is no lab-test master in the API — each
 * ordered test stores its own name and description — so this list is the
 * common picks, and `OTHER_LAB_TEST` lets the user type one that isn't here.
 */
export const LAB_TEST_OPTIONS: { id: string; name: string; description: string }[] = [
  { id: 'cbc', name: 'CBC with Differential', description: 'Complete blood count with automated differential' },
  { id: 'cmp', name: 'Comprehensive Metabolic Panel', description: 'CMP — 14 analytes' },
  { id: 'lipid', name: 'Lipid Panel', description: 'Total cholesterol, HDL, LDL, triglycerides' },
  { id: 'a1c', name: 'Hemoglobin A1c', description: 'Glycated hemoglobin' },
  { id: 'tsh', name: 'TSH', description: 'Thyroid stimulating hormone' },
  { id: 'ua', name: 'Urinalysis', description: 'Complete urinalysis with microscopy' },
  { id: 'fbbt', name: 'Full Body Blood Test', description: 'Blood chemistry panel' },
  { id: 'online-nct', name: 'Online NCT', description: 'At-home colon cancer screening kit' },
  { id: 'in-person-nct', name: 'In-Person NCT', description: 'Faecal immunochemical test, collected in clinic' },
];

export const OTHER_LAB_TEST = 'other';
