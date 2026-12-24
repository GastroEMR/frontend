import { describe, expect, it } from 'vitest';
import { PATIENTS } from '../../../dummy-data/data/people';
import { appointmentRows, schedule } from '../../../dummy-data/data/schedule';
import { register, type Row } from '../../../dummy-data/server';
import dayjs from '../../../lib/dayjs';
import { bookedSlotOf, OPENINGS, PROCEDURES, SAMPLE_ORDERS } from '../data/procedure-orders-data';
import { authOf, HAS_PROCEDURE_ORDERS, orderStatus, proposeTimes } from './use-procedure-orders';

const order = (id: string) => SAMPLE_ORDERS.find((row) => row.id === id)!;
const statusOf = (id: string, progress = {}) => orderStatus(order(id), progress, proposeTimes(order(id), []));

describe('procedure scheduling design', () => {
  it('is not there without the dummy data', () => {
    expect(HAS_PROCEDURE_ORDERS).toBe(false);
  });

  it('uses patients that exist, and times when the provider is free', () => {
    SAMPLE_ORDERS.forEach(({ mrn, name, dob, phone }) => expect(PATIENTS.find((row) => row.mrn === mrn)).toMatchObject({ name, dob, phone }));
    register(schedule);
    const booked = appointmentRows().map((row) => ({ provider: String((row.provider as Row).name), start: String(row.start_datetime), end: String(row.end_datetime) }));
    // Nobody is offered a day they already have a visit on.
    // An order booked before the demo started holds its time: that visit is the one on the schedule.
    const taken = SAMPLE_ORDERS.flatMap((row) => bookedSlotOf(row)?.id ?? []);
    expect(taken).toHaveLength(1);
    SAMPLE_ORDERS.filter((row) => !bookedSlotOf(row)).forEach((row) => proposeTimes(row, taken).forEach(({ start }) => {
      expect(appointmentRows().filter((visit) => (visit.patient as Row).name === row.name && dayjs(String(visit.start_datetime)).isSame(start, 'day'))).toEqual([]);
    }));
    OPENINGS.filter(({ id }) => !taken.includes(id)).forEach(({ provider, start }) => {
      const end = dayjs(start).add(PROCEDURES.Colonoscopy.minutes, 'minute');
      expect(booked.filter((row) => row.provider === provider && dayjs(row.start).isBefore(end) && dayjs(row.end).isAfter(start))).toEqual([]);
    });
  });

  it('leaves enough days to prepare, on three different days', () => {
    const times = proposeTimes(order('yuki'), []);
    expect(new Set(times.map(({ start }) => start.slice(0, 10))).size).toBe(3);
    times.forEach(({ start }) => expect(dayjs(start).startOf('day').diff(dayjs().startOf('day'), 'day')).toBeGreaterThanOrEqual(PROCEDURES.Colonoscopy.prepDays));
  });

  it('offers only times inside the authorization, and none is a stop', () => {
    const { authorization } = order('edward');
    const times = proposeTimes(order('edward'), []);
    expect(times).toHaveLength(2);
    times.forEach(({ start }) => expect(dayjs(start).format('YYYY-MM-DD') <= authorization!.until).toBe(true));
    expect(proposeTimes(order('george'), [])).toEqual([]);
    expect(statusOf('george')).toBe('person');
  });

  it('does not offer a time someone else took', () => {
    const [first] = proposeTimes(order('yuki'), []);
    expect(proposeTimes(order('yuki'), [first.id]).map(({ id }) => id)).not.toContain(first.id);
  });

  it('is not ready until both checks are clear', () => {
    expect(statusOf('henry')).toBe('clearance');
    expect(statusOf('henry', { insurance: 'now' })).toBe('clearance');
    expect(statusOf('henry', { medical: 'now' })).toBe('ready');
    expect(statusOf('nadia')).toBe('clearance');
    expect(statusOf('nadia', { insurance: 'now' })).toBe('ready');
  });

  it('asks the front desk to call when nobody replies', () => {
    expect(statusOf('yuki', { offeredAt: dayjs().toISOString() })).toBe('offered');
    expect(statusOf('yuki', { offeredAt: dayjs().subtract(3, 'day').toISOString() })).toBe('noreply');
    expect(statusOf('yuki', { offeredAt: dayjs().subtract(3, 'day').toISOString(), booked: OPENINGS[0] })).toBe('booked');
  });

  it('offers times again once the authorization is extended', () => {
    const order = SAMPLE_ORDERS.find((row) => row.id === 'george')!;
    const until = dayjs().add(40, 'day').format('YYYY-MM-DD');
    expect(proposeTimes({ ...order, authorization: authOf(order, { authUntil: until }) }, [])).toHaveLength(3);
    expect(authOf(order, {})).toBe(order.authorization);
  });

  it('stops when the text is not delivered, and asks a nurse to call when the prep stays unread', () => {
    const status = (id: string, progress: Parameters<typeof orderStatus>[1]) => orderStatus(order(id), progress, proposeTimes(order(id), []));
    expect(status('edward', { offeredAt: dayjs().toISOString(), failed: true })).toBe('failed');
    const slot = OPENINGS[0];
    expect(status('lucille', { booked: slot, bookedAt: dayjs().toISOString() })).toBe('booked');
    expect(status('lucille', { booked: slot, bookedAt: dayjs().subtract(2, 'day').toISOString() })).toBe('prep');
    expect(status('lucille', { booked: slot, bookedAt: dayjs().subtract(2, 'day').toISOString(), prepRead: true })).toBe('booked');
  });
});
