/**
 * Shared display formatters. Single home so screens render identical values —
 * previously formatDate/formatPhone were copy-pasted (and had drifted) across
 * the prospects and appointments tables.
 */
import dayjs, { type Dayjs } from './dayjs';

/**
 * The one date format the portal displays dates in: MM-DD-YYYY.
 *
 * US order, because this is a US practice — a clinic reading 03-11-2025 means
 * March 11th. Every screen and every picker takes its format from here rather
 * than restating it, so a date cannot mean one thing in a table and another in
 * the field that edits it.
 */
export const DATE_FORMAT = 'MM-DD-YYYY';
/** The one time format: 12-hour with AM/PM, e.g. 02:25 PM. */
export const TIME_FORMAT = 'hh:mm A';
/** Date and time together: `MM-DD-YYYY hh:mm A`, e.g. 12-20-2025 02:25 PM. */
export const DATETIME_FORMAT = `${DATE_FORMAT} ${TIME_FORMAT}`;

/** MM-DD-YYYY (e.g. 12-31-2019); em dash for empty/invalid input. */
export function formatDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  // dayjs parses date-only strings in LOCAL time. `new Date('2019-12-31')`
  // parses as UTC midnight, which renders as the previous day in negative-UTC
  // timezones (i.e. all US clinics).
  const d = dayjs(iso);
  return d.isValid() ? d.format(DATE_FORMAT) : '—';
}

/**
 * "12-20-2025 02:25 PM" — a date and a time, in the portal's one format.
 *
 * Composed from `DATE_FORMAT` and `TIME_FORMAT` rather than written out, so a
 * change to either carries here too. The time is 12-hour because these are
 * read, not typed.
 */
export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = dayjs(iso);
  return d.isValid() ? d.format(DATETIME_FORMAT) : '—';
}

/**
 * "02:25 PM" — a time on its own. Accepts a wire `HH:mm` (what the pickers
 * store) or a full ISO datetime; em dash for empty/invalid input.
 */
export function formatTime(value: string | null | undefined): string {
  if (!value) return '—';
  const d = /^\d{2}:\d{2}/.test(value) ? dayjs(`2000-01-01T${value}`) : dayjs(value);
  return d.isValid() ? d.format(TIME_FORMAT) : '—';
}

/** A clock time to the second, as the IV run reads it: "07:35:20" → "7:35:20 PM". */
export function formatClockTime(value: string | null | undefined): string {
  if (!value) return '—';
  const d = dayjs(`2000-01-01T${value}`);
  return d.isValid() ? d.format('h:mm:ss A') : '—';
}

/**
 * A dollar amount as a biller reads it: two decimals, grouped thousands.
 *
 * `symbol` is off in a table — the column heading already says ($), and a
 * hundred repeated dollar signs are noise — and on wherever the number stands
 * on its own.
 */
export function formatMoney(value: number, options: { symbol?: boolean } = {}): string {
  const amount = value.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return options.symbol ? `$${amount}` : amount;
}

/* ---------------------------------------------------------------------------
 * Masks. Moved here from `custom-input.helpers` so a read-only screen can show
 * a phone number the same way the field that edits it does — a table rendering
 * `5551234567` next to a drawer showing `(555) 123-4567` is the drift this
 * module exists to prevent. Each is idempotent: re-formatting an
 * already-formatted value yields the same result, which lets CustomInput format
 * on render off `props.value` with no local mirror state.
 * ------------------------------------------------------------------------- */

/** Digits only, capped at `max` characters. */
export function digitsOnly(value: string, max?: number): string {
  const cleaned = value.replace(/\D/g, '');
  return max === undefined ? cleaned : cleaned.slice(0, max);
}

/** Format a US phone number as `(XXX) XXX-XXXX`, tolerating partial input. */
export function formatPhoneNumber(value: string): string {
  const cleaned = digitsOnly(value, 10);
  if (cleaned.length === 0) return '';
  if (cleaned.length <= 3) return `(${cleaned}`;
  if (cleaned.length <= 6) return `(${cleaned.slice(0, 3)}) ${cleaned.slice(3)}`;
  return `(${cleaned.slice(0, 3)}) ${cleaned.slice(3, 6)}-${cleaned.slice(6, 10)}`;
}

/**
 * A phone number as a row or a detail panel shows it — em dash when there
 * isn't one, matching `formatDate`, so an empty cell reads as deliberately
 * empty rather than as a value that failed to load.
 */
export function formatPhone(value: string | null | undefined): string {
  return value ? formatPhoneNumber(value) : '—';
}

/** Format an SSN as `XXX-XX-XXXX`, tolerating partial input. */
export function formatSSN(value: string): string {
  const cleaned = digitsOnly(value, 9);
  if (cleaned.length === 0) return '';
  if (cleaned.length <= 3) return cleaned;
  if (cleaned.length <= 5) return `${cleaned.slice(0, 3)}-${cleaned.slice(3)}`;
  return `${cleaned.slice(0, 3)}-${cleaned.slice(3, 5)}-${cleaned.slice(5, 9)}`;
}

/**
 * Mask an SSN for display, revealing only the last 4 digits (`•••-••-6789`).
 * PII (SSN) must not render in the clear by default. A complete-enough value
 * (5+ digits) is masked; a shorter partial is shown formatted so mid-entry the
 * user still sees what they typed.
 */
export function maskSSN(value: string): string {
  const cleaned = digitsOnly(value, 9);
  if (cleaned.length === 0) return '';
  if (cleaned.length < 5) return formatSSN(cleaned);
  return `•••-••-${cleaned.slice(-4)}`;
}

/** Format a ZIP as `12345` or `12345-6789`, tolerating partial input. */
export function formatZipCode(value: string): string {
  const cleaned = digitsOnly(value, 9);
  if (cleaned.length <= 5) return cleaned;
  return `${cleaned.slice(0, 5)}-${cleaned.slice(5, 9)}`;
}

/** Characters a table's Address cell shows before the ellipsis. */
export const ADDRESS_CELL_CHARS = 15;

/** Hard character cut, for cells that must stay one line regardless of width. */
export function clipText(text: string, max: number): string {
  return text.length > max ? `${text.slice(0, max)}…` : text;
}

/** `412 KB`, `1.2 MB` — a file size as a person reads it; em dash for nothing. */
export function formatBytes(bytes: number | null | undefined): string {
  if (!bytes || !Number.isFinite(bytes) || bytes < 0) return '—';

  const units = ['B', 'KB', 'MB', 'GB'];
  const power = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const value = bytes / 1024 ** power;
  // One decimal, but never a trailing `.0`: "412 KB" reads better than "412.0 KB".
  const shown = power === 0 ? String(value) : value.toFixed(1).replace(/\.0$/, '');
  return `${shown} ${units[power]}`;
}

/** A picker value as the API's `YYYY-MM-DD`, or '' when cleared. */
export const toIsoDate = (d?: Dayjs | null): string => (d ? d.format('YYYY-MM-DD') : '');
