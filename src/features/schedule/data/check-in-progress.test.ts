import { describe, expect, it } from 'vitest';
import { emptyCheckIn } from '../validation/check-in-schema';
import { msg } from '../../../lib/field-schemas';
import { arrivalAnswered, directivesAnswered, missingAnswers, outstandingSections, sectionDone, withdrawnDirectives } from './check-in-progress';

const v = (over: Partial<typeof emptyCheckIn>) => ({ ...emptyCheckIn, ...over });

describe('check-in progress', () => {
  it('walks the directives chain', () => {
    expect(directivesAnswered(v({}))).toBe(false);
    expect(directivesAnswered(v({ has_directives: 'yes' }))).toBe(false);
    expect(directivesAnswered(v({ has_directives: 'yes', directives_on_file: 'no' }))).toBe(true);
    expect(directivesAnswered(v({ has_directives: 'no', directives_offered: 'no' }))).toBe(true);
    expect(directivesAnswered(v({ has_directives: 'no', directives_offered: 'yes' }))).toBe(false);
    expect(directivesAnswered(v({ has_directives: 'no', directives_offered: 'yes', directives_outcome: 'declined' }))).toBe(true);
  });

  it('clears answers that stop applying', () => {
    expect(withdrawnDirectives(v({ has_directives: 'no', directives_on_file: 'yes' }))).toEqual({ directives_on_file: '' });
    expect(withdrawnDirectives(v({ has_directives: 'no', directives_offered: 'no', directives_outcome: 'received' })))
      .toEqual({ directives_outcome: '' });
    expect(withdrawnDirectives(v({ has_directives: 'yes', directives_on_file: 'yes' }))).toEqual({});
  });

  it('asks for a driver only when the discharge needs one', () => {
    expect(arrivalAnswered(v({ arrival_mode: 'friend', discharge_arrangement: 'rideshare' }))).toBe(true);
    expect(arrivalAnswered(v({ arrival_mode: 'friend', discharge_arrangement: 'designated_driver' }))).toBe(false);
    expect(arrivalAnswered(v({
      arrival_mode: 'friend', discharge_arrangement: 'designated_driver', driver_name: 'Sam', driver_phone: '7015550101',
    }))).toBe(true);
  });

  it('names each missing answer the way the field is labelled', () => {
    expect(missingAnswers(v({ has_directives: 'yes', arrival_mode: 'friend', discharge_arrangement: 'designated_driver' }))).toEqual({
      directives_on_file: msg.yesNo,
      driver_name: msg.required('Driver Name'),
      driver_phone: msg.required('Driver Phone'),
    });
    expect(missingAnswers(v({}))).toEqual({
      has_directives: msg.yesNo,
      arrival_mode: msg.select('Arrival Mode'),
      discharge_arrangement: msg.select('Discharge Arrangement'),
    });
    expect(missingAnswers(v({ has_directives: 'no', directives_offered: 'no', arrival_mode: 'friend', discharge_arrangement: 'rideshare' }))).toEqual({});
  });

  it('marks documents, the privacy notice included, done by signature', () => {
    expect(sectionDone('procedure', v({}), new Set(['procedure']))).toBe(true);
    expect(sectionDone('insurance', v({}), new Set(['procedure']))).toBe(false);
    expect(sectionDone('privacy', v({}), new Set(['privacy']))).toBe(true);
    expect(sectionDone('privacy', v({}), new Set())).toBe(false);
    expect(sectionDone('notes', v({ notes: '  ' }), new Set())).toBe(false);
  });

  it('holds Complete Check-In for every step but the optional notes', () => {
    const ids = (values: Partial<typeof emptyCheckIn>, signed: string[]) => outstandingSections(v(values), new Set(signed)).map((s) => s.id);
    expect(ids({}, [])).toEqual(['procedure', 'insurance', 'privacy', 'directives', 'arrival']);
    const done = { has_directives: 'no', directives_offered: 'no', arrival_mode: 'self_drove', discharge_arrangement: 'extended_recovery' };
    expect(ids(done, ['procedure', 'insurance', 'privacy'])).toEqual([]);
  });
});
