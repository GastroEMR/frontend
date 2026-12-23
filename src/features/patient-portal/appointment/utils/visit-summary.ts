import dayjs from '../../../../lib/dayjs';
import { DATETIME_FORMAT } from '../../../../lib/formatters';
import { columnLabel } from '../../../../lib/note-layout';
import type { SummaryProcedure } from '../../../../sdk/schemas';
import { vitalsGrid, type VisitNoteTemplate, type VisitNoteValue } from '../../../encounters';

/** One labelled fact: a small grey label over its value, an optional quieter line under it. */
export interface BandCell {
  label: string;
  value: string;
  note?: string;
  /** Takes the whole width — prose sitting under short facts. */
  full?: boolean;
}

export type SummaryBlock =
  | { kind: 'band'; cells: BandCell[] }
  | { kind: 'prose'; items: { label: string; text: string }[] }
  /** `labelled`: show the group label even when it is the only one (a procedure card's Findings, Recommendations). */
  | { kind: 'list'; groups: { label: string; lines: string[] }[]; labelled?: boolean }
  | { kind: 'table'; label: string; columns: string[]; rows: string[][] }
  | { kind: 'photos'; label: string; photos: { uuid: string; caption: string }[] };

export interface SummaryCard {
  /** A note section's id, or `procedure-<n>` for a signed report's card. */
  id: string;
  title: string;
  blocks: SummaryBlock[];
}

type CardId = 'talked' | 'measured' | 'treating' | 'medications' | 'care' | 'tests' | 'next' | 'history' | 'more';

/**
 * The design's sections, in its order (fadel-gastro-ehr patient/visit-summary). Only what the signed
 * note holds fills them — a card with nothing in it is left out rather than saying something the note
 * does not (no "nothing was measured", no invented "started / stopped").
 */
const CARD_TITLES: Record<CardId, string> = {
  talked: 'What we talked about',
  measured: 'What we measured',
  treating: 'What we are treating',
  medications: 'Medications',
  care: 'How to look after yourself',
  tests: 'Tests we ordered',
  next: 'Upcoming procedure and next steps',
  history: 'Your health history',
  more: 'More from your visit',
};

/** Where each catalog field (`settings/documents/fields.py`) is read on the summary. Anything else answered goes to `more`. */
const CARD_OF: Record<string, CardId> = {
  'chief-complaint': 'talked', 'history-of-present-illness': 'talked', subjective: 'talked',
  'review-of-systems': 'talked', 'physical-exam': 'talked', assessment: 'talked', indications: 'talked',
  complications: 'talked', 'risk-medical-necessity': 'talked',
  'vital-signs-single-entry': 'measured', 'vital-signs-multiple-entries': 'measured',
  'impressions-diagnoses': 'treating',
  'medications-current': 'medications', 'medication-for-ibd': 'medications', 'cimzia-dosing': 'medications',
  'iron-dosing': 'medications', 'stelara-injection-2': 'medications', 'remicade-infusion': 'medications',
  'pre-infusion-medications': 'medications', 'intra-infusion-medications': 'medications', 'post-infusion-medications': 'medications',
  'patient-discharge': 'care', notes: 'care', 'additional-notes': 'care', comment: 'care',
  orders: 'tests', labs: 'tests', 'diagnostic-studies': 'tests',
  'future-appointments': 'next',
  'medical-conditions': 'history', 'surgical-procedures': 'history', allergies: 'history', immunizations: 'history',
  'family-history': 'history', alcohol: 'history', tobacco: 'history', drugs: 'history', exercise: 'history',
  caffeine: 'history', 'marital-status': 'history', occupation: 'history',
};

/** Header rows the Visit Details card already says from the appointment (or that are the patient's own identity). */
const SHOWN_ELSEWHERE = new Set([
  'service-date', 'patient-name', 'patient-record-number', 'patient-gender', 'patient-date-of-birth', 'providers',
]);

/** Header rows that are facts about the visit: printed in Visit Details when the clinician filled them. */
export const VISIT_DETAIL_SOURCES = new Set(['referring-physicians', 'nurses', 'staff']);

/** The note's vitals line names, in words a patient reads (`vitalLabel`: "BP 118/76 · Pulse 72 · Ht 68 in …"). */
const VITAL_NAMES: Record<string, string> = {
  Recorded: 'Recorded', BP: 'Blood pressure', Pulse: 'Pulse', Temp: 'Temperature', RR: 'Breathing rate',
  Ht: 'Height', Wt: 'Weight', BMI: 'BMI', Pain: 'Pain score',
};

const lines = (text: string) => text.split('\n').map((line) => line.trim()).filter(Boolean);
const filledRows = (rows: string[][]) => rows.filter((row) => row.some((cell) => (cell ?? '').trim() !== ''));

/** "K21.9 - GERD without esophagitis" → the code as the label, the name as the value. */
const codeCell = (line: string, fallback: string): BandCell => {
  const match = /^(\S+)\s+[-—]\s+(.+)$/.exec(line);
  return match ? { label: match[1], value: match[2] } : { label: fallback, value: line };
};

function vitalsBlocks(label: string, value: string): SummaryBlock[] {
  const { columns, rows, other } = vitalsGrid(value);
  const blocks: SummaryBlock[] = [];
  if (rows.length === 1) {
    // One set of readings: the design's band, a cell per reading the nurse took.
    const cells = columns
      .map((column, index) => ({ label: VITAL_NAMES[column] ?? column, value: rows[0][index] ?? '' }))
      .filter((cell) => cell.value && cell.value !== '—');
    if (cells.length) blocks.push({ kind: 'band', cells });
  } else if (rows.length > 1) {
    blocks.push({ kind: 'table', label, columns: columns.map((column) => VITAL_NAMES[column] ?? column), rows });
  }
  if (other.length) blocks.push({ kind: 'prose', items: [{ label, text: other.join('\n') }] });
  return blocks;
}

/**
 * One signed procedure report as a card, every field the provider's report form holds, in the form's order and
 * with its labels (KAN-2656): procedures with code, modifiers and units; indication and ICD-10 codes; bowel
 * preparation, Procedure Details, blood loss and complications; findings; biopsies; impression; recommendations;
 * photos; the endoscopist's signature. A blank field is left out rather than printed as "—".
 */
export function procedureCard(report: SummaryProcedure, index: number): SummaryCard {
  const blocks: SummaryBlock[] = [];
  if (report.procedures.length) {
    blocks.push({
      kind: 'table', label: 'Procedures performed', columns: ['Code', 'Procedure', 'Modifiers', 'Units'],
      rows: report.procedures.map((p) => [p.code, p.name, p.modifiers.join(', ') || '—', String(p.units)]),
    });
  }
  if (report.indication.trim()) blocks.push({ kind: 'band', cells: [{ label: 'Diagnostic Indication', value: report.indication, full: true }] });
  if (report.diagnoses.length) {
    blocks.push({ kind: 'table', label: 'Diagnosis Codes (ICD-10)', columns: ['Code', 'Description'], rows: report.diagnoses.map((d) => [d.code, d.description]) });
  }
  if (report.rows.length) blocks.push({ kind: 'band', cells: report.rows.map((row) => ({ label: row.label, value: row.value })) });
  if (report.findings.length) blocks.push({ kind: 'list', labelled: true, groups: [{ label: 'Findings', lines: report.findings }] });
  if (report.biopsies.length) {
    blocks.push({
      kind: 'table', label: 'Biopsies / Specimens', columns: ['Label', 'Location', 'Instruments'],
      rows: report.biopsies.map((b) => [b.label || '—', b.location || '—', b.instruments.join(', ') || '—']),
    });
  }
  if (report.impression.trim()) blocks.push({ kind: 'band', cells: [{ label: 'Impression / Summary', value: report.impression, full: true }] });
  if (report.recommendations.length) blocks.push({ kind: 'list', labelled: true, groups: [{ label: 'Recommendations', lines: report.recommendations }] });
  if (report.photos.length) blocks.push({ kind: 'photos', label: 'Procedure Photos', photos: report.photos });
  const signature: BandCell[] = [
    ...(report.signed_name ? [{ label: 'Endoscopist', value: report.signed_name }] : []),
    ...(report.signed_at ? [{ label: 'Signed', value: dayjs(report.signed_at).format(DATETIME_FORMAT) }] : []),
  ];
  if (signature.length) blocks.push({ kind: 'band', cells: signature });
  return { id: `procedure-${index}`, title: `Your procedure — ${report.title}`, blocks };
}

/**
 * The patient-facing summary of a signed visit: a card per signed procedure report (`procedureCard`), then every
 * answered note field grouped into the design's sections by its catalog key.
 */
export function buildVisitSummary(
  template: VisitNoteTemplate | null,
  values: Record<string, VisitNoteValue>,
  procedures: SummaryProcedure[] = [],
): SummaryCard[] {
  const blocks = new Map<CardId, SummaryBlock[]>();
  const add = (card: CardId, block: SummaryBlock) => blocks.set(card, [...(blocks.get(card) ?? []), block]);
  // Consecutive cells of a card share one band, so the facts pack across the width as in the design.
  const addCell = (card: CardId, cell: BandCell) => {
    const list = blocks.get(card) ?? [];
    const last = list[list.length - 1];
    if (last?.kind === 'band') last.cells.push(cell);
    else blocks.set(card, [...list, { kind: 'band', cells: [cell] }]);
  };

  const fields = template ? template.sections.flatMap((section) => section.fields) : [];
  for (const field of fields) {
    const value = values[field.key];
    const source = field.source ?? '';
    if (value === undefined || SHOWN_ELSEWHERE.has(source) || VISIT_DETAIL_SOURCES.has(source)) continue;
    const card = CARD_OF[source] ?? 'more';

    if (Array.isArray(value)) {
      const rows = filledRows(value);
      if (rows.length) add(card, { kind: 'table', label: field.label, columns: (field.columns ?? []).map(columnLabel), rows });
      continue;
    }
    const text = value.trim();
    if (!text) continue;

    if (field.control === 'vitals') {
      vitalsBlocks(field.label, text).forEach((block) => add(card, block));
    } else if (field.control === 'icd' || field.control === 'cpt') {
      lines(text).forEach((line) => addCell(card, codeCell(line, field.label)));
    } else if (card === 'talked') {
      add(card, { kind: 'prose', items: [{ label: field.label, text }] });
    } else if (card === 'care' || card === 'next') {
      add(card, { kind: 'list', groups: [{ label: field.label, lines: lines(text) }] });
    } else {
      addCell(card, { label: field.label, value: text });
    }
  }
  const procedureCards = procedures.map(procedureCard).filter((card) => card.blocks.length);
  return [
    ...procedureCards,
    ...(Object.keys(CARD_TITLES) as CardId[])
      .filter((id) => blocks.get(id)?.length)
      .map((id) => ({ id, title: CARD_TITLES[id], blocks: mergeAdjacent(blocks.get(id) ?? []) })),
  ];
}

/** Prose and list blocks in a row read as one: their items under one another, not a gap per field. */
function mergeAdjacent(list: SummaryBlock[]): SummaryBlock[] {
  return list.reduce<SummaryBlock[]>((merged, block) => {
    const last = merged[merged.length - 1];
    if (last?.kind === 'prose' && block.kind === 'prose') last.items.push(...block.items);
    else if (last?.kind === 'list' && block.kind === 'list') last.groups.push(...block.groups);
    else merged.push(block.kind === 'band' ? { ...block, cells: [...block.cells] } : block);
    return merged;
  }, []);
}

/** A value long enough to be read rather than scanned: the band gives every cell the wider track (the design's SHORT_VALUE). */
export const isWideBand = (cells: BandCell[]) => cells.some((cell) => cell.value.length > 32 || Boolean(cell.note) || cell.value.includes('\n'));
