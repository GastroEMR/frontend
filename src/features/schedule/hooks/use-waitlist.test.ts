import { describe, expect, it } from 'vitest';
import dayjs from '../../../lib/dayjs';
import { isExpired, waitlistPrefill } from './use-waitlist';
import type { WaitlistRow } from '../types';

// `available_to` is the window's last instant, as the API stores it.
const day = (offset: number) => dayjs().add(offset, 'day').endOf('day').toISOString();

describe('isExpired', () => {
  it('flags a waiting entry whose last day has passed, not one still open or already actioned', () => {
    expect(isExpired({ status: 'waiting', available_to: day(-1) })).toBe(true);
    expect(isExpired({ status: 'waiting', available_to: day(0) })).toBe(false);
    expect(isExpired({ status: 'booked', available_to: day(-1) })).toBe(false);
  });
});

describe('waitlistPrefill', () => {
  const entry = {
    uuid: 'e1',
    patient: { uuid: 'p1', name: 'Ada Lovelace', mrn: '100001' },
    appointment_type: { uuid: 't1', name: 'Consult' },
    provider: null,
    location: null,
    note: 'Prefers mornings',
  } as unknown as WaitlistRow;

  it('fills the provider and location the entry left open from the freed slot', () => {
    const freed = { start_datetime: '', provider: { uuid: 'dr1' }, location: { uuid: 'loc1' } } as never;
    const prefill = waitlistPrefill(entry, dayjs('2099-01-05'), freed);
    expect(prefill).toMatchObject({ provider: 'dr1', location: 'loc1', waitlistEntry: 'e1', appointmentType: 't1' });
  });

  it("keeps the entry's own provider over the freed one", () => {
    const own = { ...entry, provider: { uuid: 'dr2' } } as unknown as WaitlistRow;
    const freed = { start_datetime: '', provider: { uuid: 'dr1' }, location: null } as never;
    expect(waitlistPrefill(own, dayjs('2099-01-05'), freed).provider).toBe('dr2');
  });
});
