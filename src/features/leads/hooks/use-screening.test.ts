import { describe, expect, it } from 'vitest';
import { SAMPLE_SCREENINGS } from '../data/screening-data';
import { HAS_SCREENING, leadSource, mergeScreening, needsReferralCheck, phoneKey, resultOf, screeningFor } from './use-screening';

describe('referral screening design', () => {
  it('is not there without the dummy data', () => {
    expect(HAS_SCREENING).toBe(false);
    expect(screeningFor(SAMPLE_SCREENINGS[0].phone)).toBeUndefined();
    expect(leadSource(SAMPLE_SCREENINGS[0].phone)).toBe('Website');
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
});
