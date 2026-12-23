import dayjs from '../../../lib/dayjs';
import { formatDate } from '../../../lib/formatters';
import { detectTimezone } from '../../../lib/timezones';
import type { ActivityProcedure, ActivityReportRow } from '../../../sdk/schemas';

/** What a blank provider / location / service / code reads as: counted and filterable, never dropped. */
export const NONE = 'None';
const TIMEZONE = detectTimezone();

/** One countable thing: a visit, or (Procedure & Patient Count) one CPT line of a visit. */
export interface CountItem {
  row: ActivityReportRow;
  procedure?: ActivityProcedure;
}

export interface CountDimension {
  key: string;
  label: string;
  /** "All …" in the filter. */
  plural: string;
  values: (item: CountItem) => readonly string[];
  /** Cell text for a value (Date shows MM-DD-YYYY but groups and sorts on YYYY-MM-DD). */
  format?: (value: string) => string;
  /** Fixed column width in px; the value wraps inside it instead of stretching the table. */
  width?: number;
  /** False: a column only (the period already narrows by date). */
  filterable?: false;
}

export interface CountMeasure {
  label: string;
  count: (items: CountItem[]) => number;
}

export interface CountReportConfig {
  name: string;
  title: string;
  items: (rows: ActivityReportRow[]) => CountItem[];
  dimensions: CountDimension[];
  /** Tiles and count columns; none = a plain list, one row per item. */
  measures: CountMeasure[];
  /** Set: one column at a time, picked by a Group by select starting here. Unset: every dimension is a column. */
  defaultGroupBy?: string;
}

/** One table row: a distinct combination of every column, and its counts. */
export interface CountRow {
  key: string;
  cells: string[];
  counts: number[];
}

/** The dimension's values for an item, blanks as "None" — so the unassigned are a group and a filter option. */
export const valuesOf = (dimension: CountDimension, item: CountItem): string[] => {
  const values = dimension.values(item).filter(Boolean);
  return values.length ? [...new Set(values)] : [NONE];
};

/**
 * The table: items with the same value in every column (all dimensions, or the
 * grouped one) make one row. A column with
 * several values (two diagnoses) shows them together, so each item sits in exactly
 * one row and the rows add up to the tiles' counts. Newest date first, then by the
 * other columns.
 */
export const countRows = (config: CountReportConfig, items: CountItem[], columns = config.dimensions): CountRow[] => {
  const buckets = new Map<string, { values: string[]; items: CountItem[] }>();
  items.forEach((item, index) => {
    const values = columns.map((dimension) => valuesOf(dimension, item).join(', '));
    const key = [...values, ...(config.measures.length ? [] : [index])].join('\u0001');
    const bucket = buckets.get(key) ?? { values, items: [] };
    bucket.items.push(item);
    buckets.set(key, bucket);
  });
  const date = columns.findIndex((dimension) => dimension.key === 'date');
  return [...buckets.entries()]
    .sort(([, a], [, b]) => (date >= 0 ? b.values[date].localeCompare(a.values[date]) : 0)
      || a.values.join('\u0001').localeCompare(b.values.join('\u0001'), undefined, { numeric: true }))
    .map(([key, bucket]) => ({
      key,
      cells: bucket.values.map((value, index) => columns[index].format?.(value) ?? value),
      counts: config.measures.map((measure) => measure.count(bucket.items)),
    }));
};

const visit = (key: string, label: string, plural: string, value: (row: ActivityReportRow) => string | readonly string[]): CountDimension => ({
  key, label, plural, values: ({ row }) => [value(row)].flat(),
});

const DATE: CountDimension = {
  ...visit('date', 'Date', 'Dates', (row) => dayjs(row.start_datetime).tz(TIMEZONE).format('YYYY-MM-DD')),
  format: formatDate,
  filterable: false,
};
const PROVIDER = visit('provider', 'Provider', 'Providers', (row) => row.provider_name);
const LOCATION = visit('location', 'Location', 'Locations', (row) => row.location_name);
const SERVICE = visit('service', 'Service', 'Services', (row) => row.service);

const completed = (rows: ActivityReportRow[]) => rows.filter((row) => row.status_code === 'completed');

/** Completed visits: date, provider, location and service (appointment type). */
export const SERVICE_COUNT: CountReportConfig = {
  name: 'service-count',
  title: 'Service Count',
  items: (rows) => completed(rows).map((row) => ({ row })),
  dimensions: [DATE, PROVIDER, LOCATION, SERVICE],
  measures: [],
};

/**
 * Completed visits' CPT lines: who, where, what was coded and the patient's
 * demographics. A visit with no CPT line is still a row, under CPT Code "None".
 */
export const PROCEDURE_PATIENT_COUNT: CountReportConfig = {
  name: 'procedure-patient-count',
  title: 'Procedure & Patient Count',
  items: (rows) => completed(rows).flatMap((row) =>
    row.procedures.length ? row.procedures.map((procedure) => ({ row, procedure })) : [{ row }]),
  dimensions: [
    DATE,
    PROVIDER,
    visit('referring', 'Referring Provider', 'Referring Providers', (row) => row.referring_providers),
    LOCATION,
    { ...visit('icd', 'ICD-10', 'ICD-10 Codes', (row) => row.diagnoses.map((code) => code.code)), width: 140 },
    {
      key: 'cpt', label: 'CPT Code', plural: 'CPT Codes', width: 110,
      values: ({ procedure }) => (procedure ? [procedure.code] : []),
    },
    visit('age', 'Age', 'Ages', (row) => (row.patient.age === null ? '' : String(row.patient.age))),
    visit('gender', 'Gender', 'Genders', (row) => row.patient.gender),
    visit('ethnicity', 'Ethnicity', 'Ethnicities', (row) => row.patient.ethnicity),
    visit('race', 'Race', 'Races', (row) => row.patient.race),
    visit('zip', 'ZIP Code', 'ZIP Codes', (row) => row.patient.zip.slice(0, 5)),
  ],
  measures: [],
};

/** No-shows, cancellations and reschedules. A visit moved and later cancelled counts in both. */
export const APPOINTMENT_COUNT: CountReportConfig = {
  name: 'appointment-count',
  title: 'Appointment Count',
  items: (rows) => rows
    .filter((row) => row.status_code === 'no_show' || row.status_code === 'cancelled' || row.rescheduled)
    .map((row) => ({ row })),
  dimensions: [DATE, PROVIDER, LOCATION, SERVICE],
  measures: [
    { label: 'No-shows', count: (items) => items.filter(({ row }) => row.status_code === 'no_show').length },
    { label: 'Cancelled', count: (items) => items.filter(({ row }) => row.status_code === 'cancelled').length },
    { label: 'Rescheduled', count: (items) => items.filter(({ row }) => row.rescheduled).length },
  ],
  defaultGroupBy: 'provider',
};
