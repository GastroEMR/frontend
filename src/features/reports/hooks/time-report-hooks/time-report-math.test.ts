import { describe, expect, it } from 'vitest';
import dayjs from '../../../../lib/dayjs';
import type { Shift as ApiShift } from '../../../../sdk/schemas';
import { EMPTY_CELL } from '../../constants/time-report-constants/time-report-constants';
import { buildRows, decimalHours, rangeFor, SOURCE_COLUMNS, totalsOf } from './time-report-math';

const staff = { uuid: 'u1', full_name: 'Pat Staff', role: 'Front desk', is_provider: false };
const doctor = { uuid: 'u2', full_name: 'Ann Lee', role: 'GI', is_provider: true };

let n = 0;
const shift = (
  employee: typeof staff,
  start: string,
  hours: number | null,
  breaks: [string, string][] = [],
): ApiShift => ({
  uuid: `s${(n += 1)}`,
  clock_in: dayjs(start).toISOString(),
  clock_out: hours === null ? null : dayjs(start).add(hours, 'hour').toISOString(),
  notes: '',
  breaks: breaks.map(([s, e], i) => ({ uuid: `b${i}`, start: dayjs(s).toISOString(), end: dayjs(e).toISOString() })),
  source: 'clock',
  shift_type: 'regular',
  reason: 'missed_clock_in',
  reason_note: '',
  employee,
  created_by_name: '',
  created_at: dayjs(start).toISOString(),
  corrections: [],
});

// A Friday, well after every shift below.
const now = dayjs('2026-03-20T20:00').toDate();
const H = 3_600_000;

// Friday 2026-03-20; every preset below is derived from it.
const nowDay = dayjs('2026-03-20T20:00');
const day = dayjs('2026-03-10');

describe('ranges', () => {
  const preset = (period: Parameters<typeof rangeFor>[0]) => {
    const range = rangeFor(period, day, day, nowDay);
    return [range.from.format('YYYY-MM-DD'), range.to.format('YYYY-MM-DD')];
  };

  it('today runs midnight to midnight', () => {
    expect(preset('today')).toEqual(['2026-03-20', '2026-03-21']);
  });

  it('this week runs Monday to Monday', () => {
    expect(preset('this_week')).toEqual(['2026-03-16', '2026-03-23']);
  });

  it('this month runs the 1st to the 1st', () => {
    expect(preset('this_month')).toEqual(['2026-03-01', '2026-04-01']);
  });

  it('last 7 and last 30 days both end after today', () => {
    expect(preset('last_7')).toEqual(['2026-03-14', '2026-03-21']);
    expect(preset('last_30')).toEqual(['2026-02-19', '2026-03-21']);
  });

  it('custom range is inclusive of both ends and never backwards', () => {
    const range = rangeFor('custom', dayjs('2026-03-10'), dayjs('2026-03-12'), nowDay);
    expect(range.to.format('YYYY-MM-DD')).toBe('2026-03-13');
    expect(
      rangeFor('custom', dayjs('2026-03-10'), dayjs('2026-03-01'), nowDay).to.format('YYYY-MM-DD'),
    ).toBe('2026-03-11');
  });
});

describe('overtime', () => {
  it('only the part of a day past 8h is overtime, providers included', () => {
    const rows = buildRows(
      [
        shift(staff, '2026-03-16T08:00', 8), // exactly 8h: none
        shift(staff, '2026-03-17T08:00', 10), // 2h
        shift(staff, '2026-03-18T07:00', 5), // 5h, then
        shift(staff, '2026-03-18T14:00', 5), // 3h of this one is past 8h
        shift(doctor, '2026-03-16T08:00', 12),
      ],
      now,
    );
    expect(rows.map((row) => row.overtime / H)).toEqual([0, 2, 0, 2, 4]);
  });

  it('days do not add up: six 8h days is no overtime', () => {
    const rows = buildRows(
      [16, 17, 18, 19, 20].map((d) => shift(staff, `2026-03-${d}T08:00`, 8)),
      now,
    );
    expect(totalsOf(rows)).toMatchObject({ regular: 40 * H, overtime: 0 });
  });

  it('an entry typed Overtime is overtime whole and does not count toward the 8h', () => {
    const typed = { ...shift(staff, '2026-03-17T08:00', 7), shift_type: 'overtime' as const };
    const sameDay = shift(staff, '2026-03-17T16:00', 8);
    const holiday = { ...shift(staff, '2026-03-18T08:00', 10), shift_type: 'holiday' as const };
    const rows = buildRows([typed, sameDay, holiday, { ...shift(doctor, '2026-03-16T08:00', 5), shift_type: 'overtime' as const }], now);
    expect(rows.map((row) => row.overtime / H)).toEqual([7, 0, 2, 5]);
    expect(totalsOf(rows.slice(0, 3))).toMatchObject({ regular: 16 * H, overtime: 9 * H });
  });

  it('a missing punch is not time and is flagged; a break comes off the total', () => {
    const rows = buildRows(
      [
        shift(staff, '2026-03-16T08:00', null),
        shift(staff, '2026-03-17T08:00', 8, [['2026-03-17T12:00', '2026-03-17T12:30']]),
      ],
      now,
    );
    expect(rows[0].status).toBe('needs_review');
    expect(rows[0].worked).toBe(0);
    expect(rows[1].worked / H).toBe(7.5);
    const totals = totalsOf(rows);
    expect(totals.shifts).toBe(2);
    expect(totals.days).toBe(1);
    expect(totals.breaks / H).toBe(0.5);
    expect(totals.average / H).toBe(7.5);
  });
});

describe('export hours', () => {
  it('are decimal hours for payroll, not h/m', () => {
    expect(decimalHours(7.5 * H)).toBe('7.50');
    expect(decimalHours(8 * H + 20 * 60_000)).toBe('8.33');
    expect(decimalHours(0)).toBe('0.00');
  });
});

describe('export source (KAN-2534)', () => {
  it('names manual and adjusted entries with who and when, plain punches as Clock', () => {
    const correction = {
      uuid: 'c1',
      corrected_by_name: 'Ann Lee',
      corrected_at: '2026-03-18T15:00:00Z',
      reason: 'missed_clock_in' as const,
      reason_note: '',
      previous: {} as ApiShift['corrections'][number]['previous'],
    };
    const [clock, manual, adjusted] = buildRows(
      [
        shift(staff, '2026-03-16T08:00', 8),
        { ...shift(staff, '2026-03-17T08:00', 8), source: 'manual' as const, created_by_name: 'Pat Staff' },
        { ...shift(staff, '2026-03-18T08:00', 8), corrections: [correction] },
      ],
      now,
    );
    const cells = (row: (typeof clock)) => SOURCE_COLUMNS.map((column) => column.value(row));
    expect(cells(clock)).toEqual([EMPTY_CELL, EMPTY_CELL, EMPTY_CELL, EMPTY_CELL]);
    expect(cells(manual)).toEqual([expect.stringMatching(/^Pat Staff · .+/), 'Missed clock-in', EMPTY_CELL, EMPTY_CELL]);
    expect(cells(adjusted)).toEqual([EMPTY_CELL, EMPTY_CELL, expect.stringMatching(/^Ann Lee · .+/), 'Missed clock-in']);
  });

  it('shows the reason note beside the reason (KAN-2537)', () => {
    const [manual] = buildRows(
      [{ ...shift(staff, '2026-03-17T08:00', 8), source: 'manual' as const, reason: 'other' as const, reason_note: 'Badge reader down' }],
      now,
    );
    expect(SOURCE_COLUMNS[1].value(manual)).toBe('Other (Badge reader down)');
  });
});
