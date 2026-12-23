import { describe, expect, it } from 'vitest';
import dayjs from '../../../lib/dayjs';
import { buildCalendarParams, buildListParams, periodLabel, printPeriodTitle, rangeFor } from './appointment-query-params';
import { emptyFilters } from '../constants/filter-options';

// 2026-07-15 is a Wednesday, so week ranges are visibly offset from the date.
const WED = dayjs('2026-07-15');

describe('rangeFor', () => {
  it('scopes day view to the selected day', () => {
    expect(rangeFor(WED, 'day', 'UTC')).toEqual({ date_from: '2026-07-15', date_to: '2026-07-15', timezone: 'UTC' });
  });

  it('scopes week view to Monday–Sunday around the date', () => {
    expect(rangeFor(WED, 'week', 'UTC')).toEqual({ date_from: '2026-07-13', date_to: '2026-07-19', timezone: 'UTC' });
  });

  it('scopes month view to the whole painted grid, not just the month', () => {
    // July 2026 starts on a Wednesday: the grid opens Mon 29 Jun, closes Sun 2 Aug.
    expect(rangeFor(WED, 'month', 'UTC')).toEqual({ date_from: '2026-06-29', date_to: '2026-08-02', timezone: 'UTC' });
  });
});

describe('buildListParams', () => {
  it('converts the zero-based page and asks for upcoming-first order', () => {
    const params = buildListParams({ date: WED, calendarView: 'day', filters: emptyFilters, page: 0, pageSize: 15 });
    expect(params.page).toBe(1);
    expect(params.page_size).toBe(15);
    expect(params.ordering).toBe('upcoming'); // KAN-2458: by visit time, not booking time
  });

  it('omits filters the user has not set', () => {
    const params = buildListParams({ date: WED, calendarView: 'week', filters: emptyFilters, page: 0, pageSize: 15 });
    expect(params.provider).toBeUndefined();
    expect(params.location).toBeUndefined();
    expect(params.status).toBeUndefined();
    expect(params.appointment_type).toBeUndefined();
    expect(params.visit_mode).toBeUndefined();
    expect(params.search).toBeUndefined();
  });

  it('sends one mode, and none when both are picked', () => {
    const base = { date: WED, calendarView: 'day' as const, page: 0, pageSize: 10 };
    const both = { ...emptyFilters, modes: ['telehealth', 'in_person'] };
    expect(buildListParams({ ...base, filters: { ...emptyFilters, modes: ['in_person'] } }).visit_mode).toBe('in_person');
    expect(buildListParams({ ...base, filters: both }).visit_mode).toBeUndefined();
  });

  it('passes through the filters that are set as repeated uuids', () => {
    const params = buildListParams({
      date: WED,
      calendarView: 'day',
      filters: { providers: ['p1', 'p2'], locations: ['l1'], statuses: ['s1'], appointmentTypes: ['t1'], careTypes: ['procedure'], modes: ['telehealth'], timezone: 'Asia/Kolkata' },
      page: 2,
      pageSize: 25,
      search: '  ana ',
    });
    expect(params).toMatchObject({
      date_from: '2026-07-15',
      date_to: '2026-07-15',
      timezone: 'Asia/Kolkata',
      provider: ['p1', 'p2'],
      location: ['l1'],
      status: ['s1'],
      appointment_type: ['t1'],
      care_type: ['procedure'],
      visit_mode: 'telehealth',
      search: 'ana',
      page: 3,
      page_size: 25,
    });
  });
});

describe('buildCalendarParams', () => {
  it('covers the week grid and carries the search', () => {
    expect(buildCalendarParams({ date: WED, calendarView: 'week', filters: emptyFilters, search: 'x' })).toEqual({
      date_from: '2026-07-13',
      date_to: '2026-07-19',
      timezone: emptyFilters.timezone,
      provider: undefined,
      location: undefined,
      status: undefined,
      appointment_type: undefined,
      search: 'x',
    });
  });
});

describe('periodLabel', () => {
  it('names the period the way the toolbar shows it', () => {
    expect(periodLabel(WED, 'day')).toBe('Wednesday, 07-15-2026');
    expect(periodLabel(WED, 'week')).toBe('07-13-2026 – 07-19-2026');
    expect(periodLabel(WED, 'month')).toBe('July 2026');
  });
});

describe('printPeriodTitle', () => {
  it('names the week once when it stays in one month', () => {
    expect(printPeriodTitle(dayjs('2026-08-05'), 'week')).toBe('08-03-2026 – 08-09-2026');
  });

  it('names both months when the week crosses one', () => {
    expect(printPeriodTitle(dayjs('2026-09-30'), 'week')).toBe('09-28-2026 – 10-04-2026');
  });

  it('names both years when the week crosses one', () => {
    expect(printPeriodTitle(dayjs('2026-12-30'), 'week')).toBe('12-28-2026 – 01-03-2027');
  });

  it('names the day and the month plainly', () => {
    expect(printPeriodTitle(WED, 'day')).toBe('Wed, 07-15-2026');
    expect(printPeriodTitle(WED, 'month')).toBe('July 2026');
  });
});
