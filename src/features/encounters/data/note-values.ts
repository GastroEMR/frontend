import dayjs, { type Dayjs } from '../../../lib/dayjs';
import customParseFormat from 'dayjs/plugin/customParseFormat';
import { DATE_FORMAT, formatDate, formatTime } from '../../../lib/formatters';
import type { PatientVital } from '../../../sdk/schemas';
import type { VisitNoteField } from '../constants/visit-note-templates';

dayjs.extend(customParseFormat);

/** What a `date` row stores. */
export const NOTE_DATE = 'YYYY-MM-DD';
// Shapes older notes saved before the row was a date: the facts' own wording.
const LEGACY_DATE_FORMATS = [DATE_FORMAT, 'MM/DD/YYYY', 'D MMM YYYY · h:mm A'];

/** The date a stored value names, or null. A trailing " (46)" / " (46 yrs)" is the age an older note printed. */
export function parseNoteDate(text: string): Dayjs | null {
  const bare = text.trim().replace(/\s*\(\d+( yrs)?\)$/, '');
  if (!bare) return null;
  for (const format of [NOTE_DATE, ...LEGACY_DATE_FORMATS]) {
    const parsed = dayjs(bare, format, true);
    if (parsed.isValid()) return parsed;
  }
  return null;
}

/** A header value as the note prints it: a date in the platform's format (DOB with the age), anything else as stored. */
export function displayAutoValue(field: Pick<VisitNoteField, 'control' | 'source'>, value: string): string {
  if (field.control !== 'date') return value;
  const date = parseNoteDate(value);
  if (!date) return value;
  const age = field.source === 'patient-date-of-birth' ? ` (${dayjs().diff(date, 'year')} yrs)` : '';
  return `${formatDate(date.format(NOTE_DATE))}${age}`;
}

/** A lookup's stored lines (the picked rows' labels, one per line): which are options (re-selected) and which are not (legacy text, shown as is). */
export function splitLookupValue(value: string, isOption: (line: string) => boolean) {
  const lines = value.split('\n').map((line) => line.trim()).filter(Boolean);
  return { selected: lines.filter(isOption), extra: lines.filter((line) => !isOption(line)) };
}

/** The stored value after a pick: selected labels first, unmatched legacy lines kept. */
export const joinLookupValue = (selected: string[], extra: string[]) => [...selected, ...extra].join('\n');

/**
 * A vitals answer as a table (KAN-1933): each stored `vitalLabel` line ("date · BP 118/74 · Pulse 72 · …")
 * is a row, a column per reading; `other` is any line not of that shape (typed text), shown as it is.
 */
export function vitalsGrid(value: string) {
  const lines = value.split('\n').map((line) => line.trim()).filter(Boolean);
  const entries = lines.map((line) => line.split(' · ')).filter((parts) => parts[1]?.startsWith('BP '));
  const other = lines.filter((line) => !line.split(' · ')[1]?.startsWith('BP '));
  if (!entries.length) return { columns: [], rows: [], other };
  const columns = ['Recorded', ...entries[0].slice(1).map((part) => part.split(' ')[0])];
  const rows = entries.map(([when, ...readings]) => [when, ...readings.map((part) => part.slice(part.indexOf(' ') + 1))]);
  return { columns, rows, other };
}

/**
 * The date boxes showing what they must not save (KAN-1817), by field key: a
 * complaint adds the key, `null` (resolved) removes it. The same set comes back
 * when nothing changed, so a repeated report does not re-render the note.
 */
export function nextBadDates(current: ReadonlySet<string>, key: string, message: string | null): ReadonlySet<string> {
  if (Boolean(message) === current.has(key)) return current;
  const next = new Set(current);
  if (message) next.add(key);
  else next.delete(key);
  return next;
}

const text = (value: string | number | null | undefined) => (value == null ? '' : String(value));
/** A vital set's columns; only those some set took are printed. */
const VITAL_COLUMNS: [string, (row: PatientVital) => string][] = [
  ['Time', (row) => (row.recorded_time ? formatTime(row.recorded_time) : '')],
  ['BP', (row) => text(row.blood_pressure)],
  ['Pulse', (row) => text(row.pulse)],
  ['Temp', (row) => text(row.temperature)],
  ['Resp', (row) => text(row.respiratory_rate)],
  ['Ht (in)', (row) => text(row.height_in)],
  ['Wt (lb)', (row) => text(row.weight_lb)],
  ['BMI', (row) => text(row.bmi)],
  ['Pain', (row) => text(row.pain_score)],
];

/** The visit's vital sets as Vital 1..N (KAN-2621), in the order the visit's Vitals panel numbers them. */
export function visitVitalsGrid(sets: PatientVital[]) {
  const taken = VITAL_COLUMNS.filter(([, read]) => sets.some((row) => read(row) !== ''));
  return {
    columns: ['Vital', ...taken.map(([label]) => label)],
    rows: sets.map((row, index) => [`Vital ${index + 1}`, ...taken.map(([, read]) => read(row))]),
  };
}
