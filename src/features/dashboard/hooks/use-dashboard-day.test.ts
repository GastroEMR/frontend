import { describe, expect, it } from 'vitest';
import type { DashboardAppointment, WorkWindow } from '../types';
import { appointmentSummary, clampSpan, clockLabel, countsFor, inUnit, layoutLanes, offSpans, upcomingOf } from './use-dashboard-day';

const h = (hours: number, minutes = 0) => hours * 60 + minutes;
const DAY = '2026-08-04';

const clinicWindow: WorkWindow = { start: h(8, 30), end: h(12, 30), site: 'Fargo', businessUnit: 'Clinic' };
const afternoon: WorkWindow = { start: h(13, 30), end: h(16), site: 'Fargo', businessUnit: 'Clinic' };

const appt = (id: string, start: number, length: number, overrides: Partial<DashboardAppointment> = {}): DashboardAppointment => ({
  id,
  date: DAY,
  start,
  length,
  mrn: '1',
  patient: 'P',
  patientUuid: 'p1',
  reason: '',
  status: { label: 'Scheduled', tone: 'info', isVoid: false },
  businessUnit: 'Clinic',
  provider: 'Dr A',
  visitType: 'Follow-up',
  location: 'Fargo',
  ...overrides,
});

describe('upcomingOf (KAN-1837)', () => {
  it('lists the live bookings not yet over, soonest first', () => {
    const rows = [
      appt('late', h(15), 30),
      appt('done', h(9), 30),
      appt('now', h(10, 45), 30),
      appt('void', h(14), 30, { status: { label: 'Cancelled', tone: 'critical', isVoid: true } }),
      appt('soon', h(11, 30), 20),
    ];
    expect(upcomingOf(rows, h(11)).map((a) => a.id)).toEqual(['now', 'soon', 'late']);
  });
});

const APPOINTMENTS = [appt('a1', h(8, 30), 30), appt('a2', h(11), 30), appt('a3', h(11), 15), appt('a4', h(12), 20)];

describe('inUnit', () => {
  it('keeps appointments at the selected business unit', () => {
    const asc = appt('a5', h(13), 30, { businessUnit: 'ASC' });
    expect(inUnit([...APPOINTMENTS, asc], 'Clinic').map((row) => row.id)).toEqual(['a1', 'a2', 'a3', 'a4']);
    expect(inUnit([...APPOINTMENTS, asc], 'ASC').map((row) => row.id)).toEqual(['a5']);
  });

  it('shows a booking at a location with no unit set on either tab, not neither', () => {
    const unassigned = appt('a6', h(14), 30, { businessUnit: '' });
    expect(inUnit([unassigned], 'Clinic').map((row) => row.id)).toEqual(['a6']);
    expect(inUnit([unassigned], 'ASC').map((row) => row.id)).toEqual(['a6']);
  });
});

describe('countsFor', () => {
  it('leaves cancelled / no-show out and counts distinct patients', () => {
    const rows = [
      appt('a', h(9), 30, { patientUuid: 'p1' }),
      appt('b', h(10), 30, { patientUuid: 'p1' }),
      appt('c', h(11), 30, { patientUuid: 'p2', status: { label: 'Cancelled', tone: 'critical', isVoid: true } }),
    ];
    expect(countsFor(rows)).toEqual({ appointments: 2, patients: 1, patientUuids: ['p1'] });
  });
});

describe('clockLabel', () => {
  it('renders 12-hour labels', () => {
    expect(clockLabel(570)).toBe('9:30 AM');
    expect(clockLabel(0)).toBe('12:00 AM');
    expect(clockLabel(16 * 60 + 20)).toBe('4:20 PM');
  });
});

describe('appointmentSummary', () => {
  it('spans first start to last end and counts booked time once', () => {
    // 9:00–9:30, 9:15–10:00 (overlap), 13:00–13:45 → 9:00 AM – 1:45 PM, 1h + 45m booked.
    expect(appointmentSummary([appt('a', h(9), 30), appt('b', h(9, 15), 45), appt('c', h(13), 45)])).toBe('9:00 AM – 1:45 PM · 1h 45m booked');
  });
  it('leaves out cancelled / no-show, and is null with nothing live', () => {
    const cancelled = appt('x', h(8), 60, { status: { label: 'Cancelled', tone: 'critical', isVoid: true } });
    expect(appointmentSummary([cancelled, appt('a', h(10), 30)])).toBe('10:00 AM – 10:30 AM · 30m booked');
    expect(appointmentSummary([cancelled])).toBeNull();
    expect(appointmentSummary([])).toBeNull();
  });
});

describe('layoutLanes', () => {
  it('puts the 11:00 pair side by side and everything else full width', () => {
    const laid = layoutLanes(APPOINTMENTS);
    const byId = Object.fromEntries(laid.map((l) => [l.appt.id, l]));
    expect(byId.a2.lanes).toBe(2);
    expect(byId.a3.lanes).toBe(2);
    expect(new Set([byId.a2.lane, byId.a3.lane])).toEqual(new Set([0, 1]));
    expect(byId.a1.lanes).toBe(1);
    expect(byId.a4.lanes).toBe(1);
    expect(laid).toHaveLength(APPOINTMENTS.length);
  });
});

describe('offSpans', () => {
  const bounds = { start: 480, end: 1020 };
  it('hatches before, between and after the windows', () => {
    expect(offSpans([afternoon, clinicWindow], bounds, true)).toEqual([
      { start: 480, end: 510 },
      { start: 750, end: 810 },
      { start: 960, end: 1020 },
    ]);
  });
  it('hatches the whole grid when a known rota has no window here', () => {
    expect(offSpans([], bounds, true)).toEqual([bounds]);
  });
  it('hatches nothing when the rota is unknown', () => {
    expect(offSpans([], bounds, false)).toEqual([]);
  });
});

describe('clampSpan', () => {
  it('cuts an all-day block day to the drawn grid', () => {
    expect(clampSpan({ start: 0, end: 1439, title: 'Out' }, { start: 480, end: 1020 })).toEqual({ start: 480, end: 1020, title: 'Out' });
  });
  it('collapses a span outside the grid to zero length', () => {
    const cut = clampSpan({ start: 1100, end: 1200 }, { start: 480, end: 1020 });
    expect(cut.end - cut.start).toBe(0);
  });
});
