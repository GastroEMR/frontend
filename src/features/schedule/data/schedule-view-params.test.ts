import { describe, it, expect } from 'vitest';
import dayjs from '../../../lib/dayjs';
import {
  DATE_PARAM,
  VIEW_PARAM,
  CALENDAR_VIEW_PARAM,
  parseScheduleFilters,
  parseScheduleView,
  scheduleFiltersToParams,
  scheduleViewToParams,
} from './schedule-view-params';
import { emptyFilters } from '../constants/filter-options';

const TODAY = dayjs('2026-09-05');

function parse(query: string) {
  return parseScheduleView(new URLSearchParams(query), TODAY);
}

describe('parseScheduleView', () => {
  it('reads the day off the URL', () => {
    expect(parse('date=2026-09-06').date.format('YYYY-MM-DD')).toBe('2026-09-06');
  });

  it('falls back to today when no date is given', () => {
    // The plain /appointments link must keep opening on today.
    expect(parse('').date.format('YYYY-MM-DD')).toBe('2026-09-05');
  });

  it('drops the time component so the value is always a calendar day', () => {
    expect(parse('date=2026-09-06').date.format('HH:mm:ss')).toBe('00:00:00');
  });

  it.each(['banana', '06/09/2026', '2026-13-45', '2026-02-30', '2026-9-6', ''])(
    'falls back to today for the malformed date %o',
    (raw) => {
      expect(parse(`date=${encodeURIComponent(raw)}`).date.format('YYYY-MM-DD')).toBe('2026-09-05');
    },
  );

  it("defaults to today's list (KAN-747 AC2)", () => {
    expect(parse('')).toMatchObject({ view: 'list', calendarView: 'day' });
  });

  it('reads the view and calendar granularity off the URL', () => {
    expect(parse('view=calendar&calendar=week')).toMatchObject({
      view: 'calendar',
      calendarView: 'week',
    });
  });

  it('falls back to the defaults for unrecognised views', () => {
    expect(parse('view=gantt&calendar=fortnight')).toMatchObject({
      view: 'list',
      calendarView: 'day',
    });
  });
});

describe('scheduleViewToParams', () => {
  const base = { date: dayjs('2026-09-06'), view: 'list', calendarView: 'day' } as const;

  it('always writes the date, so a shared link opens the same day tomorrow', () => {
    const params = scheduleViewToParams(base);
    expect(params.get(DATE_PARAM)).toBe('2026-09-06');
  });

  it('omits the view parameters at their defaults', () => {
    expect(scheduleViewToParams(base).toString()).toBe('date=2026-09-06');
  });

  it('writes non-default views', () => {
    const params = scheduleViewToParams({ ...base, view: 'calendar', calendarView: 'week' });
    expect(params.get(VIEW_PARAM)).toBe('calendar');
    expect(params.get(CALENDAR_VIEW_PARAM)).toBe('week');
  });

  it('clears a view parameter when it returns to its default', () => {
    const existing = new URLSearchParams('view=calendar&calendar=week');
    const params = scheduleViewToParams(base, existing);
    expect(params.has(VIEW_PARAM)).toBe(false);
    expect(params.has(CALENDAR_VIEW_PARAM)).toBe(false);
  });

  it('leaves parameters it does not own untouched', () => {
    const existing = new URLSearchParams('utm_source=email&tab=queue');
    const params = scheduleViewToParams(base, existing);
    expect(params.get('utm_source')).toBe('email');
    expect(params.get('tab')).toBe('queue');
  });

  it('round-trips through parseScheduleView', () => {
    const state = { date: dayjs('2026-05-09'), view: 'calendar', calendarView: 'month' } as const;
    const parsed = parseScheduleView(scheduleViewToParams(state), TODAY);
    expect(parsed.date.format('YYYY-MM-DD')).toBe('2026-05-09');
    expect(parsed.view).toBe('calendar');
    expect(parsed.calendarView).toBe('month');
  });
});

describe('schedule filters in the URL', () => {
  it('round-trips the applied filters and keeps the other parameters', () => {
    const filters = { ...emptyFilters, locations: ['loc-1', 'loc,2'], statuses: ['st-1'], modes: ['telehealth'] };
    const params = scheduleFiltersToParams(filters, new URLSearchParams('date=2026-09-06&view=calendar'));
    // KAN-1832: never `location` — the hosting bucket rejects it as an S3 sub-resource.
    expect(params.has('location')).toBe(false);
    expect(params.getAll('loc')).toEqual(['loc-1', 'loc,2']);
    expect(params.get('date')).toBe('2026-09-06');
    expect(params.get('view')).toBe('calendar');
    expect(parseScheduleFilters(params)).toEqual(filters);
  });

  it('clears a filter that is emptied', () => {
    const params = scheduleFiltersToParams(emptyFilters, new URLSearchParams('loc=loc-1&provider=p-1'));
    expect(params.toString()).toBe('');
    expect(parseScheduleFilters(params)).toEqual(emptyFilters);
  });

  it('never writes `location`, which the static host rejects with a 400 (KAN-1832)', () => {
    const params = scheduleFiltersToParams({ ...emptyFilters, locations: ['loc-1'] }, new URLSearchParams());
    expect(params.has('location')).toBe(false);
    expect(params.get('loc')).toBe('loc-1');
  });
});
