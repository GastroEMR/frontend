import { formatDate } from '../../../lib/formatters';
import type {
  PatientAllergy, PatientClinicalSummary, PatientDiagnosis, PatientDocument, PatientMedicalHistory, PatientSocialHistory,
  PatientSurgicalHistory, PatientVital, SummaryMedications, TriageMedication,
} from '../../../sdk/schemas';
import { socialQuantity, toVitalRow } from '../../patients';
import type { NoteInsert, VisitNoteField } from '../constants/visit-note-templates';

export interface RailItem {
  /** The chart row's uuid where the item is one (Add to note links it to the visit by it). */
  key: string;
  text: string;
  meta?: string;
  /** What Copy writes into the note, when it is not `itemLine` — a diagnosis goes in as `CODE - Description`. */
  noteLine?: string;
  /** The note section this one item goes to, when it is not its section's (a social answer: Tobacco, Alcohol). */
  noteField?: string;
  /** No longer current (a Resolved condition): shown muted, with this tag, after the current ones. */
  pastTag?: string;
}

/** The visit note section each rail section copies into, by catalog field key. Vitals: see `VITALS_NOTE_FIELDS`. */
export const RAIL_NOTE_FIELD: Partial<Record<string, string>> = {
  diagnosis: 'impressions-diagnoses',
  allergies: 'allergies',
  medications: 'medications-current',
  medical: 'medical-conditions',
  surgical: 'surgical-procedures',
};

/** The vitals set goes to the note's single entry (picked as that row), else a row of its multiple-entries table,
 *  else (KAN-1951) a line under a free-text section the template titled for vitals ("Vitals:", "Vital Signs"). */
export const VITALS_NOTE_FIELDS = { single: 'vital-signs-single-entry', table: 'vital-signs-multiple-entries', text: 'vitals-text' } as const;

const VITALS_TITLE = /^vital(s|\s+signs?)?\b/i;

/** Where a social history answer goes when the note has no section of its own for it: a free-text box titled "Social History". */
export const SOCIAL_NOTE_TEXT = 'social-history-text';
const SOCIAL_TITLE = /^social(\s+history)?\b/i;

/** The note field Copy writes `key` into: placed from that catalog field, else titled so, else (vitals) a vitals text box. */
export const findNoteField = (fields: VisitNoteField[], key: string) =>
  fields.find((row) => row.source === key) ?? fields.find((row) => row.label === key)
  ?? fields.find((row) => (row.type === 'textarea' || row.type === 'text')
    && ((key === VITALS_NOTE_FIELDS.text && VITALS_TITLE.test(row.label.trim())) || (key === SOCIAL_NOTE_TEXT && SOCIAL_TITLE.test(row.label.trim()))));

/** Social history answers that have a note section of their own, by question label. */
const SOCIAL_NOTE_FIELD: Partial<Record<string, string>> = {
  'Tobacco Use': 'tobacco', 'Alcohol Use': 'alcohol', Caffeine: 'caffeine', Exercise: 'exercise', 'Physical Activity': 'exercise',
};

/** A vitals set as a row of the note's multiple-entries table (columns `time, blood_pressure, pulse, temperature, respiration, spo2, note`). */
export const vitalTableRow = (row: PatientVital, note = '') => [
  row.recorded_time?.slice(0, 5) ?? '', row.blood_pressure ?? '', row.pulse == null ? '' : String(row.pulse),
  row.temperature ?? '', row.respiratory_rate == null ? '' : String(row.respiratory_rate), '', note,
];

const SET_ROW = /^Vital \d+$/;

/**
 * An infusion note's vitals table, following the visit's sets: a row per set (its note cell
 * "Vital 1".."Vital N", oldest first), then any row written in by hand. Rows an earlier pass
 * filled from the sets are replaced, so an edited or added set never shows twice.
 */
export function vitalsTableFromSets(current: string[][], sets: PatientVital[]): string[][] {
  const fromSets = sets.map((set, index) => vitalTableRow(set, `Vital ${index + 1}`));
  // A set already pasted by hand (the rail's Copy of the latest set) is that set's row, not another.
  const readings = (row: string[]) => row.slice(0, 5).join('|');
  const known = new Set(fromSets.map(readings));
  const typed = current.filter((row) => !SET_ROW.test(row[row.length - 1] ?? '')
    && row.some((cell) => cell.trim() !== '') && !known.has(readings(row)));
  return [...fromSets, ...typed];
}

/** Sections whose items are chart rows, so adding one links that row to the visit. */
export const LINKABLE_SECTIONS = new Set(['diagnosis', 'allergies', 'medical', 'surgical', 'social']);

/** The line one item adds to the note. */
export const noteLineOf = (item: RailItem) => item.noteLine ?? itemLine(item);

export interface RailSection {
  id: string;
  label: string;
  items: RailItem[];
  loading: boolean;
  /** The read failed — said so, never shown as an empty section. */
  failed?: boolean;
  /** The role may not read this section (403): said so, and the note goes on without it. */
  denied?: boolean;
  /** Rows the chart holds beyond the ones read here (the rail reads one page). */
  more?: number;
  /** One line under the heading saying where the rows came from. */
  note?: string;
  /** A short state beside the heading (a past visit's Draft / Signed). */
  tag?: string;
  /** Vitals only: the set its items read (the latest; the rail lists every set), which Copy writes into the note whole. */
  vitals?: PatientVital;
}

const BLANK = '—';
const join = (...parts: (string | null | undefined | false)[]) => parts.filter(Boolean).join(' · ');
const since = (iso?: string | null) => (iso ? `since ${formatDate(iso)}` : '');

/** One row as the clipboard gets it: "Text — meta". */
export const itemLine = (item: RailItem) => (item.meta ? `${item.text} — ${item.meta}` : item.text);

/** A whole section as one paste (design `sectionText`): "Label: a — x; b — y." */
export const sectionText = (section: Pick<RailSection, 'label' | 'items'>) => `${section.label}: ${section.items.map(itemLine).join('; ')}.`;

/** What the triage recorded for this visit, in the order the nurse entered it. */
export const medicationItems = (rows: TriageMedication[]): RailItem[] => rows.map((m, index) => ({
  key: `${index}-${m.name}`, text: m.name ?? BLANK, meta: join(m.dose, m.frequency),
}));

export const diagnosisItems = (rows: PatientDiagnosis[]): RailItem[] => rows.map((d) => {
  const status = d.status || 'Active';
  const standing = d.resolve_date ? `Resolved ${formatDate(d.resolve_date)}` : `${status} ${since(d.onset_date)}`.trim();
  return { key: d.uuid, text: d.icd_description, meta: join(d.icd_code, d.diagnosis_type, standing), noteLine: `${d.icd_code} - ${d.icd_description}` };
});

export const allergyItems = (rows: PatientAllergy[]): RailItem[] => rows.map((a) => ({
  key: a.uuid, text: a.allergen, meta: join(a.allergy_type, a.severity, a.reaction),
}));

const CONDITION_ORDER = ['Active', 'Chronic', 'Resolved'];
const conditionRank = (status?: string) => {
  const at = CONDITION_ORDER.indexOf(status || 'Active');
  return at < 0 ? CONDITION_ORDER.length : at;
};

/** Current conditions first (Active, then Chronic), Resolved last and marked so; the API's order within each. */
export const medicalItems = (rows: PatientMedicalHistory[]): RailItem[] => [...rows]
  .sort((a, b) => conditionRank(a.status) - conditionRank(b.status))
  .map((h) => ({
    key: h.uuid, text: h.condition, meta: join(`${h.status || 'Active'} ${since(h.onset_date)}`.trim(), h.note),
    ...(h.status === 'Resolved' ? { pastTag: 'Resolved' } : {}),
  }));

export const surgicalItems = (rows: PatientSurgicalHistory[]): RailItem[] => rows.map((s) => ({
  key: s.uuid, text: s.procedure, meta: join(s.procedure_date && formatDate(s.procedure_date), s.surgeon, s.facility, s.note),
}));

export const socialItems = (rows: PatientSocialHistory[]): RailItem[] => rows.map((h) => ({
  key: h.uuid, text: join(h.problem_type, h.response), meta: join(socialQuantity(h), h.detail),
  noteField: SOCIAL_NOTE_FIELD[h.problem_type],
}));

export const documentItems = (rows: PatientDocument[]): RailItem[] => rows.map((d) => ({
  key: d.uuid, text: d.name, meta: join(d.document_type, d.created_at && formatDate(d.created_at)),
}));

/** One vitals set, one measurement per row (design: "BP 118/74 mmHg" / "Today, 08:02"); blanks skipped.
 *  `withWhen: false` leaves the date off each row, for a set already headed by it. */
export function vitalItems(latest: PatientVital | undefined, withWhen = true): RailItem[] {
  if (!latest) return [];
  const v = toVitalRow(latest);
  const when = withWhen && join(v.date, v.time !== BLANK && v.time);
  const rows: [string, string, string, string][] = [
    ['bp', 'BP', v.bloodPressure === BLANK ? BLANK : `${v.bloodPressure} mmHg`, v.notes.bloodPressure],
    ['pulse', 'Pulse', v.pulse === BLANK ? BLANK : `${v.pulse} bpm`, v.notes.pulse],
    ['temperature', 'Temp', v.temperature === BLANK ? BLANK : `${v.temperature} °F`, v.notes.temperature],
    ['respiratory', 'Resp', v.respiratoryRate === BLANK ? BLANK : `${v.respiratoryRate} /min`, v.notes.respiratoryRate],
    ['pain', 'Pain', v.pain === BLANK ? BLANK : `${v.pain}/10`, v.notes.pain],
    ['height', 'Height', v.height, v.notes.height],
    ['weight', 'Weight', v.weight, v.notes.weight],
    ['bmi', 'BMI', v.bmi, v.notes.bmi],
  ];
  return rows.filter(([, , value]) => value !== BLANK).map(([key, label, value, note]) => ({ key, text: `${label} ${value}`, meta: join(when, note) }));
}

/** Where the medication list came from: this visit's triage, or the latest one that recorded a list. */
export const medicationSource = (meds: SummaryMedications, appointmentUuid?: string): string | undefined => {
  if (!meds.source_appointment) return undefined;
  if (meds.source_appointment === appointmentUuid) return 'This visit';
  return meds.source_date ? `From triage on ${formatDate(meds.source_date)}` : 'From an earlier triage';
};

type Paged<T> = { count: number; results: T[] };
const paged = <T,>(id: string, label: string, page: Paged<T>, toItems: (rows: T[]) => RailItem[]): RailSection => ({
  id, label, loading: false, items: toItems(page.results), more: Math.max(0, page.count - page.results.length),
});

/**
 * The rail's sections from the one clinical-summary read, in the design's
 * order. A section the account may not read (`null`) is left out; an empty one
 * is kept — whether it shows is the rail's call. Vitals (the latest set by
 * design) and medications (one visit's whole list) never page.
 */
export function railSections(summary: PatientClinicalSummary, appointmentUuid?: string): RailSection[] {
  const sections: RailSection[] = [
    paged('diagnosis', 'Diagnosis', summary.diagnoses, diagnosisItems),
    paged('allergies', 'Allergies', summary.allergies, allergyItems),
    {
      id: 'medications', label: 'Current Medications', loading: false, items: medicationItems(summary.medications.results),
      note: medicationSource(summary.medications, appointmentUuid),
    },
    paged('medical', 'Medical History', summary.medical_history, medicalItems),
    paged('surgical', 'Surgical History', summary.surgical_history, surgicalItems),
    paged('social', 'Social History', summary.social_history, socialItems),
  ];
  if (summary.vitals) sections.push({ id: 'vitals', label: 'Vitals', loading: false, items: vitalItems(summary.vitals.results[0]), vitals: summary.vitals.results[0] });
  if (summary.documents) sections.push(paged('documents', 'Documents', summary.documents, documentItems));
  return sections;
}

/** One write Copy tries: into `field`, as `insert`; the first that the note accepts wins. */
export interface CopyTry { field: string; insert: NoteInsert }
/** A step of Copy: the items it carries and where they may go, in order of preference. */
export interface CopyStep { items: RailItem[]; tries: CopyTry[] }

/**
 * Where each copied item goes in the note — the one decision behind the rail's Copy. A vitals set
 * goes whole, to the single entry (as that row) or else a row of the multiple-entries table; any
 * other item to its own section (`noteField`: a social answer, a past visit's question) or its
 * section's (`RAIL_NOTE_FIELD`). A step with no tries has nowhere to go: it is copied to the
 * clipboard and said so.
 */
export function copyPlan(section: Pick<RailSection, 'id' | 'vitals'>, items: RailItem[], vitalLine: (row: PatientVital) => string): CopyStep[] {
  if (section.id === 'vitals') {
    const row = section.vitals;
    return [{
      items,
      tries: row ? [
        { field: VITALS_NOTE_FIELDS.single, insert: { line: vitalLine(row) } },
        { field: VITALS_NOTE_FIELDS.table, insert: { row: vitalTableRow(row) } },
        { field: VITALS_NOTE_FIELDS.text, insert: { lines: [vitalLine(row)] } },
      ] : [],
    }];
  }
  const byField = new Map<string | undefined, RailItem[]>();
  for (const item of items) {
    const field = item.noteField ?? RAIL_NOTE_FIELD[section.id];
    byField.set(field, [...(byField.get(field) ?? []), item]);
  }
  return [...byField].map(([field, group]) => ({
    items: group,
    // A social answer falls back to a "Social History" text box when its own section is missing.
    tries: [field, section.id === 'social' ? SOCIAL_NOTE_TEXT : undefined]
      .filter((key): key is string => Boolean(key))
      .map((key) => ({ field: key, insert: { lines: group.map(noteLineOf) } })),
  }));
}
