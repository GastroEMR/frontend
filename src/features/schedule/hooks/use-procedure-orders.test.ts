import { describe, expect, it } from 'vitest';
import { NINA, PATIENTS } from '../../../dummy-data/data/people';
import { appointmentRows, schedule } from '../../../dummy-data/data/schedule';
import { register, type Row } from '../../../dummy-data/server';
import dayjs from '../../../lib/dayjs';
import { bookedSlotOf, OPENINGS, PACKET, packetFor, PREP_STEPS, PROCEDURES, SAMPLE_ORDERS } from '../data/procedure-orders-data';
import { aloneRows, authOf, benefitAnswers, clearanceOf, feeStateOf, followUpTime, HAS_PROCEDURE_ORDERS, ordersAlone, orderStatus, type OrdersState, packetOf, prepStepsOf, proposeTimes, reminderTimes } from './use-procedure-orders';

const order = (id: string) => SAMPLE_ORDERS.find((row) => row.id === id)!;
const statusOf = (id: string, progress = {}) => orderStatus(order(id), progress, proposeTimes(order(id), []));

describe('procedure scheduling design', () => {
  it('is not there without the dummy data', () => {
    expect(HAS_PROCEDURE_ORDERS).toBe(false);
  });

  it('uses patients that exist, and times when the provider is free', () => {
    SAMPLE_ORDERS.forEach(({ mrn, name, dob, phone }) => expect([...PATIENTS, NINA].find((row) => row.mrn === mrn)).toMatchObject({ name, dob, phone }));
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

  it('sends times alone only once both checks are clear, once, and staff can withdraw them', () => {
    const at = dayjs().toISOString();
    const state = (progress: OrdersState['progress'] = {}): OrdersState => ({ progress, log: {}, opened: {}, gone: [] });
    const ids = (progress?: OrdersState['progress'], room = 25) => ordersAlone(state(progress), room, SAMPLE_ORDERS).map(({ id }) => id);
    expect(ids()).toEqual(['yuki', 'nina']);
    expect(ids({}, 1)).toEqual(['yuki']);
    // A clinician clears Henry's medical check: only then is the order the agent's to send.
    expect(ids({ henry: { medical: at } })).toEqual(['henry', 'yuki', 'nina']);
    const offered = proposeTimes(order('yuki'), []).map(({ id }) => id);
    expect(statusOf('yuki', { offered, offeredAt: at, alone: at })).toBe('alone');
    expect(statusOf('yuki', { offered, offeredAt: at, alone: at, looked: at })).toBe('offered');
    expect(statusOf('yuki', { alone: at, stopped: 'Withdrawn' })).toBe('person');
    expect(ids({ yuki: { alone: at } })).toEqual(['nina']);
    expect(aloneRows(state({ yuki: { offered, offeredAt: at, alone: at } }), SAMPLE_ORDERS)).toMatchObject([{ id: 'yuki', looked: false }]);
  });

  it('tells the patient the pre-procedure fee with the times, and takes it after the time is picked', () => {
    // Set by the practice for each procedure.
    expect(PROCEDURES.Colonoscopy.fee).toBeGreaterThan(0);
    expect(PROCEDURES.EGD.fee).toBeGreaterThan(0);
    const at = dayjs().toISOString();
    expect(feeStateOf({})).toBeUndefined();
    expect(feeStateOf({ offeredAt: at })).toBe('told');
    expect(feeStateOf({ offeredAt: at, booked: OPENINGS[0] })).toBe('unpaid');
    expect(feeStateOf({ offeredAt: at, booked: OPENINGS[0], feePaid: at })).toBe('paid');
    // An unpaid fee never changes where the order stands: the visit stays booked.
    expect(statusOf('yuki', { offeredAt: at, booked: OPENINGS[0], bookedAt: at })).toBe('booked');
  });

  it('answers insurance benefit questions from the insurance check, and leaves the rest to billing', () => {
    const answers = benefitAnswers(order('edward'));
    expect(answers.length).toBeGreaterThanOrEqual(3);
    expect(answers.find(([question]) => question.includes('authorization'))?.[1]).toContain('we have it');
    expect(benefitAnswers(order('yuki')).find(([question]) => question.includes('authorization'))?.[1]).toContain('does not ask for one');
    // A patient who pays themselves has no plan to ask about: every question goes to billing.
    expect(benefitAnswers(order('aisha'))).toEqual([]);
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

  it('asks each kind of procedure its own packet, with one answer in the patient’s own words', () => {
    const [colonoscopy, egd] = [packetFor('Colonoscopy'), packetFor('EGD')].map((items) => items.map(({ id }) => id));
    expect(colonoscopy).toContain('drink');
    expect(colonoscopy).not.toContain('fast');
    expect(egd).toContain('fast');
    expect(egd).not.toContain('drink');
    expect(packetFor('EGD').filter(({ kind }) => kind === 'words')).toHaveLength(1);
    expect(packetOf({ packet: { words: 'Only clear liquids' } }, packetFor('EGD'))).toMatchObject({ done: 1, total: egd.length });
  });

  it('never sends a prep reminder at night: one that falls there goes out at 8 PM the evening before', () => {
    const clock = (start: string) => reminderTimes(dayjs(start).toISOString()).map((at) => dayjs(at).format('ddd HH:mm'));
    // 1:00 PM on a Tuesday: 12 hours before is 1:00 AM, so that one moves to Monday 8:00 PM.
    expect(clock('2027-01-12T13:00:00')).toEqual(['Sat 13:00', 'Mon 13:00', 'Mon 20:00']);
    // 7:00 AM: the 3-day and 1-day ones fall before 8:00 AM and move to the evening before. 7:00 PM stays.
    expect(clock('2027-01-12T07:00:00')).toEqual(['Fri 20:00', 'Sun 20:00', 'Mon 19:00']);
    // 10:30 AM: 12 hours before is 10:30 PM, which moves back to 8:00 PM the same evening.
    expect(clock('2027-01-12T10:30:00')[2]).toBe('Mon 20:00');
  });

  it('times each prep step back from the visit, and offers the follow-up on a working day', () => {
    const steps = prepStepsOf('Colonoscopy', '2027-01-12T13:00:00.000Z');
    expect(steps).toHaveLength(PREP_STEPS.Colonoscopy.length);
    expect(dayjs('2027-01-12T13:00:00.000Z').diff(steps.find(({ id }) => id === 'dose2')!.at, 'hour')).toBe(5);
    // Two weeks after a Saturday is a Saturday: the visit moves to Monday, 10:00 AM.
    const visit = dayjs(followUpTime(dayjs('2027-01-09T13:00:00').toISOString(), 14));
    expect([visit.format('YYYY-MM-DD'), visit.format('HH:mm')]).toEqual(['2027-01-25', '10:00']);
  });

  it('wants an outside clearance three working days before, and never moves the visit for it', () => {
    const booked = { booked: { ...OPENINGS[0], start: dayjs('2027-01-14T13:00:00').toISOString() } };
    const cardiology = { clearance: { from: 'Cardiology' } };
    expect(clearanceOf({}, booked)).toBeUndefined();
    expect(clearanceOf(cardiology, {})).toBeUndefined();
    // Thursday the 14th: three working days before is Monday the 11th.
    const early = clearanceOf(cardiology, booked, dayjs('2027-01-08T09:00:00'))!;
    expect([dayjs(early.due).format('YYYY-MM-DD'), early.late]).toEqual(['2027-01-11', false]);
    expect(clearanceOf(cardiology, booked, dayjs('2027-01-11T09:00:00'))!.late).toBe(true);
    expect(clearanceOf(cardiology, { ...booked, clearanceAt: '2027-01-10T09:00:00Z' }, dayjs('2027-01-12T09:00:00'))!.late).toBe(false);
  });

  it('counts the packet item by item, and sends a flagged answer to a clinician', () => {
    const booked = { booked: OPENINGS[0], bookedAt: dayjs().toISOString() };
    const all = Object.fromEntries(PACKET.map(({ id, kind }) => [id, kind === 'question' ? 'No' : 'Read']));
    expect(packetOf({})).toMatchObject({ done: 0, total: PACKET.length, complete: false, flagged: [] });
    expect(packetOf({ packet: { driver: 'Read' } }).done).toBe(1);
    expect(packetOf({ packet: all })).toMatchObject({ complete: true, flagged: [] });
    // The agent never answers a medicine or sedation question: a clinician reads it before the visit.
    const flagged = { ...booked, packet: { ...all, thinner: 'Yes' } };
    expect(packetOf(flagged).flagged.map(({ id }) => id)).toEqual(['thinner']);
    expect(orderStatus(order('lucille'), flagged, [])).toBe('answer');
    expect(orderStatus(order('lucille'), { ...flagged, packetRead: dayjs().toISOString() }, [])).toBe('booked');
  });
});
