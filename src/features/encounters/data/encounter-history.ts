import type { EncounterHistory, EncounterHistoryReport, EncounterTriage } from '../../../sdk/schemas';
import { clinicTime } from '../../schedule/data/clinic-time';
import { isTableValue, type VisitNoteTemplate, type VisitNoteValue } from '../constants/visit-note-templates';
import { displayAutoValue } from './note-values';
import { itemLine, type RailItem } from './clinical-rail-sections';
import { DATE_FORMAT } from '../../../lib/formatters';

/** One past visit in the rail's Encounter tab: a heading and the lines it copies. */
export interface HistoryEntry {
  key: string;
  at: string;
  label: string;
  status: string;
  items: RailItem[];
}

/** What `useVisitNote` files beside the answers: a section's printed list. Not something anyone wrote. */
const PRINTED_LIST = ' — items';

const answerLines = (label: string, value: unknown): RailItem[] => {
  if (label.endsWith(PRINTED_LIST)) return [];
  if (isTableValue(value as VisitNoteValue)) {
    return (value as string[][])
      .map((row) => row.map((cell) => cell.trim()).filter(Boolean).join(' | '))
      .filter(Boolean)
      .map((row, index) => ({ key: `${label}-${index}`, text: label, meta: row, noteField: label, noteLine: row }));
  }
  const text = typeof value === 'string' ? value.trim() : '';
  // An answer equal to its own question is a section heading the note filed under that key.
  // Copy puts the answer into the current note's section of the same label.
  return text && text !== label ? [{ key: label, text: label, meta: text, noteField: label, noteLine: text }] : [];
};

/**
 * A clinic visit note's answers as lines, in the form's order when its
 * template is known. `answers` is jsonb, which re-sorts its keys, so key order
 * is not the order the clinician wrote in; answers no field claims come last.
 */
export function visitNoteLines(answers: Record<string, unknown>, template?: VisitNoteTemplate | null): RailItem[] {
  const fields = template ? template.sections.flatMap((section) => section.fields) : [];
  const fieldByLabel = new Map(fields.map((field) => [field.label, field]));
  const labels = [...new Set([...fields.map((field) => field.label).filter((label) => label in answers), ...Object.keys(answers)])];
  return labels.flatMap((label) => {
    const field = fieldByLabel.get(label);
    const value = answers[label];
    // A header row prints as the note does — a stored ISO date in the platform's format.
    const shown = field?.type === 'auto' && typeof value === 'string' ? displayAutoValue(field, value) : value;
    return answerLines(label, shown);
  });
}

const KIND_LABEL: Record<string, string> = { colonoscopy: 'Colonoscopy', egd: 'EGD', sigmoidoscopy: 'Sigmoidoscopy' };

/** One procedure report as lines: what was done, what was found, what comes next. */
export function procedureLines(report: EncounterHistoryReport, withHeading = false): RailItem[] {
  const line = (key: string, text: string, meta?: string): RailItem[] => (
    meta?.trim() ? [{ key: `${report.kind}-${key}`, text, meta: meta.trim(), noteField: text, noteLine: meta.trim() }] : []
  );
  return [
    ...(withHeading ? [{ key: `${report.kind}-heading`, text: `${KIND_LABEL[report.kind] ?? 'Procedure'} report` }] : []),
    ...line('procedures', 'Procedures', report.procedures_performed.join(', ')),
    ...line('indication', 'Indication', report.indication),
    ...report.findings.flatMap((finding, index) => line(`finding-${index}`, `Finding ${index + 1}`, finding)),
    ...line('impression', 'Impression', report.impression),
    ...report.recommendations.flatMap((r, index) => line(`recommendation-${index}`, 'Recommendation', r)),
    ...line('complications', 'Complications', report.complications),
  ];
}

const visitLabel = (iso: string, tz: string | null | undefined, what: string, who: string) =>
  [clinicTime(iso, tz).format(DATE_FORMAT), what, who].filter(Boolean).join(' · ');

const titleCase = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/**
 * The patient's other visits, newest first: procedure encounters (one entry
 * each, every report inside it) and clinic visit notes. The visit the rail is
 * open on is left out — its content is on the screen beside it.
 */
export function historyEntries(
  procedures: readonly EncounterHistory[],
  notes: readonly EncounterTriage[],
  currentAppointment: string,
  templates: readonly VisitNoteTemplate[] = [],
): HistoryEntry[] {
  const fromProcedures = procedures.filter((e) => e.appointment !== currentAppointment).map((e): HistoryEntry => ({
    key: `procedure-${e.uuid}`,
    at: e.start_datetime,
    label: visitLabel(e.start_datetime, e.timezone, e.procedure_name || 'Procedure', e.provider_name),
    status: titleCase(e.status),
    items: e.reports.flatMap((report) => procedureLines(report, e.reports.length > 1)),
  }));
  const fromNotes = notes.filter((n) => n.appointment !== currentAppointment).map((n): HistoryEntry => {
    const template = templates.find((t) => t.id === n.template) ?? templates.find((t) => t.title === n.form_name);
    return {
      key: `note-${n.uuid}`,
      at: n.visit.start_datetime,
      label: visitLabel(n.visit.start_datetime, n.visit.timezone, n.form_name || n.visit.appointment_type?.name, n.visit.provider?.name),
      status: titleCase(n.status),
      items: visitNoteLines((n.answers ?? {}) as Record<string, unknown>, template),
    };
  });
  return [...fromProcedures, ...fromNotes].sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
}

/** A whole visit as one paste: its heading, then a line per answer — line breaks kept, unlike `sectionText`. */
export const entryText = (entry: Pick<HistoryEntry, 'label' | 'items'>) => [entry.label, ...entry.items.map(itemLine)].join('\n');
