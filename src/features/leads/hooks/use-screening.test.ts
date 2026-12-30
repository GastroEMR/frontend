import { describe, expect, it } from 'vitest';
import { SAMPLE_AGENT_FAXES } from '../../referrals/data/fax-agent-data';
import { OFFICES, officeFor, openTimes, SAMPLE_SCREENINGS } from '../data/screening-data';
import dayjs from '../../../lib/dayjs';
import { appointmentFor, callBy, callDue, HAS_SCREENING, leadSource, matchDecision, mergeScreening, needsReferralCheck, phoneKey, referralFaxFor, requestFor, requestsFrom, resultOf, samePerson, screeningFor } from './use-screening';

describe('a possible match between a request and a fax', () => {
  it('stays open until a person says it is the same patient or another one', () => {
    expect(matchDecision('sure', {})).toBe('same');
    expect(matchDecision('possible', {})).toBe('open');
    expect(matchDecision('possible', { same: '2026-01-05T10:00:00Z' })).toBe('same');
    expect(matchDecision('sure', { other: '2026-01-05T10:00:00Z' })).toBe('other');
  });
});

describe('website lead design', () => {
  it('is not there without the dummy data', () => {
    expect(HAS_SCREENING).toBe(false);
    expect(screeningFor(SAMPLE_SCREENINGS[0].phone)).toBeUndefined();
    expect(leadSource(SAMPLE_SCREENINGS[0].phone)).toBe('Website');
  });

  it('treats no answer as urgent: a request is complete or not finished', () => {
    expect(resultOf({ answers: {}, wants: 'Mornings' })).toBe('incomplete');
    expect(resultOf({ answers: { reasons: [] } })).toBe('incomplete');
    expect(resultOf({ answers: { reasons: [] }, wants: 'Mornings' })).toBe('routine');
    expect(resultOf({ answers: { reasons: ['Blood in the stool'] }, wants: 'Mornings' })).toBe('routine');
  });

  it('offers no times: a visit is booked by the front desk on the call, and then shows on the lead', () => {
    const booked = SAMPLE_SCREENINGS.filter((row) => row.appointment);
    expect(booked.length).toBeGreaterThan(0);
    // A booked lead was reached first, and no call is due on it any more.
    booked.forEach((row) => { expect(row.reachOuts?.length).toBeGreaterThan(0); expect(callDue({ ...row, received: '2020-01-01T00:00:00Z' }, 0)).toBeUndefined(); });
    const times = openTimes();
    expect(times).toHaveLength(3);
    times.forEach((time) => expect([0, 6]).not.toContain(new Date(time).getDay()));
  });

  it('asks for a call within 24 hours of every request, until a reach-out is made or the visit is booked', () => {
    const received = '2026-01-05T10:00:00Z';
    expect(callBy(received)).toBe('2026-01-06T10:00:00.000Z');
    expect(callDue({ received }, 0, dayjs('2026-01-05T12:00:00Z'))).toBe('due');
    expect(callDue({ received }, 0, dayjs('2026-01-06T10:00:01Z'))).toBe('late');
    expect(callDue({ received }, 1, dayjs('2026-01-07T10:00:00Z'))).toBeUndefined();
    expect(callDue({ received, appointment: received }, 0, dayjs('2026-01-07T10:00:00Z'))).toBeUndefined();
    // The sample leads show none, one and two reach-outs, never more than the three the list has columns for.
    expect(new Set(SAMPLE_SCREENINGS.map(({ reachOuts }) => reachOuts?.length ?? 0))).toEqual(new Set([0, 1, 2]));
    // Without the dummy data there is no request, so no appointment to show.
    expect(appointmentFor(SAMPLE_SCREENINGS[0].phone)).toBeUndefined();
  });

  it('asks staff to check the referral for an HMO plan only', () => {
    expect(needsReferralCheck('HealthFirst HMO')).toBe(true);
    expect(needsReferralCheck('Blue Shield PPO')).toBe(false);
    expect(needsReferralCheck()).toBe(false);
  });

  it('shows every result, each lead with a name and a phone to call back', () => {
    expect(new Set(SAMPLE_SCREENINGS.map(resultOf))).toEqual(new Set(['routine', 'incomplete']));
    SAMPLE_SCREENINGS.forEach(({ first, last, phone }) => {
      expect(first && last).toBeTruthy();
      expect(phoneKey(phone)).toHaveLength(10);
    });
    expect(new Set(SAMPLE_SCREENINGS.map(({ phone }) => phoneKey(phone))).size).toBe(SAMPLE_SCREENINGS.length);
  });

  it('keeps one lead, with its reach-outs, when the same phone sends the form again', () => {
    const first = SAMPLE_SCREENINGS.find(({ reachOuts }) => reachOuts?.length)!;
    const again = { ...first, received: 'later', answers: {}, reachOuts: undefined };
    expect(mergeScreening(first, again)).toMatchObject({ reachOuts: first.reachOuts, sentTwice: true });
    expect(mergeScreening(first, { ...first, wants: 'Mornings' }).sentTwice).toBeUndefined();
    expect(mergeScreening(undefined, again)).toBe(again);
  });

  it('joins a request and a referral fax only on a last name with a birth date or a phone', () => {
    const request = { first: 'Nina', last: 'Sorensen', dob: '1976-02-08', phone: '(555) 555-0843' };
    const onFax = { firstName: 'Nina', lastName: 'SORENSEN', dob: '1976-02-08', phone: '555-555-0843' };
    expect(samePerson(request, onFax)).toBe('sure');
    expect(samePerson(request, { ...onFax, firstName: 'N.' })).toBe('sure');
    expect(samePerson(request, { ...onFax, firstName: 'Nadia', phone: '' })).toBeUndefined();
    // No birth date to compare, or two that differ: the phone alone makes it possible, never sure.
    expect(samePerson({ ...request, dob: '' }, onFax)).toBe('possible');
    expect(samePerson(request, { ...onFax, dob: '1980-01-01' })).toBe('possible');
    expect(samePerson({ ...request, dob: '' }, { ...onFax, phone: '' })).toBeUndefined();
    expect(samePerson({ ...request, last: 'Sorenson' }, onFax)).toBeUndefined();
  });

  it('finds the referral fax for a request, and the request for a patient on a fax', () => {
    const nina = SAMPLE_SCREENINGS.find(({ first }) => first === 'Nina')!;
    const found = referralFaxFor(nina, SAMPLE_AGENT_FAXES);
    expect(found).toMatchObject({ fax: { id: 'AGENT-NEW' }, match: 'sure' });
    expect(requestFor(found!.fax.patients[0].extracted, SAMPLE_SCREENINGS)).toMatchObject({ screening: nina, match: 'sure' });
    expect(referralFaxFor(SAMPLE_SCREENINGS[0], SAMPLE_AGENT_FAXES)).toBeUndefined();
    // The fax has no birth date, so the same last name and phone are only a possible match: staff decide.
    const thomas = SAMPLE_SCREENINGS.find(({ first }) => first === 'Thomas')!;
    expect(referralFaxFor(thomas, SAMPLE_AGENT_FAXES)).toMatchObject({ fax: { id: 'AGENT-NO-DOB' }, match: 'possible' });
    // Without the dummy data there is nothing to look in.
    expect(referralFaxFor(nina)).toBeUndefined();
  });

  it('knows which office a card or link belongs to, and counts the requests of each', () => {
    expect(officeFor('harbor').name).toBe('Harborview Internal Medicine');
    // An old card with no code, and the old link address, still land on their office.
    expect(officeFor(null).code).toBe('lakeside');
    expect(officeFor(null, 'link')).toMatchObject({ code: 'northgate', source: 'Website link' });
    expect(officeFor('unknown').code).toBe('lakeside');
    // Every sample request names an office that has a card or a link.
    SAMPLE_SCREENINGS.forEach(({ office }) => expect(OFFICES.map(({ name }) => name)).toContain(office));
    expect(requestsFrom('Lakeside Family Medicine', SAMPLE_SCREENINGS)).toBeGreaterThan(0);
    expect(requestsFrom('Harborview Internal Medicine', SAMPLE_SCREENINGS)).toBe(0);
  });
});
