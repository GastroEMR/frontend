import type { ChipTone } from '../../components/settings-tone-chip';
import type { AuditCategory, AuditOutcome } from '../../types';

/** Matches the design's "1-10 of 227 entries". */
export const AUDIT_ROWS_PER_PAGE = 10;

/**
 * Label and tone per category.
 *
 * A write is green and a read amber on purpose: the reviewer's eye should land
 * on the reads, because "who looked at this chart" is the question an audit is
 * usually opened to answer.
 */
export const AUDIT_CATEGORY_META: Record<AuditCategory, { label: string; tone: ChipTone }> = {
  'phi-read': { label: 'PHI Read', tone: 'warning' },
  'phi-write': { label: 'PHI Write', tone: 'positive' },
  auth: { label: 'Auth', tone: 'informative' },
  admin: { label: 'Admin', tone: 'neutral' },
  export: { label: 'Export', tone: 'brand' },
};

export const AUDIT_OUTCOME_META: Record<AuditOutcome, { label: string; tone: ChipTone }> = {
  success: { label: 'Success', tone: 'positive' },
  failure: { label: 'Failure', tone: 'negative' },
};

/**
 * The Date Range choices. A preset is the last N days/months counting today, so
 * "Last 1 Year" is 365 (or 366) whole days: the widest the API will read.
 * Custom is the two calendars, held to the same year.
 */
export const AUDIT_RANGES = {
  today: { label: 'Today', span: [1, 'day'] },
  '7d': { label: 'Last 7 Days', span: [7, 'day'] },
  '1m': { label: 'Last 1 Month', span: [1, 'month'] },
  '6m': { label: 'Last 6 Months', span: [6, 'month'] },
  '1y': { label: 'Last 1 Year', span: [1, 'year'] },
  custom: { label: 'Custom', span: null },
} as const;

export type AuditRange = keyof typeof AUDIT_RANGES;

export const AUDIT_RANGE_OPTIONS = (Object.keys(AUDIT_RANGES) as AuditRange[]).map((value) => ({
  value,
  label: AUDIT_RANGES[value].label,
}));

/** `{ value, label }` for the filter panel's checkbox groups. */
export const AUDIT_CATEGORY_OPTIONS = (Object.keys(AUDIT_CATEGORY_META) as AuditCategory[]).map(
  (value) => ({ value, label: AUDIT_CATEGORY_META[value].label }),
);

export const AUDIT_OUTCOME_OPTIONS = (Object.keys(AUDIT_OUTCOME_META) as AuditOutcome[]).map(
  (value) => ({ value, label: AUDIT_OUTCOME_META[value].label }),
);
