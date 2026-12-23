import type { Dayjs } from '../../../lib/dayjs';

/** The period picker every server-backed report shares. */
export const PERIOD_OPTIONS = [
  { value: 'week', label: 'Week' },
  { value: 'month', label: 'Month' },
  { value: 'quarter', label: 'Quarter' },
  { value: 'year', label: 'Year' },
  { value: 'custom', label: 'Custom range' },
];

// The location's business unit, as Settings → Locations sets it (= the billing practice's short name).
export const BUSINESS_OPTIONS = [
  { value: 'all', label: 'All businesses' },
  { value: 'Clinic', label: 'Clinic' },
  { value: 'ASC', label: 'ASC' },
];

/** Rows with no business (a visit with no location, unapplied patient credit) would vanish from Clinic and ASC, so they get their own choice. */
export const NO_BUSINESS = 'none';
export const BUSINESS_FILTER_OPTIONS = [...BUSINESS_OPTIONS, { value: NO_BUSINESS, label: 'Unassigned' }];
export const matchesBusiness = (row: { business_unit?: string | null }, business: string) =>
  business === 'all' || (row.business_unit || NO_BUSINESS) === business;

export const DAY = 'YYYY-MM-DD';
/** The server reads at most this many days per request (`MAX_REPORT_DAYS`). */
export const MAX_RANGE_DAYS = 366;

/** `[from, to)` around `date` for the chosen period; `custom` runs `date` through `end`, inclusive. */
export const periodRange = (period: string, date: Dayjs, end: Dayjs | null): [Dayjs, Dayjs] => {
  if (period === 'custom') {
    // A From moved past To reads as that one day, and a From moved a year back stops a year on:
    // never a range the server refuses.
    const start = date.startOf('day');
    const cap = start.add(MAX_RANGE_DAYS - 1, 'day');
    const last = !end || !end.isAfter(start) ? start : end.isAfter(cap) ? cap : end.startOf('day');
    return [start, last.add(1, 'day')];
  }
  if (period === 'quarter') {
    const start = date.month(date.month() - (date.month() % 3)).startOf('month');
    return [start, start.add(3, 'month')];
  }
  const unit = period as 'week' | 'month' | 'year';
  return [date.startOf(unit), date.startOf(unit).add(1, unit)];
};

/** "All …" first, then each distinct non-blank value, sorted (numbers by value: 9 before 45) — built from the rows, so every option matches one. */
export const optionsFor = (label: string, values: string[]) => [
  { value: 'all', label },
  ...[...new Set(values.filter((value) => value && value !== '—'))]
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
    .map((value) => ({ value, label: value })),
];
