import { describe, expect, it } from 'vitest';
import { NINA, PATIENTS } from '../../../dummy-data/data/people';
import { appointmentRows } from '../../../dummy-data/data/schedule';
import { register } from '../../../dummy-data/server';
import { schedule } from '../../../dummy-data/data/schedule';
import dayjs from '../../../lib/dayjs';
import { CARD_NEW, DESK_STAFF, SAMPLE_CHECK_INS } from '../data/self-check-in-data';
import { aloneRows, amountDue, cardsAlone, checkedInBy, collectedOf, findVisit, HAS_SELF_CHECK_IN, hereLock, itemsOf, paidOf, statusOf, totalDue } from './use-self-check-in';

const visit = (id: string) => SAMPLE_CHECK_INS.find((row) => row.id === id)!;
const identity = (id: string) => ({ last: visit(id).last, dob: visit(id).dob, phone4: visit(id).phone.slice(-4) });

describe('self check-in design', () => {
  it('is not there without the dummy data', () => {
    expect(HAS_SELF_CHECK_IN).toBe(false);
  });

  it("uses the patients and visits of today's dummy schedule", () => {
    register(schedule);
    const today = appointmentRows().filter((row) => dayjs(String(row.start_datetime)).isSame(dayjs(), 'day'));
    SAMPLE_CHECK_INS.forEach(({ mrn, first, last, dob, phone, time, type, location, later }) => {
      expect([...PATIENTS, NINA].find((row) => row.mrn === mrn)).toMatchObject({ name: `${first} ${last}`, dob, phone });
      // Nina's visit is on the coverage run's day, not today.
      if (later) return;
      const row = today.find((booked) => dayjs(String(booked.start_datetime)).format('HH:mm') === time);
      expect(row).toMatchObject({ patient: { name: `${first} ${last}` }, appointment_type: { name: type }, location: { name: location } });
    });
  });

  it('replaces the insurance alone only from a finished new card, once, and staff can put the old one back', () => {
    const progress = (id: string, change = {}) => (row: { id: string; checkIn: object }) => ({ ...row.checkIn, ...(row.id === id ? change : {}) });
    expect(cardsAlone(SAMPLE_CHECK_INS, progress(''), 25).map(({ id }) => id)).toEqual(['henry']);
    expect(cardsAlone(SAMPLE_CHECK_INS, progress(''), 0)).toEqual([]);
    const done = { cardDecision: 'replaced' as const, alone: '2026-01-05T10:00:00Z' };
    expect(statusOf(visit('henry'), { ...visit('henry').checkIn, ...done })).toBe('alone');
    expect(statusOf(visit('henry'), { ...visit('henry').checkIn, ...done, looked: done.alone })).toBe('arrived');
    expect(statusOf(visit('henry'), { ...visit('henry').checkIn, ...done, cardDecision: 'kept' })).toBe('arrived');
    expect(cardsAlone(SAMPLE_CHECK_INS, progress('henry', { alone: done.alone }), 25)).toEqual([]);
    expect(aloneRows(progress('henry', done), SAMPLE_CHECK_INS)).toMatchObject([{ id: 'henry', looked: false }]);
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
    // The link for George was held back: its message had an empty field. Sending it puts him back to waiting.
    expect(statusOf(visit('george'))).toBe('unsent');
    expect(statusOf(visit('george'), { ...visit('george').checkIn, unsent: undefined })).toBe('waiting');
    expect(statusOf(visit('george'), { ...visit('george').checkIn, from: 'tablet' })).toBe('waiting');
    expect(statusOf(visit('lucille'))).toBe('ready');
    expect(statusOf(visit('nadia'))).toBe('help');
    expect(statusOf(visit('nadia'), { ...visit('nadia').checkIn, arrived: true })).toBe('help');
  });

  it('takes "I am here" on the link as what the patient says, never as Arrived', () => {
    // The link works from the car park or from home: only the tablet at the clinic, or a person, marks Arrived.
    const said = { ...visit('lucille').checkIn, here: true };
    expect(statusOf(visit('lucille'), said)).toBe('here');
    expect(statusOf(visit('lucille'), { ...said, arrived: true })).toBe('arrived');
    expect(statusOf(visit('lucille'), { ...said, here: false })).toBe('ready');
    // Offered from 30 minutes before the visit, and still to a late patient.
    const at = (clock: string) => dayjs(`2026-12-28T${clock}`);
    expect(hereLock('13:00', at('09:00'))).toContain('from 12:30 PM');
    expect(hereLock('13:00', at('12:29'))).not.toBe('');
    expect(hereLock('13:00', at('12:30'))).toBe('');
    expect(hereLock('13:00', at('13:20'))).toBe('');
  });

  it('keeps a new card for staff to approve', () => {
    const { checkIn } = visit('henry');
    expect(statusOf(visit('henry'))).toBe('approve');
    expect(statusOf(visit('henry'), { ...checkIn, cardDecision: 'kept' })).toBe('arrived');
  });

  it('asks for a payment only when staff approved an estimate for the visit', () => {
    expect(amountDue(visit('george'), {})).toBe('$45.00');
    // No approved estimate is not the same as nothing to pay: there is no amount at all.
    expect(visit('theodore').estimate).toBeUndefined();
    expect(amountDue(visit('theodore'), {})).toBeUndefined();
    // A new card is checked then and there, and the copay is still shown: the one the new plan answered.
    expect(amountDue(visit('george'), { card: 'new' })).toBe(CARD_NEW.copay);
    expect(amountDue(visit('theodore'), { card: 'new' })).toBe(CARD_NEW.copay);
    SAMPLE_CHECK_INS.filter(({ estimate }) => !estimate).forEach(({ checkIn }) => expect(checkIn.copay).not.toBe('paid'));
  });

  it('shows the link as a list of items, each with its own state', () => {
    // George has a second plan and is a new patient: both add an item. Without them the list is the usual four.
    const full = visit('george');
    expect(itemsOf(full, {}).map(({ id }) => id)).toEqual(['id', 'card', 'card2', 'forms', 'intake', 'pay']);
    expect(itemsOf(full, { card2: true, intake: ['history'] }).filter(({ id }) => id === 'card2' || id === 'intake')).toMatchObject([{ done: true }, { done: false, state: '1 of 2 filled in' }]);
    const george = { estimate: full.estimate, balance: full.balance };
    expect(itemsOf(george, {}).map(({ id, done }) => [id, done])).toEqual([['id', false], ['card', false], ['forms', false], ['pay', false]]);
    const half = itemsOf(george, { photoId: true, card: 'same', signed: ['privacy'] });
    expect(half.map(({ done }) => done)).toEqual([true, true, false, false]);
    expect(half[2].state).toBe('1 of 2 signed');
    // The copay and the balance on the account together.
    expect(half[3].state).toBe('$80.00 due');
    expect(itemsOf(george, { copay: 'paid' })[3]).toMatchObject({ done: true, state: '$45.00 paid' });
    expect(itemsOf(george, { copay: 'paid', balancePaid: true })[3]).toMatchObject({ done: true, state: '$80.00 paid' });
    // No approved estimate and no balance: nothing to pay on the phone, so the item is not left open.
    expect(itemsOf(visit('theodore'), {})[3]).toMatchObject({ done: true, state: 'At the front desk' });
    // A new card: the payment waits until the card is photographed and checked, then shows the new plan's copay.
    expect(itemsOf(george, {}, true)[3]).toMatchObject({ done: false, state: 'After your new card is checked' });
    expect(itemsOf(george, { card: 'new' })[3]).toMatchObject({ done: false, state: '$65.00 due' });
  });

  it('shows the copay and flags any balance on the account, and the patient can pay both', () => {
    const george = visit('george');
    expect(totalDue(george, {})).toBe('$80.00');
    // No balance: the total is the copay. Neither: nothing to pay.
    expect(totalDue(visit('isaac'), {})).toBe('$75.00');
    expect(totalDue(visit('theodore'), {})).toBeUndefined();
    expect(paidOf(george, { copay: 'paid', balancePaid: true })).toBe('$80.00');
    expect(paidOf(george, { copay: 'desk' })).toBeUndefined();
    // The staff view says what was collected, and flags a balance that was not.
    expect(collectedOf(george, { copay: 'paid', balancePaid: true })).toEqual({ copay: '$45.00 paid at check-in', balance: '$35.00 paid at check-in', flagged: false });
    expect(collectedOf(visit('lucille'), visit('lucille').checkIn)).toMatchObject({ copay: '$60.00 paid at check-in', flagged: true });
    expect(collectedOf(visit('isaac'), visit('isaac').checkIn)).toMatchObject({ balance: 'None on the account', flagged: false });
    expect(SAMPLE_CHECK_INS.some(({ balance }) => balance)).toBe(true);
    expect(SAMPLE_CHECK_INS.some(({ balance }) => !balance)).toBe(true);
  });

  it('says who checked the patient in and when: the kiosk, the phone link or a staff member', () => {
    expect(checkedInBy(visit('isaac').checkIn)).toBe('Kiosk, at 08:05 AM');
    expect(checkedInBy(visit('grace').checkIn)).toBe('Phone link, at the day before, 06:12 PM');
    expect(checkedInBy({ from: 'link', helped: true, finished: true, finishedAt: '02:20 PM' })).toBe(`${DESK_STAFF}, at 02:20 PM`);
    // Not finished: nobody checked the patient in yet.
    expect(checkedInBy(visit('nadia').checkIn)).toBeUndefined();
    SAMPLE_CHECK_INS.filter(({ checkIn }) => checkIn.finished).forEach(({ checkIn }) => expect(checkedInBy(checkIn)).toBeDefined());
  });
});
