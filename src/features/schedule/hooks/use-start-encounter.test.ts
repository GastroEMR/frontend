import { describe, expect, it } from 'vitest';
import {
  canReschedule, clinicVisitPath, isCancelledAppointment, isClosedAppointment, noShowBlocker, START_FUTURE_TOOLTIP, START_PAST_TOOLTIP, START_LABEL, startBlocker, startLabel, startPermission, startTarget,
} from './use-start-encounter';
import '../../../lib/dayjs';

const row = (system_code: string, is_instant = false, rescheduled_to: string | null = null) =>
  ({ status: { system_code }, is_instant, rescheduled_to }) as unknown as Parameters<typeof canReschedule>[0];

describe('appointment actions by status', () => {
  it('only a cancelled visit is read-only (View details alone)', () => {
    expect(isCancelledAppointment(row('cancelled'))).toBe(true);
    for (const code of ['no_show', 'completed', 'rescheduled', 'scheduled']) expect(isCancelledAppointment(row(code))).toBe(false);
  });

  it('a rescheduled visit stays open: it can be started, cancelled and moved again', () => {
    expect(isClosedAppointment(row('rescheduled'))).toBe(false);
    expect(canReschedule(row('rescheduled'))).toBe(true);
  });

  it('cancelled, no-show and completed are closed; only a booked cancellation can be moved back', () => {
    for (const code of ['cancelled', 'no_show', 'completed']) expect(isClosedAppointment(row(code))).toBe(true);
    expect(canReschedule(row('cancelled'))).toBe(true);
    expect(canReschedule(row('cancelled', true))).toBe(false);
    expect(canReschedule(row('no_show'))).toBe(false);
  });

  it('a row the old copy-and-retire reschedule replaced is closed', () => {
    expect(isClosedAppointment(row('scheduled', false, 'b'))).toBe(true);
  });
});

describe('noShowBlocker', () => {
  const visit = (system_code: string, start: string, rescheduled_to: string | null = null) =>
    ({ status: { system_code }, start_datetime: start, rescheduled_to }) as unknown as Parameters<typeof noShowBlocker>[0];
  const now = Date.parse('2026-10-07T10:00:00Z');

  it('an open visit whose start has passed, with nobody arrived, can be marked', () => {
    for (const code of ['scheduled', 'confirmed', 'pending_confirmation', 'checked_in']) expect(noShowBlocker(visit(code, '2026-10-07T09:30:00Z'), now)).toBeNull();
  });

  it('not before the start, not once the patient arrived, not once closed', () => {
    expect(noShowBlocker(visit('scheduled', '2026-10-07T10:30:00Z'), now)).toMatch(/start time/);
    for (const code of ['in_triage', 'ready_encounter', 'in_progress']) expect(noShowBlocker(visit(code, '2026-10-07T09:30:00Z'), now)).toMatch(/arrived/);
    for (const code of ['no_show', 'cancelled', 'completed']) expect(noShowBlocker(visit(code, '2026-10-07T09:30:00Z'), now)).toMatch(/closed/);
  });
});

describe('startBlocker (KAN-1904)', () => {
  const visit = (start: string, system_code = 'scheduled') =>
    ({ status: { system_code }, start_datetime: start, rescheduled_to: null, timezone: 'America/Chicago' }) as unknown as Parameters<typeof startBlocker>[0];
  // 14 Oct 2026, 11:00 on the app's clock (Central, CDT).
  const now = Date.parse('2026-10-14T16:00:00Z');

  it('opens on the appointment day, even once its time has passed', () => {
    expect(startBlocker(visit('2026-10-15T03:00:00Z'), now)).toBeNull(); // 22:00 today
    expect(startBlocker(visit('2026-10-14T14:00:00Z'), now)).toBeNull(); // 09:00 today
  });

  it('is shut for an earlier day, on the clinic clock', () => {
    expect(startBlocker(visit('2026-10-13T15:00:00Z'), now)).toBe(START_PAST_TOOLTIP);
    expect(startBlocker(visit('2026-10-14T04:59:00Z'), now)).toBe(START_PAST_TOOLTIP); // 23:59 on the 13th, Central
  });

  it('is shut for tomorrow and later, on the clinic clock — not UTC', () => {
    expect(startBlocker(visit('2026-10-15T05:00:00Z'), now)).toBe(START_FUTURE_TOOLTIP); // 00:00 on the 15th, Central
    expect(startBlocker(visit('2026-10-20T15:00:00Z'), now)).toBe(START_FUTURE_TOOLTIP);
  });

  it('is shut for a closed visit', () => {
    expect(startBlocker(visit('2026-10-14T06:30:00Z', 'cancelled'), now)).toMatch(/closed/);
  });
});

describe('clinicVisitPath', () => {
  it('has no path for a visit with no note, sends a draft to the note and a signed one to its summary', () => {
    expect(clinicVisitPath({ uuid: 'a', visit_note_status: null })).toBeNull();
    expect(clinicVisitPath({ uuid: 'a', visit_note_status: 'draft' })).toBe('/encounters/visit/a');
    expect(clinicVisitPath({ uuid: 'a', visit_note_status: 'signed' })).toBe('/encounters/visit/a/summary');
  });
});

describe('startTarget / startPermission', () => {
  const visit = (care_type: string, system_code: string, visit_note_status: string | null = null) =>
    ({ care_type, status: { system_code }, visit_note_status }) as unknown as Parameters<typeof startTarget>[0];

  it('every care type checks in first, from the details drawer (KAN-1976)', () => {
    for (const care of ['clinical', 'infusion', 'procedure']) {
      expect(startTarget(visit(care, 'scheduled'))).toBe('arrive');
      expect(startLabel(visit(care, 'scheduled'))).toBe('Check-In');
      expect(startPermission(visit(care, 'scheduled'))).toEqual(['schedule.complete_checkin', 'schedule.triage']);
    }
  });

  it('a checked-in clinical visit is triaged until triage is complete, then its encounter starts', () => {
    for (const code of ['checked_in', 'in_triage']) expect(startTarget(visit('clinical', code))).toBe('triage');
    expect(startPermission(visit('clinical', 'checked_in'))).toEqual(['schedule.triage']);
    expect(startTarget(visit('clinical', 'ready_encounter'))).toBe('encounter');
  });

  it('a checked-in infusion skips triage and starts its encounter', () => {
    for (const code of ['checked_in', 'ready_encounter', 'in_progress']) expect(startTarget(visit('infusion', code))).toBe('encounter');
  });

  it('a checked-in procedure continues its check-in run, then its encounter once ready', () => {
    expect(startTarget(visit('procedure', 'checked_in'))).toBe('check-in');
    expect(startLabel(visit('procedure', 'checked_in'))).toBe('Continue Check-In');
    expect(startPermission(visit('procedure', 'checked_in'))).toEqual(['schedule.complete_checkin']);
    expect(startTarget(visit('procedure', 'ready_encounter'))).toBe('encounter');
    expect(startPermission(visit('procedure', 'ready_encounter'))).toEqual(['schedule.start_encounter']);
  });

  it('a saved note reopens the note', () => {
    expect(startTarget(visit('clinical', 'completed', 'draft'))).toBe('note');
  });
});

describe('a checked-out procedure', () => {
  const procedure = (encounter_status: string | null) =>
    ({ care_type: 'procedure', status: { system_code: 'completed' }, visit_note_status: null, encounter_status }) as unknown as Parameters<typeof startTarget>[0];

  it('still opens its encounter once one was started (read-only when closed)', () => {
    expect(startTarget(procedure('closed'))).toBe('note');
    expect(START_LABEL[startTarget(procedure('closed'))]).toBe('Open Encounter');
    expect(startPermission(procedure('closed'))).toEqual(['schedule.view_encounters', 'schedule.start_encounter']);
  });

  it('without an encounter it has nothing to open (Start is shut on a closed visit)', () => {
    expect(startTarget(procedure(null))).toBe('arrive');
  });
});
