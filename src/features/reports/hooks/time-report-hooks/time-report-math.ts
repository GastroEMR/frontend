/**
 * Everything the Time Report derives from a list of shifts, kept pure so a
 * test can pin the arithmetic and the page only renders.
 */
import dayjs, { type Dayjs } from '../../../../lib/dayjs';
import type { Shift as ApiShift, ShiftEmployee } from '../../../../sdk/schemas';
import {
  breakMs,
  duration,
  workedMs,
  type Shift,
} from '../../../navbar/components/navbar/time-clock-math';
import { fromApi } from '../../../navbar/hooks/use-time-clock';
import { formatDateTime } from '../../../../lib/formatters';
import {
  EMPTY_CELL,
  OVERTIME_DAILY_HOURS,
  reasonLabel,
  type Period,
} from '../../constants/time-report-constants/time-report-constants';

const HOUR = 3_600_000;

/** `[from, to)` — `to` is the first instant outside the range. */
export interface DateRange {
  from: Dayjs;
  to: Dayjs;
}

/** Monday 00:00 of the week containing `date`. */
export const startOfWeek = (date: Dayjs) => {
  const day = date.startOf('day');
  return day.subtract((day.day() + 6) % 7, 'day');
};

/**
 * The window a preset names. `custom` reads `from`/`to`; every other preset
 * is derived from `now`, so the URL cannot hold a stale anchor.
 */
export const rangeFor = (period: Period, from: Dayjs, to: Dayjs, now = dayjs()): DateRange => {
  const today = now.startOf('day');
  switch (period) {
    case 'today':
      return { from: today, to: today.add(1, 'day') };
    case 'this_week': {
      const start = startOfWeek(today);
      return { from: start, to: start.add(7, 'day') };
    }
    case 'this_month': {
      const start = today.startOf('month');
      return { from: start, to: start.add(1, 'month') };
    }
    case 'last_7':
      return { from: today.subtract(6, 'day'), to: today.add(1, 'day') };
    case 'last_30':
      return { from: today.subtract(29, 'day'), to: today.add(1, 'day') };
    case 'custom': {
      const start = from.startOf('day');
      const end = to.startOf('day');
      return { from: start, to: (end.isBefore(start) ? start : end).add(1, 'day') };
    }
  }
};

export type RowStatus = 'running' | 'needs_review' | 'complete';

export interface ReportRow {
  shift: Shift;
  employee: ShiftEmployee;
  source: ApiShift['source'];
  shiftType: ApiShift['shift_type'];
  reason: ApiShift['reason'];
  reasonNote: string;
  /** Who wrote a manual entry, and when (ISO); blank for a clock punch. */
  createdBy: string;
  createdAt: string;
  /** Administrator corrections, newest first; the last one holds the original punch. */
  corrections: ApiShift['corrections'];
  status: RowStatus;
  /** Milliseconds; all zero for a missing punch, which is not time. */
  worked: number;
  breaks: number;
  overtime: number;
}

const statusOf = (shift: Shift, now: Date): RowStatus => {
  if (shift.end) return 'complete';
  return dayjs(shift.start).isSame(now, 'day') ? 'running' : 'needs_review';
};

const dayKey = (row: ReportRow) => `${row.employee.uuid}|${dayjs(row.shift.start).format('YYYY-MM-DD')}`;

/**
 * Overtime per shift. An entry typed Overtime is overtime whole, and stays out
 * of the daily count; for the rest (Regular, Holiday) it is the part past eight
 * hours in the employee's calendar day (the day the shift starts) — providers
 * included.
 */
const dailyOvertime = (rows: ReportRow[]) => {
  const overtime = new Map<string, number>();
  const running = new Map<string, number>();
  const threshold = OVERTIME_DAILY_HOURS * HOUR;
  const ordered = [...rows].sort((a, b) => a.shift.start.getTime() - b.shift.start.getTime());
  for (const row of ordered) {
    if (row.shiftType === 'overtime') {
      overtime.set(row.shift.uuid, row.worked);
      continue;
    }
    const key = dayKey(row);
    const before = running.get(key) ?? 0;
    const after = before + row.worked;
    running.set(key, after);
    overtime.set(row.shift.uuid, Math.max(0, Math.min(row.worked, after - Math.max(threshold, before))));
  }
  return overtime;
};

/** Rows for every shift, with overtime computed across all of them. */
export const buildRows = (shifts: readonly ApiShift[], now: Date): ReportRow[] => {
  const rows = shifts.map((api): ReportRow => {
    const shift = fromApi(api);
    const status = statusOf(shift, now);
    const missing = status === 'needs_review';
    return {
      shift,
      employee: api.employee,
      source: api.source,
      shiftType: api.shift_type,
      reason: api.reason,
      reasonNote: api.reason_note,
      createdBy: api.created_by_name,
      createdAt: api.created_at,
      corrections: api.corrections,
      status,
      worked: missing ? 0 : workedMs(shift, now),
      breaks: missing ? 0 : breakMs(shift, now),
      overtime: 0,
    };
  });
  const overtime = dailyOvertime(rows);
  return rows.map((row) => ({ ...row, overtime: overtime.get(row.shift.uuid) ?? 0 }));
};

export const inRange = (row: ReportRow, range: DateRange) => {
  const start = row.shift.start.getTime();
  return start >= range.from.valueOf() && start < range.to.valueOf();
};

export interface Totals {
  total: number;
  regular: number;
  overtime: number;
  breaks: number;
  shifts: number;
  days: number;
  average: number;
}

export const totalsOf = (rows: ReportRow[]): Totals => {
  const total = rows.reduce((sum, row) => sum + row.worked, 0);
  const overtime = rows.reduce((sum, row) => sum + row.overtime, 0);
  const days = new Set(rows.filter((row) => row.worked > 0).map(dayKey)).size;
  return {
    total,
    regular: total - overtime,
    overtime,
    breaks: rows.reduce((sum, row) => sum + row.breaks, 0),
    shifts: rows.length,
    days,
    average: days ? total / days : 0,
  };
};

export interface EmployeeTotals extends Totals {
  employee: ShiftEmployee;
}

export const byEmployee = (rows: ReportRow[]): EmployeeTotals[] => {
  const groups = new Map<string, ReportRow[]>();
  for (const row of rows) {
    groups.set(row.employee.uuid, [...(groups.get(row.employee.uuid) ?? []), row]);
  }
  return [...groups.values()]
    .map((group) => ({ employee: group[0].employee, ...totalsOf(group) }))
    .sort((a, b) => a.employee.full_name.localeCompare(b.employee.full_name));
};

/**
 * The seven figures the report opens with — the on-screen tiles and the printed
 * summary band are the same seven, so they are built once.
 */
export const summaryTiles = (totals: Totals): [string, string][] => [
  ['Hours worked', duration(totals.total)],
  ['Regular', duration(totals.regular)],
  ['Overtime', duration(totals.overtime)],
  ['Break time', duration(totals.breaks)],
  ['Shifts', String(totals.shifts)],
  ['Days worked', String(totals.days)],
  ['Avg per day', duration(totals.average)],
];

/** "Missed clock-in (note)" — the dash when no reason was given. */
const reasonText = (reason: string | null | undefined, note: string | null | undefined) =>
  reason ? `${reasonLabel(reason) || reason}${note ? ` (${note})` : ''}` : EMPTY_CELL;

const byWhomWhen = (who: string, when: string) => `${who || EMPTY_CELL} · ${formatDateTime(when)}`;

/**
 * Who wrote a manual entry / last corrected it, when, and why (AC6/AC7,
 * KAN-2537) — the dash for a plain clock punch. The screen, the print sheet and
 * the CSV all read these four columns from here so the three never disagree
 * (KAN-2534).
 */
export const SOURCE_COLUMNS: { id: string; header: string; value: (row: ReportRow) => string }[] = [
  {
    id: 'manual',
    header: 'Manual',
    value: (row) => (row.source === 'manual' ? byWhomWhen(row.createdBy, row.createdAt) : EMPTY_CELL),
  },
  {
    id: 'manual-reason',
    header: 'Manual Reason',
    value: (row) => (row.source === 'manual' ? reasonText(row.reason, row.reasonNote) : EMPTY_CELL),
  },
  {
    id: 'adjusted',
    header: 'Adjusted',
    value: ({ corrections: [latest] }) =>
      latest ? byWhomWhen(latest.corrected_by_name, latest.corrected_at) : EMPTY_CELL,
  },
  {
    id: 'adjusted-reason',
    header: 'Adjusted Reason',
    value: ({ corrections: [latest] }) => (latest ? reasonText(latest.reason, latest.reason_note) : EMPTY_CELL),
  },
];

/** Hours with two decimals, for the CSV. */
export const decimalHours = (ms: number) => (ms / HOUR).toFixed(2);
