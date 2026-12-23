import type { AdjustmentReasonEnum, RepeatedEnum, ShiftTypeEnum, TimeExceptionKindEnum } from '../../../../sdk/schemas';
import type { ChipTone } from '../../../settings/components/settings-tone-chip';

/** What an empty cell says. A blank one reads as a rendering fault. */
export const EMPTY_CELL = '—';

/** Hours past this in a calendar day are overtime, for staff and providers alike. */
export const OVERTIME_DAILY_HOURS = 8;

export const PERIODS = [
  { value: 'today', label: 'Today' },
  { value: 'this_week', label: 'This Week' },
  { value: 'this_month', label: 'This Month' },
  { value: 'last_7', label: 'Last 7 Days' },
  { value: 'last_30', label: 'Last 30 Days' },
  { value: 'custom', label: 'Custom' },
] as const;

export type Period = (typeof PERIODS)[number]['value'];

export const isPeriod = (value: string | null): value is Period => PERIODS.some((row) => row.value === value);

/** The report opens on the last month of work, not on today alone. */
export const DEFAULT_PERIOD: Period = 'last_30';

/**
 * A payroll label on the entry. The Overtime tile, the summary table and the
 * CSV still compute overtime from `OVERTIME_DAILY_HOURS`; this is what the
 * administrator writing the entry calls it.
 */
export const SHIFT_TYPES: { value: ShiftTypeEnum; label: string }[] = [
  { value: 'regular', label: 'Regular' },
  { value: 'overtime', label: 'Overtime' },
  { value: 'holiday', label: 'Holiday' },
];

/** Neutral unless the label is worth noticing on a row. */
export const SHIFT_TYPE_TONE: Record<ShiftTypeEnum, ChipTone> = {
  regular: 'neutral',
  overtime: 'warning',
  holiday: 'informative',
};

export const shiftTypeLabel = (value: string) =>
  SHIFT_TYPES.find((type) => type.value === value)?.label ?? '';

/** Why an entry was written or corrected by hand — the server's `AdjustmentReason`. */
export const ADJUSTMENT_REASONS: { value: AdjustmentReasonEnum; label: string }[] = [
  { value: 'missed_clock_in', label: 'Missed clock-in' },
  { value: 'missed_clock_out', label: 'Missed clock-out' },
  { value: 'forgot_break_out', label: 'Forgot to clock out for break' },
  { value: 'terminal_fault', label: 'Badge or terminal fault' },
  { value: 'off_site', label: 'Worked off-site' },
  { value: 'schedule_change', label: 'Approved schedule change' },
  { value: 'payroll', label: 'Payroll correction' },
  { value: 'other', label: 'Other' },
];

export const reasonLabel = (value: string) =>
  ADJUSTMENT_REASONS.find((reason) => reason.value === value)?.label ?? '';

/** Time Exceptions report (change requests #36–#41): the server's `ExceptionKind`, worded and toned for the table. */
export const EXCEPTION_KINDS: { value: TimeExceptionKindEnum; label: string; tone: ChipTone }[] = [
  { value: 'missed_clock_in', label: 'Missed clock-in', tone: 'negative' },
  { value: 'missed_clock_out', label: 'Missed clock-out', tone: 'negative' },
  { value: 'long_shift', label: 'Long shift', tone: 'warning' },
  { value: 'no_activity', label: 'No activity', tone: 'neutral' },
];

export const exceptionKind = (value: string) => EXCEPTION_KINDS.find((kind) => kind.value === value);

/** The pattern report's counts, in column order; missed clock-in and clock-out count together. */
export const PATTERN_COUNTS: { key: RepeatedEnum; label: string }[] = [
  { key: 'missed_punches', label: 'Missed punches' },
  { key: 'long_shifts', label: 'Long shifts' },
  { key: 'no_activity', label: 'No activity' },
];
