import dayjs from '../../../lib/dayjs';
import { z } from 'zod';
import { formatClockTime, formatDate, formatDateTime, formatTime } from '../../../lib/formatters';
import { isEmail, isIsoDate, isPhone, isTime, msg } from '../../../lib/field-schemas';
import { fieldPlaceholder, isVisible } from '../data/spec-values';
import type { ShowWhen } from '../types';
import {
  AldretePhaseEnum, EncounterComplicationTypeEnum, HistologyEnum, EncounterSeverityEnum, IvRateEnum, IvSolutionEnum, LetterKindEnum, LogPhaseEnum,
  MedAdministrationRouteEnum, OxygenDeliveryEnum, RoomEnum, SpecimenStatusEnum, TimeMarkerEnum, TimeSourceEnum,
} from '../../../sdk/schemas';

export type LogKey = 'times' | 'vitals' | 'aldrete' | 'iv' | 'oxygen' | 'meds-given' | 'med-orders' | 'specimens' | 'complications' | 'letters';

/** A log row as the API returns it — typed per log by the column renderers. */
export type LogRow = { uuid: string; initials: string; note: string; created_at: string; [key: string]: unknown };

/**
 * A biopsy on this report tab. One with no tab (older rows, or added from Pathology) belongs to the
 * encounter's own tab (`home`) only — never every tab. Pathology reads them all.
 */
export const onReport = (row: LogRow, kind: string, home: string) => (row.report_kind || home) === kind;

/**
 * `dose`: the meds Dose select — the picked vial's strength, then the drug's quick doses (`doseOptions`).
 * `person`: a select over the practice's active staff and providers; stores the name.
 */
export type LogFieldType = 'text' | 'number' | 'combo' | 'select' | 'dose' | 'time' | 'date' | 'datetime' | 'textarea' | 'toggle' | 'medication' | 'initials' | 'yesno' | 'person';

export interface LogField {
  key: string;
  label: string;
  type: LogFieldType;
  required?: boolean;
  options?: readonly { value: string; label: string }[];
  /** Default for a new row; a function is evaluated when the form opens. */
  default?: unknown | (() => unknown);
  /** Only where the design words it itself; otherwise the generic "Select" / "Enter …". */
  placeholder?: string;
  /** A line under the control (design hints). */
  hint?: string;
  min?: number;
  max?: number;
  /** Shown only while another answer holds a value — the documents' rule (`isVisible`). */
  show_when?: ShowWhen;
  /** The label as the other answers word it ("Clinician Email"); its messages say the same. */
  labelWhen?: (values: Record<string, unknown>) => string;
  /** A rule over several answers that `show_when` cannot say; both must hold. */
  visibleWhen?: (values: Record<string, unknown>) => boolean;
  /** Required only while `showWhen` holds. */
  requiredWhenShown?: boolean;
  span?: 1 | 2;
  /** Sent with its default but not shown (the design has no control for it). */
  hidden?: boolean;
  /** Suggestions for a `combo`: pick one or type any number (IV volume). */
  suggestions?: readonly string[];
  /** A select whose value the server stores as a number (Ramsay): blank goes as null, not "". */
  numeric?: boolean;
  /** A textarea's starting and largest height in rows (the letter body is a page). */
  rows?: readonly [number, number];
  /** A positive amount with an optional unit ("2 mg"), no more than this field's answer (Amount wasted ≤ Dose). */
  amountOf?: string;
  /** A number that must be greater than this field's (Systolic BP > Diastolic BP). */
  above?: string;
  /** A time that may not be later than now on the encounter's day (`buildLogSchema`'s `day`). */
  notFuture?: boolean;
  /** Text that must be an email address / a 10-digit phone or fax number when given (masked as typed). */
  shape?: 'email' | 'phone';
}

/** The encounter's start: what day a log's bare times fall on. */
export interface LogDay {
  start: string;
}

/**
 * "HH:mm" later than now, on the app's clock — the one the time is typed on (its default is
 * `now()`); the server reads the same zone from `X-Timezone`. A case from an earlier day is late
 * charting, so any time goes; otherwise (today, or a case opened ahead of its date) it is today's.
 */
export function isFutureTime(time: string, day: LogDay, nowIso = new Date().toISOString()): boolean {
  const today = dayjs(nowIso);
  if (dayjs(day.start).format('YYYY-MM-DD') < today.format('YYYY-MM-DD')) return false;
  return time.slice(0, 5) > today.format('HH:mm');
}

/** "2.5 mg" → [2.5, 'mg']; null when it is not a positive number with an optional unit. Mirrors the server's `parse_amount`. */
export function parseAmount(value: string): [number, string] | null {
  const m = /^(\d{1,7}(?:\.\d{1,3})?)\s*([a-zA-Zµμ%/]*)$/.exec(value.trim());
  return m && Number(m[1]) > 0 ? [Number(m[1]), m[2].toLowerCase()] : null;
}

export interface LogColumn {
  id: string;
  label: string;
  width?: number | string;
  render: (row: LogRow) => string;
  /** Drawn as a small badge (warning when the row is flagged). */
  badge?: boolean;
  /** Figures that line up down the column (times, doses, BP): tabular digits in the table's own font and size (KAN-2655). */
  mono?: boolean;
  /** "Yes" / "No" drawn as a green / amber chip. */
  chip?: boolean;
  /** The text holds line breaks (IV "Started: … / Ended: …"). */
  multiline?: boolean;
  /** Each line is kept whole — a narrow column never breaks "10-14-2026" at its hyphens. */
  nowrap?: boolean;
  align?: 'left' | 'right';
}

export interface LogDef {
  key: LogKey;
  label: string;
  /** The card title over the table (design `encv__log-card`). */
  title: string;
  addLabel: string;
  /** The modal's commit button for a new row (design: "Record", or the log's own). */
  commitLabel?: string;
  /** "No times recorded" — the table's empty line. */
  emptyText: string;
  columns: LogColumn[];
  fields: LogField[];
  /** A row action beyond edit/delete: End an IV or oxygen. */
  endable?: 'iv' | 'oxygen';
  /** Rows split by status into two tables. */
  split?: { field: string; active: string; activeLabel: string; doneLabel: string };
  /** Rows to highlight (a warning tone). */
  flagged?: (row: LogRow) => boolean;
  /**
   * The table fits the card — never a sideways scroll: columns without a `width` share what is left, and a long
   * value is cut and shown whole on hover. Give px widths only (a percentage is rescaled to fill the table).
   */
  fit?: boolean;
  /** The newest row is highlighted (vitals, Aldrete) — given a test, the newest row that passes it. */
  latest?: boolean | ((row: LogRow) => boolean);
  /** A running total of some answers shown in the dialog (Aldrete: five scores out of 10, discharge at 8). */
  total?: { keys: readonly string[]; max: number; threshold: number };
  /** False for a record that is filed, not corrected (a sent letter): no edit, no delete. */
  editable?: boolean;
  /** Its own delete confirmation (an administration words what deleting it means). */
  deleteCopy?: { confirmLabel: string; title: string; message: (row: LogRow) => string };
  /** Its own success line after a save, when the default "{title} entry recorded" says too little. */
  savedMessage?: (payload: Record<string, unknown>, edited: boolean) => string | null;
}

const opts = (values: readonly string[]) => values.map((v) => ({ value: v, label: v }));
/**
 * A served choice set (an SDK enum, `procedure/schema.py`) as options, in the server's order, minus the values kept
 * only for old rows. Labels default to the value; a `labels` map must name every value, so a value the server adds
 * fails the type check here instead of being missing from the form.
 */
function served<E extends string>(values: Record<string, E>, retired: readonly E[] = [], labels?: Record<E, string>) {
  return Object.values(values).filter((v) => !retired.includes(v)).map((v) => ({ value: v, label: labels?.[v] ?? v }));
}
const now = () => dayjs().format('HH:mm');
/** Now to the second, for stamps nobody types (the IV start / end). */
export const nowSeconds = () => dayjs().format('HH:mm:ss');
/** Today on the clinic's wall clock (the app's zone), like `now()` — not the UTC date, which is tomorrow late in the evening. */
const today = () => dayjs().format('YYYY-MM-DD');
const str = (v: unknown) => (v === undefined || v === null || v === '' ? '—' : String(v));
const yesNo = (v: unknown) => (v ? 'Yes' : 'No');

export const PHASES = Object.values(LogPhaseEnum);
export const RAMSAY = [
  { value: '1', label: '1 — Anxious, agitated or restless' }, { value: '2', label: '2 — Cooperative, oriented, tranquil' },
  { value: '3', label: '3 — Responds to commands only' }, { value: '4', label: '4 — Brisk response to stimulus' },
  { value: '5', label: '5 — Sluggish response to stimulus' }, { value: '6', label: '6 — No response' },
];
/** The Aldrete Score Assessment (design): each category scored 2, 1 or 0, listed best first. */
export const ALDRETE_CATEGORIES = [
  { id: 'activity', label: 'Activity Level', placeholder: 'Select', options: ['Moves 4 extremities voluntarily', 'Moves 2 extremities voluntarily', 'Unable to move extremities'] },
  { id: 'respiration', label: 'Respiration', placeholder: 'Select', options: ['Breathes deeply & coughs freely', 'Dyspnea/shallow breathing', 'Apneic'] },
  { id: 'circulation', label: 'Circulation', placeholder: 'Select', options: ['BP ±20% of pre-anesthetic level', 'BP ±20-49% of pre-anesthetic level', 'BP ±50% of pre-anesthetic level'] },
  { id: 'consciousness', label: 'Consciousness', placeholder: 'Select', options: ['Fully awake', 'Arousable on calling', 'Not responding'] },
  { id: 'oxygen', label: 'Oxygen Saturation', placeholder: 'Select', options: ['SpO2 >92% on room air', 'Needs O2 to maintain SpO2 >90%', 'SpO2 <90% even with O2'] },
] as const;
export const ALDRETE_THRESHOLD = 8;
/** Option value is the points (2, 1, 0) as a string; the server stores the number. */
const aldreteOptions = (options: readonly string[]) => options.map((label, i) => ({ value: String(2 - i), label: `${2 - i} - ${label}` }));

/** Stored code → the design's name for the bag (KAN-2100). `None` is only on rows written before these solutions. */
const IV_SOLUTION_LABELS: Record<IvSolutionEnum, string> = {
  NS: 'Sodium chloride 0.9%', LR: 'Lactated Ringer’s', D5W: 'Dextrose 5% in water', D5NS: 'Dextrose 5% in 0.9% saline (D5NS)',
  D5LR: 'Dextrose 5% in Lactated Ringer’s (D5LR)', HALF_NS: 'Sodium chloride 0.45%', OTHER: 'Other', None: 'None',
};
export const IV_SOLUTIONS = served(IvSolutionEnum, ['None'], IV_SOLUTION_LABELS);
/** Two orders that are not a number, then ml/h figures — the field's label carries the unit (design). */
export const IV_RATES = served(IvRateEnum);
/** The rate as the table reads it: "125 ml/h", "TKO". */
export const ivRateLabel = (rate: unknown) =>
  rate == null || rate === '' ? '—' : Number.isNaN(Number(rate)) ? String(rate) : `${String(rate)} ml/h`;
export const ivSolutionLabel = (code: unknown) => IV_SOLUTIONS.find((o) => o.value === code)?.label ?? str(code);
/** The bag as a row names it: the typed name for an Other solution, otherwise its label. */
export const ivSolutionOf = (row: Partial<LogRow> | null | undefined) =>
  row?.solution === 'OTHER' && row.solution_other ? String(row.solution_other) : ivSolutionLabel(row?.solution);

/** The stored code → the design's label. Topical / PR are only on older rows. */
const MED_ROUTE_LABELS: Record<MedAdministrationRouteEnum, string> = {
  IV: 'Intravenous (IV)', IM: 'Intramuscular (IM)', PO: 'Oral', SL: 'Sublingual', INH: 'Inhalation', Topical: 'Topical', PR: 'PR',
};
export const MED_ROUTES = served(MedAdministrationRouteEnum, ['Topical', 'PR'], MED_ROUTE_LABELS);
export const medRouteLabel = (code: unknown) => MED_ROUTE_LABELS[code as MedAdministrationRouteEnum] ?? str(code);
/**
 * Dose + Amount wasted, in the dose's unit ("4 g" + "0.5" → "4.5 g"). A waste in another unit is not converted
 * (as the server's waste ≤ dose check): both are shown ("4 mg + 500 mcg"). Nothing wasted → the dose.
 */
export function medTotal(row: Partial<LogRow>): string {
  const doseText = String(row.dose ?? '').trim();
  const wasteText = row.wasted ? String(row.waste_amount ?? '').trim() : '';
  if (!wasteText) return str(doseText);
  const dose = parseAmount(doseText);
  const waste = parseAmount(wasteText);
  if (!dose || !waste || (waste[1] && waste[1] !== dose[1])) return `${str(doseText)} + ${wasteText}`;
  const unit = doseText.replace(/^[\d.]+\s*/, '');
  return `${Number((dose[0] + waste[0]).toFixed(3))}${unit ? ` ${unit}` : ''}`;
}
/** The Dose select's last option (design "Custom dosage..."): opens the Custom Dosage input. */
export const CUSTOM_DOSE = 'custom';
/** The design's delivery methods; the lower-case ones and Room air are only on older rows. */
export const OXYGEN_DELIVERY = served(OxygenDeliveryEnum, ['Nasal cannula', 'Simple face mask', 'Non-rebreather mask', 'Room air']);
/** Flow Rate picks 1–10 L/min. */
export const OXYGEN_FLOWS = Array.from({ length: 10 }, (_, i) => ({ value: String(i + 1), label: `${i + 1} L/min` }));
/** Mirrors `encounters.procedure.enums.WASTE_REASONS` on the server (validated there, not a model choice). */
export const WASTE_REASONS = [
  'Broken vial or container', 'Damaged in transit', 'Contaminated', 'Cold-chain excursion', 'Expired — withdrawn',
  'Part-dose discarded', 'Spillage', 'Preparation error',
];
/** The encounter complication log's lists, mildest severity first — the Complications tab filters by them too. */
export const ENCOUNTER_COMPLICATION_TYPES = served(EncounterComplicationTypeEnum);
export const ENCOUNTER_SEVERITIES = served(EncounterSeverityEnum);
/** Mirrors `encounters.procedure.enums.SPECIMEN_LABS` (validated there, not a model choice). */
export const SPECIMEN_LABS = ['Informed Diagnostics', 'Sanford Pathology', 'In-house'];
export const REVERSAL_AGENTS = ['flumazenil', 'naloxone'];
export const QUICK_DOSES: Record<string, string[]> = {
  midazolam: ['0.5 mg', '1 mg', '2 mg', '3 mg', '5 mg'], fentanyl: ['25 mcg', '50 mcg', '75 mcg', '100 mcg', '125 mcg', '150 mcg', '175 mcg', '200 mcg', '250 mcg', '300 mcg'],
  propofol: ['10 mg', '20 mg', '30 mg', '40 mg', '60 mg', '80 mg'], ondansetron: ['4 mg', '8 mg'],
  flumazenil: ['0.2 mg', '0.3 mg', '0.5 mg', '1 mg'], naloxone: ['0.1 mg', '0.2 mg', '0.4 mg', '0.8 mg'],
};
/**
 * The Dose select: the cart vial's own strength first (`2 mg`), then the drug's quick doses.
 * A drug off the quick list gets the doses in its vial's unit only, so an mcg drug never offers mg;
 * with no vial picked (typed name) every dose is offered.
 */
export const doseOptions = (name: string, stockDose = '') => {
  const unit = stockDose.split(' ')[1];
  const every = [...new Set(Object.values(QUICK_DOSES).flat())];
  const own = QUICK_DOSES[name.trim().toLowerCase()] ?? (unit ? every.filter((d) => d.endsWith(` ${unit}`)) : every);
  return [...opts([...new Set([stockDose, ...own].filter(Boolean))]), { value: CUSTOM_DOSE, label: 'Custom dosage...' }];
};
export const isReversal = (name: string) => REVERSAL_AGENTS.includes(name.trim().toLowerCase());
/** Propofol is an egg/soy lecithin emulsion — the checklist's allergy ticks and the chart's allergies both count. */
export const propofolWarning = (name: string, allergies: readonly string[]) =>
  name.trim().toLowerCase() === 'propofol' && allergies.some((a) => /egg|soy/i.test(a))
    ? 'Propofol is formulated in an egg/soy lecithin emulsion, and this patient has an egg or soy allergy on file.'
    : null;

/** The design's Nursing Times (KAN-2098), in clinical order — each recorded once, corrected in place. */
export const NURSING_TIMES = [TimeMarkerEnum.Time_Out, TimeMarkerEnum.Cecum_Time, TimeMarkerEnum.End_of_Procedure_Time] as const;
/** Markers charted before the Nursing Times card: read back on old rows, never offered. */
export const RETIRED_MARKERS = Object.values(TimeMarkerEnum).filter((m) => !(NURSING_TIMES as readonly string[]).includes(m));
/** Withdrawal Time: End of Procedure Time minus Cecum Time, in minutes ("12.0 min"); '—' until both are recorded. */
export function withdrawalLabel(cecum?: unknown, end?: unknown): string {
  if (!cecum || !end) return '—';
  // Plain clock arithmetic: both are times of day, so no zone can shift one against the other (KAN-2098 QA: +690 min in IST).
  const clock = (time: unknown) => { const [h, m, s = 0] = String(time).split(':').map(Number); return h * 60 + m + s / 60; };
  const minutes = clock(end) - clock(cecum);
  return Number.isNaN(minutes) ? '—' : `${minutes.toFixed(1)} min`;
}

const initials: LogField = { key: 'initials', label: 'Staff initials', type: 'initials', required: true, max: 8 };
const noteField: LogField = { key: 'note', label: 'Note', type: 'text', span: 2 };
/** The Recipient pick that means "someone not on the list". */
export const OTHER_RECIPIENT = 'Other';
const LETTER_ROUTES =[{ value: 'fax', label: 'Fax' }, { value: 'email', label: 'Email' }, { value: 'both', label: 'Both' }] as const;
/** Clinician and Patient notes go out by fax and/or email (older Recall notes did not). */
const isSent = (v: Record<string, unknown>) => v.kind === LetterKindEnum.Clinician || v.kind === LetterKindEnum.Patient;
/** The note's Way of media includes `via` (Both is fax and email). */
const sendsBy = (v: Record<string, unknown>, via: 'fax' | 'email') => isSent(v) && (v.routes === via || v.routes === 'both');
const DELIVERY_LABELS: Record<string, string> = { SENT: 'Sent', QUEUED: 'Queued', FAILED: 'Failed' };
/** How a filed note went out (KAN-2105): "Email: Sent · Fax: Failed (reason)"; '—' when it went to no email / fax. */
export const letterDelivery = (row: Record<string, unknown>) => {
  const routes = (Array.isArray(row.routes) ? row.routes : []).filter((r): r is Record<string, string> => typeof r === 'object' && r !== null);
  return routes.map((r) => `${r.via === 'fax' ? 'Fax' : 'Email'}: ${DELIVERY_LABELS[r.status] ?? 'Not sent'}${r.status === 'FAILED' && r.error ? ` (${r.error})` : ''}`).join(' · ') || '—';
};

export const LOGS: Record<LogKey, LogDef> = {
  times: {
    key: 'times', label: 'Times', title: 'Nursing Times', addLabel: 'Record time', emptyText: 'No times recorded',
    columns: [
      { id: 'recorded_at', label: 'Time', mono: true, render: (r) => formatTime(str(r.recorded_at)) },
      { id: 'marker', label: 'Marker', render: (r) => str(r.marker) },
      { id: 'phase', label: 'Phase', badge: true, render: (r) => str(r.phase) },
      { id: 'elapsed_min', label: 'Elapsed', mono: true, align: 'right', render: (r) => (r.elapsed_min == null ? '—' : `${r.elapsed_min} min`) },
      { id: 'source', label: 'Source', render: (r) => str(r.source) },
      { id: 'room', label: 'Room', render: (r) => str(r.room) },
      { id: 'verified', label: 'Verified', badge: true, render: (r) => yesNo(r.verified) },
      { id: 'note', label: 'Note', render: (r) => str(r.note) },
      // The recorder's full name; older rows without one fall back to the typed initials.
      { id: 'initials', label: 'By', align: 'right', render: (r) => str(r.created_by_name || r.initials) },
    ],
    fields: [
      { key: 'marker', label: 'Marker', type: 'select', required: true, options: served(TimeMarkerEnum, RETIRED_MARKERS) },
      // Future times allowed (KAN-2098); order and one-per-marker are checked by the server against the other rows.
      { key: 'recorded_at', label: 'Time', type: 'time', required: true, default: now },
      { key: 'phase', label: 'Phase', type: 'select', required: true, options: opts(PHASES), default: 'Intra' },
      { key: 'elapsed_min', label: 'Elapsed (min from start)', type: 'number', min: 0, max: 600 },
      { key: 'source', label: 'Source', type: 'select', options: served(TimeSourceEnum), default: 'Manual' },
      { key: 'room', label: 'Room', type: 'select', options: served(RoomEnum), default: 'Endo 1' },
      { key: 'verified', label: 'Verified aloud', type: 'yesno', default: true },
      // Half width, so it sits beside Verified aloud instead of leaving that row half empty.
      { ...noteField, span: 1 }, initials,
    ],
    flagged: (r) => r.verified === false,
  },
  vitals: {
    key: 'vitals', label: 'Vitals', title: 'Vital signs', addLabel: 'Record vitals', emptyText: 'No vital signs recorded', latest: true,
    columns: [
      { id: 'recorded_at', label: 'Time', mono: true, render: (r) => formatTime(str(r.recorded_at)) },
      { id: 'phase', label: 'Phase', badge: true, render: (r) => str(r.phase) },
      { id: 'bp', label: 'BP', mono: true, render: (r) => `${str(r.systolic)}/${str(r.diastolic)}` },
      { id: 'heart_rate', label: 'HR', render: (r) => str(r.heart_rate) },
      { id: 'spo2', label: 'SpO₂', render: (r) => (r.spo2 == null ? '—' : `${r.spo2}%`) },
      { id: 'resp_rate', label: 'RR', render: (r) => str(r.resp_rate) },
      { id: 'pain', label: 'Pain', render: (r) => (r.pain == null ? '—' : `${r.pain}/10`) },
      { id: 'ramsay', label: 'Ramsay', render: (r) => str(r.ramsay) },
      { id: 'map', label: 'MAP', mono: true, align: 'right', render: (r) => str(r.map) },
      { id: 'initials', label: 'By', align: 'right', render: (r) => str(r.created_by_name || r.initials) },
    ],
    fields: [
      { key: 'phase', label: 'Procedure phase', type: 'select', required: true, options: opts(PHASES), default: LogPhaseEnum.Pre },
      { key: 'recorded_at', label: 'Time', type: 'time', required: true, default: now, notFuture: true },
      { key: 'systolic', label: 'Systolic BP', type: 'number', required: true, min: 40, max: 300, above: 'diastolic' },
      { key: 'diastolic', label: 'Diastolic BP', type: 'number', required: true, min: 20, max: 200 },
      { key: 'heart_rate', label: 'Heart rate', type: 'number', min: 20, max: 250 },
      { key: 'spo2', label: 'SpO₂ (%)', type: 'number', min: 50, max: 100 },
      { key: 'resp_rate', label: 'Respiratory rate', type: 'number', min: 4, max: 60 },
      { key: 'pain', label: 'Pain (0–10)', type: 'number', min: 0, max: 10 },
      { key: 'ramsay', label: 'Ramsay sedation scale', type: 'select', options: RAMSAY, span: 2, numeric: true },
    ],
    flagged: (r) => r.high === true,
  },
  aldrete: {
    key: 'aldrete', label: 'Aldrete', title: 'Aldrete score history', addLabel: 'Score patient', commitLabel: 'Record Aldrete Score', emptyText: 'No Aldrete score recorded',
    // KAN-1872: "Latest" marks the score the discharge gate reads — the newest Discharge-phase one (`to-recovery-tab`).
    latest: (r) => r.phase === AldretePhaseEnum.Discharge,
    columns: [
      { id: 'phase', label: 'Phase', badge: true, render: (r) => str(r.phase) },
      // Repeats of a phase are allowed (a re-score); the time is what orders them.
      // When it was last saved: an edited score shows its update time in place of the recorded one.
      {
        id: 'created_at', label: 'Date & Time', multiline: true, nowrap: true,
        render: (r) => { const at = String(r.updated_at || r.created_at); return `${formatDate(at)}\n${formatTime(at)}`; },
      },
      ...ALDRETE_CATEGORIES.map((c) => ({ id: c.id, label: c.id === 'activity' ? 'Activity' : c.id === 'oxygen' ? 'O2 Sat' : c.label, mono: true, render: (r: LogRow) => `${str(r[c.id])}/2` })),
      { id: 'total', label: 'Total', mono: true, render: (r: LogRow) => `${str(r.total)}/10` },
      { id: 'dischargeable', label: 'Dischargeable', chip: true, render: (r: LogRow) => (r.dischargeable ? 'Yes' : 'No') },
      { id: 'initials', label: 'By', align: 'right' as const, render: (r: LogRow) => str(r.created_by_name || r.initials) },
    ],
    fields: [
      { key: 'phase', label: 'Procedure Phase', type: 'select', required: true, span: 2, options: served(AldretePhaseEnum), default: 'Baseline' },
      ...ALDRETE_CATEGORIES.map((c): LogField => ({ key: c.id, label: c.label, type: 'select', required: true, placeholder: c.placeholder, options: aldreteOptions(c.options) })),
      initials,
    ],
    flagged: (r) => Number(r.total) < ALDRETE_THRESHOLD,
    total: { keys: ALDRETE_CATEGORIES.map((c) => c.id), max: 10, threshold: ALDRETE_THRESHOLD },
  },
  iv: {
    key: 'iv', label: 'IV', title: 'IV', addLabel: 'Start IV solution', emptyText: 'No IV fluids recorded',
    // KAN-2100: the design's columns — the table a row sits in (Running now / Completed) is its status, so no time column.
    // Fits the card: the Running now table's End button pushed Staff initials under the Action column.
    fit: true,
    columns: [
      { id: 'solution', label: 'Solution', render: (r) => ivSolutionOf(r) },
      { id: 'volume_ml', label: 'Volume', render: (r) => `${str(r.volume_ml)} ml` },
      { id: 'rate_ml_h', label: 'Rate', render: (r) => ivRateLabel(r.rate_ml_h) },
      { id: 'infused_ml', label: 'Infused', render: (r) => (r.infused_ml == null ? '—' : `${r.infused_ml} ml`) },
      { id: 'note', label: 'Notes', render: (r) => str(r.note) },
      { id: 'initials', label: 'Staff initials', align: 'right', render: (r) => str(r.initials || r.created_by_name) },
    ],
    fields: [
      // A new bag opens as NS 250 ml wide open; editable (edits keep the stored values).
      { key: 'solution', label: 'Solution', type: 'select', required: true, options: IV_SOLUTIONS, span: 2, default: 'NS' },
      { key: 'solution_other', label: 'Solution — specify', type: 'text', max: 100, span: 2, placeholder: 'e.g. Plasma-Lyte A', show_when: { key: 'solution', is: 'OTHER' }, requiredWhenShown: true },
      { key: 'volume_ml', label: 'Volume (ml)', type: 'combo', required: true, min: 1, max: 5000, placeholder: '500', suggestions: ['100', '250', '500', '1000'], default: '250' },
      { key: 'rate_ml_h', label: 'Rate (ml/h)', type: 'select', required: true, placeholder: 'Select', options: IV_RATES, default: 'Wide open' },
      { key: 'started_at', label: 'Started at', type: 'time', required: true, default: nowSeconds, hidden: true },
      { key: 'note', label: 'Notes', type: 'text', span: 2, placeholder: 'Anything the columns above do not carry' },
      { ...initials, span: 2 },
    ],
    endable: 'iv',
    split: { field: 'status', active: 'active', activeLabel: 'Running now', doneLabel: 'Completed' },
  },
  oxygen: {
    key: 'oxygen', label: 'Oxygen', title: 'Oxygen', addLabel: 'Add oxygen', commitLabel: 'Record Oxygen Administration', emptyText: 'No oxygen recorded',
    columns: [
      { id: 'run', label: 'Time', multiline: true, render: (r) => `Started: ${formatClockTime(str(r.started_at))}\nEnded: ${r.stopped_at ? formatClockTime(String(r.stopped_at)) : '—'}` },
      { id: 'delivery', label: 'Delivery method', render: (r) => str(r.delivery) },
      { id: 'flow_lpm', label: 'Flow', render: (r) => (r.flow_lpm == null ? '—' : `${Number(r.flow_lpm)} L/min`) },
      { id: 'note', label: 'Notes', render: (r) => str(r.note) },
      { id: 'initials', label: 'By', align: 'right', render: (r) => str(r.created_by_name || r.initials) },
    ],
    fields: [
      { key: 'started_at', label: 'Administration Time', type: 'time', required: true, default: now, span: 2, notFuture: true },
      { key: 'flow_lpm', label: 'Flow Rate (L/min)', type: 'select', required: true, numeric: true, placeholder: 'Select', options: OXYGEN_FLOWS },
      { key: 'delivery', label: 'Delivery Method', type: 'select', required: true, placeholder: 'Select', options: OXYGEN_DELIVERY, default: OxygenDeliveryEnum.Nasal_Cannula },
      { ...initials, span: 2 }, { key: 'note', label: 'Notes', type: 'textarea', span: 2 },
    ],
    endable: 'oxygen',
    split: { field: 'status', active: 'active', activeLabel: 'Running now', doneLabel: 'Stopped' },
    flagged: (r) => r.indication === 'Desaturation',
  },
  'meds-given': {
    key: 'meds-given', label: 'Medication administered', title: 'Medication administered', addLabel: 'Administer medication', emptyText: 'No medication given',
    columns: [
      { id: 'given_at', label: 'Time', mono: true, render: (r) => formatTime(str(r.given_at)) },
      { id: 'name', label: 'Medication', render: (r) => str(r.name) },
      { id: 'route', label: 'Route', render: (r) => medRouteLabel(r.route) },
      { id: 'given_count', label: 'Given', mono: true, render: (r) => str(r.given_count) },
      { id: 'wasted', label: 'Amount wasted', mono: true, render: (r) => (r.wasted ? str(r.waste_amount) : '—') },
      { id: 'waste_reason', label: 'Reason', render: (r) => (r.wasted ? str(r.waste_reason) : '—') },
      { id: 'given_by', label: 'Given by', render: (r) => str(r.given_by) },
      { id: 'waste_witness', label: 'Waste witness', render: (r) => str(r.waste_witness) },
    ],
    fields: [
      { key: 'name', label: 'Medication', type: 'medication', required: true, span: 2 },
      // The cart row the Medication picker chose (uuid); blank for a typed name. A field so edit loads it and save sends it.
      { key: 'medication', label: 'Medication', type: 'text', hidden: true },
      // No Dose field (KAN-2605): the Given count is what is recorded; older rows keep their dose.
      { key: 'route', label: 'Route', type: 'select', required: true, options: MED_ROUTES, default: 'IV' },
      // ponytail: the design has no time control (the row takes the moment it is recorded); kept visible so a late entry can be corrected.
      { key: 'given_at', label: 'Time', type: 'time', required: true, default: now, notFuture: true },
      // Who gave the dose, by full name from the practice's staff and providers — the chart's "Administered By" (KAN-1878).
      { key: 'given_by', label: 'Given by', type: 'person', required: true, max: 120 },
      // How many units (vials, tablets…) went to the patient — the count sheet's Given moves by this, not the dose (KAN-2605).
      { key: 'given_count', label: 'Given', type: 'number', required: true, min: 1, max: 999, placeholder: 'Enter number of units given' },
      { key: 'wasted', label: 'Some of this vial was wasted', type: 'toggle', default: false, span: 2, hint: 'Records the discard against this dose, and files it on the practice wastage register.' },
      { key: 'waste_amount', label: 'Amount wasted', type: 'text', max: 32, placeholder: 'Enter amount with unit, e.g. 0.5 mg', show_when: { key: 'wasted', is: true }, requiredWhenShown: true },
      { key: 'waste_reason', label: 'Reason', type: 'select', options: opts(WASTE_REASONS), default: 'Part-dose discarded', show_when: { key: 'wasted', is: true }, requiredWhenShown: true },
      { key: 'waste_witness', label: 'Wastage witnessed by', type: 'person', max: 120, show_when: { key: 'wasted', is: true }, requiredWhenShown: true },
    ],
    flagged: (r) => r.is_reversal === true || r.wasted === true,
    deleteCopy: {
      confirmLabel: 'Delete administration', title: 'Delete this administration?',
      message: (row) => {
        const waste = row.wasted ? `, with ${String(row.waste_amount)} wasted and witnessed by ${String(row.waste_witness)}` : '';
        return `${String(row.name)}${row.dose ? ` ${String(row.dose)}` : ''}${row.given_count != null ? ` ×${String(row.given_count)}` : ''} ${String(row.route)} at ${String(row.given_at).slice(0, 5)}, ${String(row.given_by)}${waste}. `
          + 'Deleting takes the line off the record entirely — use it only for an entry charted in error, never to correct one. '
          + 'A dose that was given and written up wrongly is edited, not deleted.';
      },
    },
    savedMessage: (payload, edited) => (!edited && payload.wasted ? 'Medication and wastage recorded successfully.' : null),
  },
  // The Orders page's medication statuses (the patient's, across encounters). No generic table or dialog: the page
  // draws its own (`procedure/medication-orders.tsx`) and posts `{medication, status}`.
  'med-orders': {
    key: 'med-orders', label: 'Medication', title: 'Medications', addLabel: 'Add medication', emptyText: 'No medications',
    columns: [], fields: [],
  },
  specimens: {
    key: 'specimens', label: 'Pathology', title: 'Pathology', addLabel: 'Add specimen', emptyText: 'No specimens sent',
    // A 32-character pot or a long result is cut, not scrolled to — KAN-2032.
    fit: true,
    columns: [
      // The report's biopsy label (A, B…) and, once Pathology gives it one, its pot number: "A · 100".
      { id: 'specimen', label: 'Pot', mono: true, render: (r) => str([r.label, r.pot].filter(Boolean).join(' · ')) },
      { id: 'site', label: 'Site', render: (r) => str(r.site) },
      // Date over time, each line whole — "10-25-2026" never breaks at its hyphens (KAN-1975).
      { id: 'sent_at', label: 'Sent', width: 120, mono: true, multiline: true, nowrap: true, render: (r) => (r.sent_at ? `${formatDate(String(r.sent_at))}\n${formatTime(String(r.sent_at))}` : '—') },
      { id: 'lab', label: 'Laboratory', render: (r) => str(r.lab) },
      { id: 'status', label: 'Status', width: 120, badge: true, render: (r) => str(r.status) },
      { id: 'result', label: 'Result', render: (r) => str(r.result) },
      { id: 'histology', label: 'Histology', render: (r) => str(r.histology) },
      { id: 'patient_told_at', label: 'Patient told', mono: true, render: (r) => str(r.patient_told_at) },
      { id: 'initials', label: 'By', align: 'right', render: (r) => str(r.created_by_name || r.initials) },
    ],
    fields: [
      // Free text: labs number pots their own way ("100", "A1") — KAN-2032.
      { key: 'pot', label: 'Pot number', type: 'text', required: true, max: 32 },
      { key: 'site', label: 'Site', type: 'text', required: true },
      { key: 'sent_at', label: 'Sent', type: 'datetime', required: true, default: () => new Date().toISOString() },
      { key: 'lab', label: 'Laboratory', type: 'select', required: true, options: opts(SPECIMEN_LABS) },
      { key: 'status', label: 'Status', type: 'select', required: true, options: served(SpecimenStatusEnum), default: 'In transit' },
      { key: 'patient_told_at', label: 'Patient told', type: 'text' },
      { key: 'result', label: 'Result', type: 'text', span: 2 },
      // What pathology called the tissue — the quality reports (ADR) count adenomas from it.
      { key: 'histology', label: 'Histology', type: 'select', options: served(HistologyEnum), show_when: { key: 'status', is: 'Resulted' } },
      initials,
    ],
    flagged: (r) => r.flagged === true,
  },
  complications: {
    key: 'complications', label: 'Complications', title: 'Complications', addLabel: 'Record complication', emptyText: 'No complications recorded',
    columns: [
      { id: 'occurred_on', label: 'Date of occurrence', mono: true, render: (r) => formatDate(str(r.occurred_on)) },
      { id: 'type', label: 'Type', render: (r) => str(r.type === 'Other' && r.type_other ? r.type_other : r.type) },
      { id: 'severity', label: 'Severity', badge: true, render: (r) => str(r.severity) },
      { id: 'notes', label: 'Notes', render: (r) => str(r.notes) },
      { id: 'initials', label: 'By', align: 'right', render: (r) => str(r.created_by_name || r.initials) },
    ],
    fields: [
      { key: 'type', label: 'Complication Type', type: 'select', required: true, span: 2, options: ENCOUNTER_COMPLICATION_TYPES },
      { key: 'type_other', label: 'Specify other complication', type: 'text', max: 100, span: 2, show_when: { key: 'type', is: 'Other' }, requiredWhenShown: true },
      { key: 'severity', label: 'Severity', type: 'select', options: ENCOUNTER_SEVERITIES },
      { key: 'occurred_on', label: 'Date of Occurrence', type: 'date', required: true, default: today },
      { key: 'notes', label: 'Notes', type: 'textarea', span: 2 },
      initials,
    ],
    flagged: (r) => r.severity === 'Severe',
  },
  letters: {
    key: 'letters', label: 'Note', title: 'Note', addLabel: 'Add note', commitLabel: 'Record note', emptyText: 'No notes sent',
    columns: [
      { id: 'sent_at', label: 'Date', mono: true, width: 150, render: (r) => formatDateTime(str(r.sent_at || r.created_at)) },
      { id: 'kind', label: 'Type', badge: true, render: (r) => str(r.kind) },
      { id: 'recipient', label: 'Recipient', render: (r) => str(r.recipient) },
      { id: 'subject', label: 'Subject', render: (r) => str(r.subject) },
    ],
    fields: [
      // Recall is no longer offered; older Recall rows still list as they were.
      { key: 'kind', label: 'Type', type: 'select', required: true, options: served(LetterKindEnum, [LetterKindEnum.Recall]) },
      // The server's limits (KAN-2026): typing stops at them and a counter shows.
      { key: 'recipient', label: 'Recipient', type: 'text', required: true, max: 150, labelWhen: (v) => (v.kind === LetterKindEnum.Clinician ? 'Clinician' : 'Recipient') },
      // Recipient "Other": the name typed here is the recipient (`logPayload`). Next in the grid, so it sits under Type.
      { key: 'recipient_other', label: 'Other recipient', type: 'text', max: 150, placeholder: 'Enter name', requiredWhenShown: true, visibleWhen: (v) => v.recipient === OTHER_RECIPIENT, labelWhen: (v) => (isSent(v) ? `Other ${String(v.kind).toLowerCase()}` : 'Other recipient') },
      // Sits under Type in the grid; sent as the server's `routes` list (`logPayload`).
      { key: 'routes', label: 'Way of media', type: 'select', options: LETTER_ROUTES, requiredWhenShown: true, visibleWhen: isSent },
      // Start as the picked recipient's on file (the Recipient field fills them): a patient's email, a clinician's fax.
      { key: 'email_to', label: 'Email', type: 'text', max: 254, shape: 'email', requiredWhenShown: true, visibleWhen: (v) => sendsBy(v, 'email'), labelWhen: (v) => `${v.kind} Email` },
      { key: 'fax_to', label: 'Fax number', type: 'text', max: 20, shape: 'phone', requiredWhenShown: true, visibleWhen: (v) => sendsBy(v, 'fax'), labelWhen: (v) => `${v.kind} Fax number` },
      { key: 'subject', label: 'Subject', type: 'text', required: true, span: 2, max: 255 },
      { key: 'body', label: 'Content', type: 'textarea', required: true, span: 2, rows: [16, 30], max: 10000 },
      // The server requires when it was filed; the design has no control for it — the moment it is recorded.
      { key: 'sent_at', label: 'Sent', type: 'datetime', required: true, hidden: true, default: () => new Date().toISOString() },
      initials,
    ],
    // A sent letter is a record, not a draft (the server refuses edits too: `ROW_READ_ONLY`).
    editable: false,
  },
};

export const logLabel = (f: LogField, values: Record<string, unknown>) => f.labelWhen?.(values) ?? f.label;
export const isVisibleField =(f: LogField, values: Record<string, unknown>) => isVisible(f, values) && (f.visibleWhen?.(values) ?? true);
const isSelect = (f: LogField) => f.type === 'select' || f.type === 'dose' || f.type === 'person';

/** The field's own placeholder, or the shared rule (`fieldPlaceholder`). */
export const logPlaceholder = (f: LogField): string => f.placeholder ?? fieldPlaceholder(f.label, isSelect(f));

/** The drawer's zod schema, built from the field list: required, ranges, formats — messages from `msg`. */

export function buildLogSchema(fields: LogField[], day?: LogDay) {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const f of fields) {
    let rule: z.ZodTypeAny;
    if (f.type === 'toggle') rule = z.boolean();
    else if (f.type === 'yesno') rule = z.enum(['yes', 'no']);
    else if (f.type === 'number' || f.type === 'combo') {
      rule = z.string().trim().refine((v) => v === '' || (!Number.isNaN(Number(v))), msg.invalid(f.label))
        .refine((v) => v === '' || f.min === undefined || Number(v) >= f.min, msg.min(f.label, f.min ?? 0))
        .refine((v) => v === '' || f.max === undefined || Number(v) <= f.max, msg.max(f.label, f.max ?? 0));
    } else if (f.type === 'time' && f.hidden) rule = z.string();
    else if (f.type === 'time') rule = z.string().refine((v) => v === '' || isTime(v), msg.invalid(f.label));
    else if (f.type === 'date') rule = z.string().refine((v) => v === '' || isIsoDate(v), msg.invalid(f.label));
    else rule = z.string().trim();
    if ((f.type === 'text' || f.type === 'textarea' || f.type === 'initials' || f.type === 'person') && f.max) rule = (rule as z.ZodString).max(f.max, msg.maxLength(f.label, f.max));
    shape[f.key] = rule;
  }
  return z.object(shape).superRefine((values, ctx) => {
    for (const f of fields) {
      if (f.type === 'toggle' || f.type === 'yesno') continue;
      const required = f.required || (f.requiredWhenShown && isVisibleField(f, values));
      const value = String(values[f.key] ?? '').trim();
      const other = f.above ? fields.find((x) => x.key === f.above) : undefined;
      const otherValue = other ? String(values[other.key] ?? '').trim() : '';
      if (other && value && otherValue && Number(value) <= Number(otherValue)) {
        ctx.addIssue({ code: 'custom', path: [f.key], message: `${f.label} must be greater than ${other.label}.` });
      }
      if (f.notFuture && day && isTime(value) && isFutureTime(value, day)) {
        ctx.addIssue({ code: 'custom', path: [f.key], message: `${f.label} cannot be in the future.` });
      }
      if (required && value === '') {
        const message = isSelect(f) ? msg.select(logLabel(f, values)) : msg.required(logLabel(f, values));
        ctx.addIssue({ code: 'custom', path: [f.key], message });
      } else if (f.shape && value && isVisibleField(f, values) && !(f.shape === 'email' ? isEmail : isPhone)(value)) {
        ctx.addIssue({ code: 'custom', path: [f.key], message: msg.invalid(logLabel(f, values)) });
      } else if (f.amountOf && value && isVisibleField(f, values)) {
        const amount = parseAmount(value);
        if (!amount) {
          ctx.addIssue({ code: 'custom', path: [f.key], message: msg.invalid(f.label) });
          continue;
        }
        // The dose a custom dosage stands in for is the typed one.
        const ofRaw = String((values[f.amountOf] === CUSTOM_DOSE ? values.custom_dose : values[f.amountOf]) ?? '');
        const of = parseAmount(ofRaw);
        // ponytail: compared only in the same unit (or none given) — no mg↔mcg conversion.
        if (of && (!amount[1] || amount[1] === of[1]) && amount[0] > of[0]) {
          ctx.addIssue({ code: 'custom', path: [f.key], message: `${f.label} can't be more than the dose (${ofRaw.trim()}).` });
        }
      }
    }
  });
}

/** Form defaults for a new row, or the row being edited (numbers and nulls become strings for the inputs). */
export function logFormValues(fields: LogField[], row?: LogRow | null): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const f of fields) {
    const stored = row?.[f.key];
    if (f.type === 'toggle') out[f.key] = row ? Boolean(stored) : Boolean(typeof f.default === 'function' ? f.default() : f.default);
    else if (f.type === 'yesno') out[f.key] = (row ? Boolean(stored) : Boolean(typeof f.default === 'function' ? f.default() : f.default)) ? 'yes' : 'no';
    // A numeric select reopens on its option: the server's Decimal "2.0" is the "2" option.
    else if (row) out[f.key] = stored === undefined || stored === null ? '' : f.type === 'time' && !f.hidden ? String(stored).slice(0, 5) : f.numeric ? String(Number(stored)) : String(stored);
    else out[f.key] = String((typeof f.default === 'function' ? f.default() : f.default) ?? '');
  }
  // Medication administered: a dose that is not one of the drug's options was typed as a custom dosage — reopen it that way.
  // (The vial strength is not on the row, so a dose that was the vial's own reopens as custom too; it saves the same dose.)
  if (row && 'custom_dose' in out && out.dose && !doseOptions(String(out.name)).some((o) => o.value === out.dose)) {
    out.custom_dose = out.dose;
    out.dose = CUSTOM_DOSE;
  }
  return out;
}

/** What goes to the API: numbers as numbers, blanks as null, hidden waste fields cleared. */
export function logPayload(fields: LogField[], values: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const f of fields) {
    const visible = isVisibleField(f, values);
    const raw = values[f.key];
    if (f.type === 'toggle') out[f.key] = Boolean(raw);
    else if (f.type === 'yesno') out[f.key] = raw === 'yes';
    else if (!visible) out[f.key] = f.type === 'number' || f.type === 'combo' ? null : '';
    else if (f.type === 'number' || f.type === 'combo' || f.numeric) out[f.key] = raw === '' || raw === undefined ? null : Number(raw);
    else out[f.key] = raw ?? '';
  }
  if ('recipient_other' in out) {
    if (out.recipient === OTHER_RECIPIENT) out.recipient = out.recipient_other;
    delete out.recipient_other;
  }
  // Letters: the "Way of media" pick goes as `routes`, each with where it went ("both" is fax and email).
  if ('routes' in out) {
    const via = out.routes === 'both' ? ['fax', 'email'] : out.routes ? [String(out.routes)] : [];
    out.routes = via.map((v) => ({ via: v, to: v === 'fax' ? out.fax_to : out.email_to }));
    delete out.fax_to; delete out.email_to;
  }
  // Medication administered: a typed name has no cart row; a custom dosage is the dose itself.
  if ('medication' in out) out.medication = out.medication || null;
  if ('custom_dose' in out) {
    if (out.dose === CUSTOM_DOSE) out.dose = out.custom_dose;
    delete out.custom_dose;
  }
  return out;
}
