import { z } from 'zod';
import dayjs from '../../../../lib/dayjs';
import { msg, requiredDate } from '../../../../lib/field-schemas';
import { BLANK } from '../../constants/patient-chart-constants';
import type { VitalRow } from '../../types';
import type { VitalBody } from '../../hooks/use-patient-vitals';

/** Clinical limits (KAN-1737), shared by the schema and the BMI calculation. */
/** The chart's limits, in its units — Triage's Check Vitals reads the same ones (KAN-1908). */
export const HEIGHT_IN = { min: 8, max: 108 };
export const WEIGHT_LB = { min: 0.5, max: 1500 };
/** Triage's Check Vitals limits for the same two readings. */
export const TEMPERATURE_F = { min: 90, max: 110 };
export const RESPIRATORY_RATE = { min: 4, max: 60 };

/** Blank, or a number from `min` to `max`. */
const blankOrBetween = (label: string, min: number, max: number) =>
  z.string().trim().refine((v) => v === '' || (Number(v) >= min && Number(v) <= max), msg.between(label, min, max));

/** Systolic/diastolic as whole numbers, e.g. 118/76. */
const BP_PATTERN = /^(\d{1,3})\/(\d{1,3})$/;

/** Blank, or SYS/DIA within limits — the chart's form and the triage window share it. */
export const bloodPressureField = z.string().trim().superRefine((v, ctx) => {
  if (v === '') return;
  const match = BP_PATTERN.exec(v);
  if (!match) {
    ctx.addIssue({ code: 'custom', message: msg.invalid('Blood Pressure') });
  } else if (Number(match[1]) < 20 || Number(match[1]) > 300) {
    ctx.addIssue({ code: 'custom', message: msg.between('Systolic', 20, 300) });
  } else if (Number(match[2]) < 10 || Number(match[2]) > 200) {
    ctx.addIssue({ code: 'custom', message: msg.between('Diastolic', 10, 200) });
  }
});

/**
 * Vitals: the Date is required; every reading is held to clinical limits (KAN-1737); BMI is computed from Height and Weight.
 */
export const vitalsFormSchema = z.object({
  recordedOn: requiredDate('Date'),
  recordedTime: z.string(),
  height: blankOrBetween('Height', HEIGHT_IN.min, HEIGHT_IN.max),
  weight: blankOrBetween('Weight', WEIGHT_LB.min, WEIGHT_LB.max),
  bmi: z.string(),
  bloodPressure: bloodPressureField,
  pulse: blankOrBetween('Pulse', 20, 250),
  temperature: blankOrBetween('Temperature', TEMPERATURE_F.min, TEMPERATURE_F.max),
  respiratoryRate: blankOrBetween('Respiratory Rate', RESPIRATORY_RATE.min, RESPIRATORY_RATE.max),
  pain: blankOrBetween('Pain Score', 0, 10),
  heightNote: z.string(),
  weightNote: z.string(),
  bmiNote: z.string(),
  bloodPressureNote: z.string(),
  pulseNote: z.string(),
  temperatureNote: z.string(),
  respiratoryRateNote: z.string(),
  painNote: z.string(),
});

export type VitalsFormValues = z.infer<typeof vitalsFormSchema>;

/** The Date is pre-filled, so a set with no reading needs its own check (KAN-2068); the API refuses one too. */
export const NO_VITALS = 'Enter at least one vital.';
export const hasAnyVital = (v: VitalsFormValues) =>
  [v.height, v.weight, v.bmi, v.bloodPressure, v.pulse, v.temperature, v.respiratoryRate, v.pain].some((value) => value.trim() !== '');

/** BMI = 703 × weight (lb) / height (in)², to one decimal; '' until both are within their limits. */
export function bmiFrom(height: string, weight: string): string {
  const [inches, pounds] = [height.trim(), weight.trim()].map((v) => (v === '' ? NaN : Number(v)));
  const within = (n: number, { min, max }: { min: number; max: number }) => n >= min && n <= max;
  if (!within(inches, HEIGHT_IN) || !within(pounds, WEIGHT_LB)) return '';
  return ((703 * pounds) / inches ** 2).toFixed(1);
}

/** API field → form key, for the rejections the server names. */
export const VITAL_FIELD_PATHS: Record<string, keyof VitalsFormValues> = {
  recorded_on: 'recordedOn', recorded_time: 'recordedTime',
  height_in: 'height', weight_lb: 'weight', bmi: 'bmi', blood_pressure: 'bloodPressure', pulse: 'pulse',
  temperature: 'temperature', respiratory_rate: 'respiratoryRate', pain_score: 'pain',
  height_note: 'heightNote', weight_note: 'weightNote', bmi_note: 'bmiNote',
  blood_pressure_note: 'bloodPressureNote', pulse_note: 'pulseNote',
  temperature_note: 'temperatureNote', respiratory_rate_note: 'respiratoryRateNote', pain_score_note: 'painNote',
};

export const emptyVitalsValues = (): VitalsFormValues => ({
  recordedOn: dayjs().format('YYYY-MM-DD'), recordedTime: '',
  height: '', weight: '', bmi: '', bloodPressure: '', pulse: '', temperature: '', respiratoryRate: '', pain: '',
  heightNote: '', weightNote: '', bmiNote: '', bloodPressureNote: '', pulseNote: '', temperatureNote: '', respiratoryRateNote: '', painNote: '',
});

/** A saved row back into the form — numbers as the plain strings the inputs hold. */
export function fromVitalRow(row: VitalRow): VitalsFormValues {
  const bare = (display: string) => (display === BLANK ? '' : display.replace(/ (in|lb)$/, ''));
  return {
    recordedOn: row.recordedOn, recordedTime: row.recordedTime,
    height: bare(row.height), weight: bare(row.weight), bmi: bare(row.bmi),
    bloodPressure: bare(row.bloodPressure), pulse: bare(row.pulse),
    temperature: bare(row.temperature), respiratoryRate: bare(row.respiratoryRate), pain: bare(row.pain),
    heightNote: row.notes.height, weightNote: row.notes.weight, bmiNote: row.notes.bmi,
    bloodPressureNote: row.notes.bloodPressure, pulseNote: row.notes.pulse,
    temperatureNote: row.notes.temperature, respiratoryRateNote: row.notes.respiratoryRate, painNote: row.notes.pain,
  };
}

const orNull = (value: string) => (value.trim() === '' ? null : value.trim());
const intOrNull = (value: string) => (value.trim() === '' ? null : Number(value));
/** The columns hold one decimal place; round here rather than show a validation message for 68.25. */
const oneDecimalOrNull = (value: string) => {
  const trimmed = value.trim();
  if (trimmed === '') return null;
  const n = Number(trimmed);
  return Number.isFinite(n) ? String(Math.round(n * 10) / 10) : trimmed;
};

/** Form values → the API body. Blanks go as null so a cleared field clears the column. */
export function toVitalBody(values: VitalsFormValues): VitalBody {
  return {
    recorded_on: dayjs(values.recordedOn).format('YYYY-MM-DD'),
    recorded_time: orNull(values.recordedTime),
    height_in: oneDecimalOrNull(values.height),
    weight_lb: oneDecimalOrNull(values.weight),
    bmi: oneDecimalOrNull(values.bmi),
    blood_pressure: values.bloodPressure.trim(),
    pulse: intOrNull(values.pulse),
    temperature: oneDecimalOrNull(values.temperature),
    respiratory_rate: intOrNull(values.respiratoryRate),
    pain_score: intOrNull(values.pain),
    height_note: values.heightNote.trim(),
    weight_note: values.weightNote.trim(),
    bmi_note: values.bmiNote.trim(),
    blood_pressure_note: values.bloodPressureNote.trim(),
    pulse_note: values.pulseNote.trim(),
    temperature_note: values.temperatureNote.trim(),
    respiratory_rate_note: values.respiratoryRateNote.trim(),
    pain_score_note: values.painNote.trim(),
  };
}
