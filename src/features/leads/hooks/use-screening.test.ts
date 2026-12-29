import { describe, expect, it } from 'vitest';
import { SAMPLE_AGENT_FAXES } from '../../referrals/data/fax-agent-data';
import { OFFICES, officeFor, openTimes, SAMPLE_SCREENINGS, VISIT_TYPES } from '../data/screening-data';
import { codeLock, EMPTY_SCREENING_STATE, HAS_SCREENING, leadSource, matchDecision, mergeScreening, offersTimes, needsReferralCheck, phoneKey, referralFaxFor, requestFor, requestsAlone, requestsFrom, resultOf, samePerson, screeningFor, toConfirm } from './use-screening';

describe('a possible match between a request and a fax', () => {
  it('stays open until a person says it is the same patient or another one', () => {
    expect(matchDecision('sure', {})).toBe('same');
    expect(matchDecision('possible', {})).toBe('open');
    expect(matchDecision('possible', { same: '2026-01-05T10:00:00Z' })).toBe('same');
    expect(matchDecision('sure', { other: '2026-01-05T10:00:00Z' })).toBe('other');
  });
});

describe('referral screening design', () => {
  it('is not there without the dummy data', () => {
    expect(HAS_SCREENING).toBe(false);
    expect(screeningFor(SAMPLE_SCREENINGS[0].phone)).toBeUndefined();
    expect(leadSource(SAMPLE_SCREENINGS[0].phone)).toBe('Website');
  });

  it('holds a time only for a phone that entered the texted code', () => {
    expect(codeLock('')).not.toBe('');
    expect(codeLock('12345')).not.toBe('');
    expect(codeLock('12a456')).not.toBe('');
    expect(codeLock(' 482913 ')).toBe('');
  });

  it('lets an emergency answer win over everything else', () => {
    expect(resultOf({ answers: { emergency: true }, wants: 'Mornings' })).toBe('emergency');
    expect(resultOf({ answers: { emergency: true, signs: [] }, wants: 'Mornings' })).toBe('emergency');
  });

  it('never reads a half-filled page as routine', () => {
    expect(resultOf({ answers: {}, wants: 'Mornings' })).toBe('incomplete');
    expect(resultOf({ answers: { emergency: false }, wants: 'Mornings' })).toBe('incomplete');
    expect(resultOf({ answers: { emergency: false, signs: [] }, wants: 'Mornings' })).toBe('routine');
    expect(resultOf({ answers: { emergency: false, signs: ['Blood in the stool'] }, wants: 'Mornings' })).toBe('prompt');
  });

  it('lets a patient pick a time for an office visit only, and never after a warning answer', () => {
    const clear = { emergency: false, signs: [] };
    expect(VISIT_TYPES.filter(({ label }) => offersTimes({ visit: label, answers: clear })).map(({ label }) => label)).toEqual(['New patient visit', 'Follow-up visit']);
    expect(offersTimes({ visit: 'Colonoscopy screening', answers: clear })).toBe(false);
    expect(offersTimes({ visit: 'New patient visit', answers: { emergency: false, signs: ['Blood in the stool'] } })).toBe(false);
    expect(offersTimes({ visit: 'New patient visit', answers: { emergency: true } })).toBe(false);
    expect(offersTimes({ visit: 'New patient visit', answers: {} })).toBe(false);
    // Three times on working days, all in the future.
    const times = openTimes();
    expect(times).toHaveLength(3);
    times.forEach((time) => expect([0, 6]).not.toContain(new Date(time).getDay()));
    // A sample lead shows a picked time, and it is a routine office visit.
    const picked = SAMPLE_SCREENINGS.filter((row) => row.picked);
    expect(picked.length).toBeGreaterThan(0);
    picked.forEach((row) => { expect(offersTimes(row)).toBe(true); expect(resultOf(row)).toBe('routine'); });
  });

  it('asks staff to check the referral for an HMO plan only', () => {
    expect(needsReferralCheck('HealthFirst HMO')).toBe(true);
    expect(needsReferralCheck('Blue Shield PPO')).toBe(false);
    expect(needsReferralCheck()).toBe(false);
  });

  it('shows every result, each lead with a name and a phone to call back', () => {
    expect(new Set(SAMPLE_SCREENINGS.map(resultOf))).toEqual(new Set(['emergency', 'prompt', 'routine', 'incomplete']));
    SAMPLE_SCREENINGS.forEach(({ first, last, phone }) => {
      expect(first && last).toBeTruthy();
      expect(phoneKey(phone)).toHaveLength(10);
    });
    expect(new Set(SAMPLE_SCREENINGS.map(({ phone }) => phoneKey(phone))).size).toBe(SAMPLE_SCREENINGS.length);
  });

  it('reads a page left before Send as not finished', () => {
    expect(resultOf({ answers: { emergency: false, signs: [] } })).toBe('incomplete');
    expect(resultOf({ answers: { emergency: true } })).toBe('emergency');
  });

  it('keeps an emergency answer when the same phone sends the form again', () => {
    const [urgent] = SAMPLE_SCREENINGS;
    const again = { ...urgent, received: 'later', answers: {} };
    expect(mergeScreening(urgent, again)).toMatchObject({ answers: { emergency: true }, sentTwice: true });
    expect(mergeScreening(urgent, { ...urgent, wants: 'Mornings' }).sentTwice).toBeUndefined();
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

  it('confirms alone only a routine request with no open question, once, and never on a rejected lead', () => {
    const at = '2026-01-05T10:00:00Z';
    const state = (part = {}) => ({ ...EMPTY_SCREENING_STATE, ...part });
    const names = (part = {}, room = 25) => requestsAlone(state(part), room, SAMPLE_SCREENINGS, SAMPLE_AGENT_FAXES).map(({ first }) => first);
    const [owen, nina, thomas] = ['5555550845', '5555550843', '5555550162'];
    // Staff could confirm four. Hector has a warning answer and an HMO plan, and Thomas a possible match nobody decided.
    expect(toConfirm(state(), SAMPLE_SCREENINGS).map(({ first }) => first)).toEqual(['Hector', 'Nina', 'Owen', 'Thomas']);
    expect(names()).toEqual(['Nina', 'Owen']);
    expect(names({}, 1)).toEqual(['Nina']);
    expect(names({ same: { [thomas]: at } })).toEqual(['Nina', 'Owen', 'Thomas']);
    expect(names({ rejected: { [owen]: at } })).toEqual(['Nina']);
    // Staff took it back: it waits for them again, and the agent does not confirm it a second time.
    expect(names({ alone: { [nina]: at } })).toEqual(['Owen']);
    expect(toConfirm(state({ alone: { [nina]: at } }), SAMPLE_SCREENINGS).map(({ first }) => first)).toContain('Nina');
  });

  it('knows which office a card or link belongs to, and counts the requests of each', () => {
    expect(officeFor('harbor').name).toBe('Harborview Internal Medicine');
    // An old card with no code, and the old link address, still land on their office.
    expect(officeFor(null).code).toBe('lakeside');
    expect(officeFor(null, 'link')).toMatchObject({ code: 'northgate', source: 'Referral link' });
    expect(officeFor('unknown').code).toBe('lakeside');
    // Every sample request names an office that has a card or a link.
    SAMPLE_SCREENINGS.forEach(({ office }) => expect(OFFICES.map(({ name }) => name)).toContain(office));
    expect(requestsFrom('Lakeside Family Medicine', SAMPLE_SCREENINGS)).toBeGreaterThan(0);
    expect(requestsFrom('Harborview Internal Medicine', SAMPLE_SCREENINGS)).toBe(0);
  });
});
