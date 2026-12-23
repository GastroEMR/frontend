import { describeApiError } from '../../../lib/api-error';
import { formatMoney } from '../../../lib/formatters';
import type { PatientCell as ApiPatientCell } from '../../../sdk/schemas';
import { palette } from '../../../theme/palette';
import type { BillingPatient } from './billing-cells';

/* Non-component helpers the billing cells and tabs share (kept out of
   `billing-cells.tsx` so that file stays fast-refresh friendly). */

export const secondaryTextSx = { fontSize: 11.5, color: palette.text.secondary, lineHeight: 1.35 };

export const DASH = '—';

/** The API's sentence for a failed call — Claim.MD's 502 / 503 `{code, detail}` included. */
export const apiMessage = (error: unknown) => describeApiError(error, 'Something went wrong. Please try again.');

/** Runs one write, toasts the message it resolves to or the API's refusal; true when it went through. */
export async function runWrite(write: () => Promise<string>, success: (m: string) => void, error: (m: string) => void) {
  try {
    success(await write());
    return true;
  } catch (e) {
    error(apiMessage(e));
    return false;
  }
}

/** A JSON array the SDK types as `unknown` (modifiers, codes, remarks) as strings; anything else is none. */
export const asStrings = (value: unknown): string[] => (Array.isArray(value) ? value.map(String) : []);

/** An API money string ("123.40") as a table reads it; a dash when the API has none. */
export const money = (value: string | null | undefined, options?: { symbol?: boolean }) =>
  (value == null || value === '' ? DASH : formatMoney(Number(value), options));

/** What a negative ledger balance is, for a hover note: applied to an invoice by the person taking payment (`invoices.apply_patient_balance`). */
export const CREDIT_HINT = "Money the patient has paid ahead of any charge. It stays on the patient's account until someone applies it to an invoice when taking payment.";

/**
 * A ledger's Amount as a person reads it: "Debit 70.00" is what the patient owes, "Credit 15.00" money held for the
 * patient (a negative balance, not a debt); zero is just the figure.
 */
export const balanceLabel = (value: string | null | undefined, options?: { symbol?: boolean }) => {
  if (value == null || value === '' || !Number(value)) return money(value, options);
  const n = Number(value);
  return `${n > 0 ? 'Debit' : 'Credit'} ${money(String(Math.abs(n)), options)}`;
};

/** The API's patient cell as the shared `PatientCell` reads it ("FEMALE" → "F"). */
export const toBillingPatient = (patient: ApiPatientCell): BillingPatient => ({
  name: patient.name,
  dob: patient.dob,
  sex: patient.sex.charAt(0),
  mrn: patient.mrn,
});

/** An amount as typed: digits with at most two decimals ("12", "12.5", "12.50"). */
export const isMoney = (value: string) => /^\d+(\.\d{1,2})?$/.test(value);

/** A funnel answer as the API's comma-separated param; omitted when nothing is ticked. */
export const csvParam = (picked?: string[]) => (picked?.length ? picked.join(',') : undefined);

/** A single-value API param: sent only when exactly one option is ticked (both ticked = any). */
export const oneParam = (picked?: string[]) => (picked?.length === 1 ? picked[0] : undefined);

/** Right-aligned numeric columns share one cell style. */
export const numericCellSx = { textAlign: 'right', fontVariantNumeric: 'tabular-nums' } as const;
/** Amounts that read left like the rest of their table (Invoice, Patient Collection); tabular digits keep them lined up. */
export const leftNumericCellSx = { ...numericCellSx, textAlign: 'left' } as const;

/** Blue link text — record ids and names that open something. */
export const linkTextSx = {
  p: 0,
  border: 0,
  background: 'none',
  cursor: 'pointer',
  font: 'inherit',
  fontSize: 14,
  fontWeight: 500,
  color: palette.informative['70'],
  textAlign: 'left',
  '&:hover': { textDecoration: 'underline' },
} as const;

/** Funnel answers: question key → the options ticked (empty / missing = any). */
export type BillingFilters = Record<string, string[]>;

/** Does a row's value for every answered question appear among the ticked options? */
export function passesFilters(filters: BillingFilters, fields: Record<string, string>): boolean {
  return Object.entries(filters).every(([key, picked]) => !picked.length || picked.includes(fields[key]));
}

export const isFiltered = (filters: BillingFilters) => Object.values(filters).some((picked) => picked.length > 0);

/** What a billing list shows besides its tab and status: kept in the URL, so Back from a row's page lands on the same view. */
export interface ListView {
  search: string;
  filters: BillingFilters;
  /** Zero-based. */
  page: number;
  size: number;
}

const FILTER_PREFIX = 'f_';
const DEFAULT_SIZE = 10;

/** `?q=`, `?page=` (from 1), `?size=` and `?f_<question>=<option>` (repeated for each ticked option) → the view. */
export function viewFromParams(params: URLSearchParams): ListView {
  const filters: BillingFilters = {};
  params.forEach((value, key) => {
    if (key.startsWith(FILTER_PREFIX) && value) (filters[key.slice(FILTER_PREFIX.length)] ??= []).push(value);
  });
  const whole = (key: string, fallback: number) => {
    const value = Number(params.get(key));
    return Number.isInteger(value) && value > 0 ? value : fallback;
  };
  return { search: params.get('q') ?? '', filters, page: whole('page', 1) - 1, size: whole('size', DEFAULT_SIZE) };
}

/** The params with this view written in (and any older one cleared); the tab and the status are left as they are. */
export function applyView(params: URLSearchParams, view: ListView): URLSearchParams {
  const next = new URLSearchParams(params);
  [...new Set(next.keys())].filter((key) => key === 'q' || key === 'page' || key === 'size' || key.startsWith(FILTER_PREFIX)).forEach((key) => next.delete(key));
  if (view.search.trim()) next.set('q', view.search);
  Object.entries(view.filters).forEach(([key, picked]) => picked.forEach((value) => next.append(`${FILTER_PREFIX}${key}`, value)));
  if (view.page > 0) next.set('page', String(view.page + 1));
  if (view.size !== DEFAULT_SIZE) next.set('size', String(view.size));
  return next;
}

/** Case-insensitive "does any of these fields contain the search". */
export function matchesSearch(search: string, ...fields: string[]): boolean {
  const needle = search.trim().toLowerCase();
  return !needle || fields.some((field) => field.toLowerCase().includes(needle));
}

/** A filter's options: the distinct values the rows hold. */
export const optionsOf = (values: string[]) => [...new Set(values)];

/** A status strip's options: All, then one chip per status. */
export const statusChips = (statuses: readonly string[]) => [
  { value: 'all', label: 'All' },
  ...statuses.map((status) => ({ value: status, label: status })),
];

/** What a billing kebab shows: only the items usable now (shared with every appointment menu). */
export { usableItems } from '../../../components/common/action-menu';
