import { describe, expect, it } from 'vitest';
import type { AvailabilityDateOverride, AvailabilityDateRange } from '../../types';
import {
  emptyWeek,
  fromApi,
  hasBlockingErrors,
  rangeConflicts,
  endsInPast,
  overrideInPast,
  startsInPast,
  toApiBody,
} from './appointment-use-day-slots';

const slot = (id: string, startTime: string, endTime: string, appointmentTypeIds = ['type-1']) => ({
  id,
  startTime,
  endTime,
  locationId: 'loc-1',
  appointmentTypeIds,
});

const range = (id: string, startDate: string, endDate: string): AvailabilityDateRange => ({
  id,
  startDate,
  endDate,
  days: emptyWeek(),
});

const withMonday = (base: AvailabilityDateRange, slots: AvailabilityDateRange['days'][0]['slots']) => ({
  ...base,
  days: base.days.map((day, index) => (index === 0 ? { ...day, enabled: true, slots } : day)),
});

const check = (ranges: AvailabilityDateRange[], overrides: AvailabilityDateOverride[] = []) =>
  hasBlockingErrors(ranges, overrides, rangeConflicts(ranges));

describe('hasBlockingErrors', () => {
  it('is false for a clean schedule', () => {
    const clean = withMonday(range('r1', '2099-01-01', '2099-06-30'), [slot('s1', '09:00', '12:00')]);
    expect(check([clean], [{ id: 'o1', date: '2099-02-01', slots: [slot('s2', '09:00', '10:00')] }])).toBe(false);
  });

  it('is true for a slot with no location', () => {
    const noWhere = withMonday(range('r1', '2099-01-01', ''), [{ ...slot('s1', '09:00', '12:00'), locationId: '' }]);
    expect(check([noWhere])).toBe(true);
    expect(check([], [{ id: 'o1', date: '2099-02-01', slots: [{ ...slot('s2', '09:00', '10:00'), locationId: '' }] }])).toBe(true);
  });

  it('is true for two overlapping ranges', () => {
    expect(check([range('r1', '2026-01-01', '2026-06-30'), range('r2', '2026-06-01', '')])).toBe(true);
  });

  it('is true for backwards dates', () => {
    expect(check([range('r1', '2026-06-30', '2026-01-01')])).toBe(true);
  });

  it('is true for overlapping slots on a day', () => {
    const bad = withMonday(range('r1', '2026-01-01', ''), [
      slot('s1', '09:00', '12:00'),
      slot('s2', '11:00', '13:00'),
    ]);
    expect(check([bad])).toBe(true);
  });

  it('is true for duplicate override dates', () => {
    const overrides = [
      { id: 'o1', date: '2026-02-01', slots: [slot('s1', '09:00', '10:00')] },
      { id: 'o2', date: '2026-02-01', slots: [slot('s2', '11:00', '12:00')] },
    ];
    expect(check([], overrides)).toBe(true);
  });
});

describe('required fields block saving', () => {
  it('requires both range dates', () => {
    expect(check([range('r1', '2026-01-01', '')])).toBe(true);
    expect(check([range('r1', '', '2026-06-30')])).toBe(true);
  });

  it('requires both times on an enabled day, ignores disabled days', () => {
    const half = withMonday(range('r1', '2099-01-01', '2099-06-30'), [slot('s1', '09:00', '')]);
    expect(check([half])).toBe(true);
    expect(check([range('r1', '2099-01-01', '2099-06-30')])).toBe(false);
  });

  it('requires an override date and its times', () => {
    expect(check([], [{ id: 'o1', date: '', slots: [slot('s1', '09:00', '10:00')] }])).toBe(true);
    expect(check([], [{ id: 'o1', date: '2026-02-01', slots: [slot('s1', '', '10:00')] }])).toBe(true);
  });
});

describe('startsInPast', () => {
  it('flags a past start unless the server already holds it', () => {
    const r = range('r1', '2000-01-01', '2099-01-01');
    expect(startsInPast(r)).toBe(true);
    expect(startsInPast({ ...r, savedStartDate: '2000-01-01' })).toBe(false);
    expect(startsInPast(range('r2', '2099-01-01', '2099-12-31'))).toBe(false);
    expect(check([r])).toBe(true);
  });
});

describe('endsInPast', () => {
  it('flags a past end unless the server already holds it', () => {
    const r = { ...range('r1', '2099-01-01', '2000-01-01'), savedStartDate: '2099-01-01' };
    expect(endsInPast(r)).toBe(true);
    expect(endsInPast({ ...r, savedEndDate: '2000-01-01' })).toBe(false);
    expect(endsInPast(range('r2', '2099-01-01', '2099-12-31'))).toBe(false);
  });
});

describe('overrideInPast', () => {
  it('flags a past date-specific date unless the server already holds it', () => {
    const o = { id: 'o1', date: '2000-01-01', slots: [slot('s1', '09:00', '10:00')] };
    expect(overrideInPast(o)).toBe(true);
    expect(overrideInPast({ ...o, savedDate: '2000-01-01' })).toBe(false);
    expect(overrideInPast({ ...o, date: '2099-01-01' })).toBe(false);
    expect(check([], [o])).toBe(true);
  });
});

describe('appointment types', () => {
  it('blocks saving while an enabled slot has none', () => {
    const r = withMonday(range('r1', '2099-01-01', '2099-06-30'), [slot('s1', '09:00', '12:00', [])]);
    expect(check([r])).toBe(true);
  });
});

describe('toApiBody', () => {
  it('drops disabled days and half-filled slots', () => {
    const r = withMonday(range('r1', '2026-01-01', ''), [
      slot('s1', '09:00', '12:00', ['type-1', 'type-2']),
      slot('s2', '13:00', ''),
    ]);
    const body = toApiBody([r], [{ id: 'o1', date: '2026-02-01', slots: [slot('s3', '', '')] }], 'Asia/Kolkata');
    expect(body.ranges).toHaveLength(1);
    expect(body.ranges[0].days).toHaveLength(1);
    expect(body.ranges[0].days[0].blocks).toEqual([
      { start_time: '09:00', end_time: '12:00', location: 'loc-1', appointment_types: ['type-1', 'type-2'] },
    ]);
    expect(body.overrides).toEqual([]);
  });

  it('keeps the zone it is given', () => {
    expect(toApiBody([], [], 'Asia/Kolkata').timezone).toBe('Asia/Kolkata');
  });
});

describe('fromApi', () => {
  it('drops entries wholly in the past and keeps running and future ones', () => {
    const range = (effective_from: string, effective_to: string | null) => ({ effective_from, effective_to, days: [] });
    const { ranges, overrides } = fromApi({
      provider_name: 'Dr A',
      ranges: [range('2000-01-01', '2000-01-31'), range('2000-01-01', '2099-12-31'), range('2000-01-01', null)],
      overrides: [{ date: '2000-01-01', blocks: [] }, { date: '2099-01-01', blocks: [] }],
    });
    expect(ranges.map((r) => r.endDate)).toEqual(['2099-12-31', '']);
    expect(overrides.map((o) => o.date)).toEqual(['2099-01-01']);
  });
});
