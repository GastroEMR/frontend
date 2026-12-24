import { describe, expect, it } from 'vitest';
import { PATIENTS } from '../../../dummy-data/data/people';
import { appointmentRows } from '../../../dummy-data/data/schedule';
import { register } from '../../../dummy-data/server';
import { schedule } from '../../../dummy-data/data/schedule';
import dayjs from '../../../lib/dayjs';
import { SAMPLE_CHECK_INS } from '../data/self-check-in-data';
import { findVisit, HAS_SELF_CHECK_IN, statusOf } from './use-self-check-in';

const visit = (id: string) => SAMPLE_CHECK_INS.find((row) => row.id === id)!;
const identity = (id: string) => ({ last: visit(id).last, dob: visit(id).dob, phone4: visit(id).phone.slice(-4) });

describe('self check-in design', () => {
  it('is not there without the dummy data', () => {
    expect(HAS_SELF_CHECK_IN).toBe(false);
  });

  it("uses the patients and visits of today's dummy schedule", () => {
    register(schedule);
    const today = appointmentRows().filter((row) => dayjs(String(row.start_datetime)).isSame(dayjs(), 'day'));
    SAMPLE_CHECK_INS.forEach(({ mrn, first, last, dob, phone, time, type, location }) => {
      expect(PATIENTS.find((row) => row.mrn === mrn)).toMatchObject({ name: `${first} ${last}`, dob, phone });
      const row = today.find((booked) => dayjs(String(booked.start_datetime)).format('HH:mm') === time);
      expect(row).toMatchObject({ patient: { name: `${first} ${last}` }, appointment_type: { name: type }, location: { name: location } });
    });
  });

  it('finds a visit only when all three details fit', () => {
    const george = identity('george');
    expect(findVisit({ ...george, last: ' pemberton ' }, 'tablet', SAMPLE_CHECK_INS)?.id).toBe('george');
    expect(findVisit({ ...george, dob: '1956-01-04' }, 'tablet', SAMPLE_CHECK_INS)).toBeUndefined();
    expect(findVisit({ ...george, phone4: '9999' }, 'tablet', SAMPLE_CHECK_INS)).toBeUndefined();
    expect(findVisit({ ...george, phone4: '' }, 'tablet', SAMPLE_CHECK_INS)).toBeUndefined();
  });

  it('does not guess between two patients, and the tablet looks at its own place only', () => {
    const twin = { ...visit('george'), id: 'twin' };
    expect(findVisit(identity('george'), 'tablet', [...SAMPLE_CHECK_INS, twin])).toBeUndefined();
    expect(findVisit(identity('henry'), 'tablet', SAMPLE_CHECK_INS)).toBeUndefined();
    expect(findVisit(identity('henry'), 'link', SAMPLE_CHECK_INS)?.id).toBe('henry');
  });

  it('never calls a half-done or stopped check-in arrived', () => {
    expect(statusOf(visit('george'))).toBe('waiting');
    expect(statusOf(visit('lucille'))).toBe('ready');
    expect(statusOf(visit('nadia'))).toBe('help');
    expect(statusOf(visit('nadia'), { ...visit('nadia').checkIn, arrived: true })).toBe('help');
  });

  it('keeps a new card for staff to approve', () => {
    const { checkIn } = visit('henry');
    expect(statusOf(visit('henry'))).toBe('approve');
    expect(statusOf(visit('henry'), { ...checkIn, cardDecision: 'kept' })).toBe('arrived');
  });
});
