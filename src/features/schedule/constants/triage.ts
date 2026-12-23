/**
 * The triage pass (design `screens/scheduler.html` → Triage drawer): what a
 * nurse records on a checked-in Clinical visit before the provider's encounter.
 *
 * UI only for now — nothing here reaches the API. The draft lives in the
 * drawer's state and is handed back to the caller on Save as Draft / Complete
 * Triage; the backend that stores it comes next.
 */

/** One reading on the Check Vitals grid. */
export interface TriageVitalField {
  key: keyof TriageVitals;
  label: string;
  /** How the reading is named in the drawer's flowsheet summary. */
  short: string;
  unit: string;
  placeholder: string;
  /** Derived from other fields rather than typed — only BMI is. */
  computed?: boolean;
}

export interface TriageVitals {
  bp: string;
  heartRate: string;
  temperature: string;
  respRate: string;
  weight: string;
  height: string;
  bmi: string;
}

export interface TriageMedication {
  /** The catalogue row it was picked from; null for a drug typed under "Other". */
  medication: string | null;
  name: string;
  dose: string;
  frequency: string;
}

export interface TriageDraft {
  vitals: TriageVitals;
  /** '' until a step is pressed — "no pain" and "not asked" are different findings. */
  pain: string;
  medications: TriageMedication[];
  note: string;
}

/** The readings the Check Vitals window asks for, in the order it prints them.
 *  Pain is not one of them — it is a ramp on the drawer, always on screen. */
export const TRIAGE_VITALS_FIELDS: TriageVitalField[] = [
  { key: 'bp', label: 'Blood Pressure', short: 'BP', unit: 'mmHg', placeholder: '120/80' },
  { key: 'heartRate', label: 'Heart Rate', short: 'HR', unit: 'bpm', placeholder: '72' },
  { key: 'temperature', label: 'Temperature', short: 'Temp', unit: '°F', placeholder: '98.6' },
  { key: 'respRate', label: 'Respiratory Rate', short: 'Resp', unit: 'bpm', placeholder: '16' },
  // The chart's units (lb / in), so triage, the chart and the note show one set of numbers (KAN-1908).
  { key: 'weight', label: 'Weight', short: 'Wt', unit: 'lb', placeholder: '154' },
  { key: 'height', label: 'Height', short: 'Ht', unit: 'in', placeholder: '67' },
  { key: 'bmi', label: 'Body Mass Index', short: 'BMI', unit: 'kg/m²', placeholder: '—', computed: true },
];

export const PAIN_UNIT = '0-10';

/** The row that turns a picker into a text box — a list of twelve cannot be
 *  every answer, and half a sachet twice a week is a real prescription. */
export const TRIAGE_OTHER = '__other__';

/** How much, in the forms a dose is actually counted in. Broad on purpose:
 *  ponytail: one list for every drug, per-drug ladders when the catalogue's
 *  dispensing unit is wired in. */
export const TRIAGE_DOSES = [
  'Half a tablet', '1 tablet', '2 tablets', '1 capsule', '2 capsules',
  '5 mL', '10 mL', '1 injection', '1 puff', '1 sachet',
];

/** How often, in the words a sig is written in — so "BD", "bd", "2x day" and
 *  "Twice daily" stop being four ways of recording one fact. */
export const TRIAGE_FREQUENCIES = [
  'Once daily', 'Twice daily', 'Three times daily', 'Four times daily',
  'Every morning', 'At bedtime', 'Every other day', 'Once weekly',
  'Twice weekly', 'Every other week', 'Once monthly', 'As needed',
];

export type PainTone = 'none' | 'mild' | 'moderate' | 'severe';

/** What each stretch of the scale is called, read with the first `max` a score
 *  fits under. `tone` is coarser than `word`: 10 is "Worst possible" but wears
 *  the same red as 7–9. */
const PAIN_BANDS: { max: number; tone: PainTone; word: string }[] = [
  { max: 0, tone: 'none', word: 'No pain' },
  { max: 3, tone: 'mild', word: 'Mild' },
  { max: 6, tone: 'moderate', word: 'Moderate' },
  { max: 9, tone: 'severe', word: 'Severe' },
  { max: 10, tone: 'severe', word: 'Worst possible' },
];

export const painBand = (score: number) => PAIN_BANDS.find((band) => score <= band.max) ?? PAIN_BANDS[0];

export const emptyTriageVitals = (): TriageVitals => ({
  bp: '', heartRate: '', temperature: '', respRate: '', weight: '', height: '', bmi: '',
});

export const emptyTriageDraft = (): TriageDraft => ({
  vitals: emptyTriageVitals(), pain: '', medications: [], note: '',
});

/* --- The chart row a pass writes ------------------------------------------
   The observations are stored on `patient_vitals`, the same table the chart
   edits, so the note, the chart and the pass read one set of numbers — in
   the chart's own units, pounds and inches, so nothing is converted. */

const num = (value: string) => {
  const parsed = Number(value.trim());
  return value.trim() === '' || Number.isNaN(parsed) ? null : parsed;
};
const oneDp = (value: number | null) => (value === null ? null : value.toFixed(1));
/** As typed when it was a whole or one-place number: 170, not 170.0 (KAN-1816). */
const asTyped = (value: number) => String(Number(value.toFixed(1)));

/** The readings a set actually holds, in grid order — a blank column is a
 *  question about whether the value is missing or the field unused. */
export const takenVitals = (vitals: TriageVitals) =>
  TRIAGE_VITALS_FIELDS.filter((field) => vitals[field.key].trim() !== '');


/** The window's answers as the chart's columns — null for anything not taken,
 *  so a cleared box clears the column. `null` overall when nothing was. */
export function toVitalBody(draft: Pick<TriageDraft, 'vitals' | 'pain'>) {
  const { vitals, pain } = draft;
  const body = {
    blood_pressure: vitals.bp.trim(),
    pulse: num(vitals.heartRate),
    temperature: oneDp(num(vitals.temperature)),
    respiratory_rate: num(vitals.respRate),
    weight_lb: oneDp(num(vitals.weight)),
    height_in: oneDp(num(vitals.height)),
    bmi: oneDp(num(vitals.bmi)),
    pain_score: pain === '' ? null : Number(pain),
  };
  const taken = Object.values(body).some((value) => value !== null && value !== '');
  return taken ? body : null;
}

/** A saved chart row back into the window. */
export function fromVitalRow(row?: {
  blood_pressure?: string; pulse?: number | null; temperature?: string | null;
  respiratory_rate?: number | null; weight_lb?: string | null; height_in?: string | null;
  bmi?: string | null; pain_score?: number | null;
}): Pick<TriageDraft, 'vitals' | 'pain'> {
  if (!row) return { vitals: emptyTriageVitals(), pain: '' };
  const text = (value: number | string | null | undefined) =>
    value === null || value === undefined || value === '' ? '' : String(value);
  return {
    vitals: {
      bp: row.blood_pressure ?? '',
      heartRate: text(row.pulse),
      temperature: text(row.temperature),
      respRate: text(row.respiratory_rate),
      weight: row.weight_lb == null ? '' : asTyped(Number(row.weight_lb)),
      height: row.height_in == null ? '' : asTyped(Number(row.height_in)),
      bmi: text(row.bmi),
      pain_score: undefined,
    } as TriageVitals,
    pain: row.pain_score === null || row.pain_score === undefined ? '' : String(row.pain_score),
  };
}
