import { describe, expect, it } from 'vitest';
import { interviewAnswersSchema, interviewSubmitSchema, parseAnswers } from './schema';

describe('parseAnswers', () => {
  it('fills an empty or partial form with every section, Other lines included', () => {
    const blank = parseAnswers({});
    expect(blank.conditions.other).toEqual(['', '']);
    expect(blank.allergies.other).toEqual(['', '', '']);
    expect(blank.immunizations.other).toEqual([]);
    expect(blank.social.alcohol).toEqual({ none: false, rows: [] });
    expect(blank.reviewed_with).toBe('');
  });

  it('turns an untouched input (undefined) into an empty string on the way out', () => {
    // What react-hook-form hands back for an "Other" box nobody typed in.
    const out = parseAnswers({ conditions: { items: [{ code: 'gerd' }], other: [undefined, 'x'] } });
    expect(out.conditions.other).toEqual(['', 'x']);
    expect(out.conditions.items).toEqual([{ code: 'gerd', when: '' }]);
  });

  it('keeps every Other line the patient added, up to the cap', () => {
    const five = ['a', 'b', 'c', 'd', 'e'];
    expect(parseAnswers({ conditions: { other: five } }).conditions.other).toEqual(five);
    const tooMany = Array.from({ length: 21 }, () => 'x');
    expect(interviewAnswersSchema.safeParse({ allergies: { other: tooMany } }).success).toBe(false);
    expect(interviewAnswersSchema.safeParse({ immunizations: { other: ['x'] } }).success).toBe(false);
  });

  it('keeps an exercise row\'s length', () => {
    const out = parseAnswers({ social: { exercise: { rows: [{ type: 'Walking', length: '30 minutes' }] } } });
    expect(out.social.exercise.rows[0]).toMatchObject({ type: 'Walking', length: '30 minutes', quantity: '' });
  });

  it('defaults the drug boxes beside None to unticked', () => {
    expect(parseAnswers({}).social.drugs).toEqual({ none: false, marijuana: false, other: false, rows: [] });
  });

  it('refuses a code the option file does not know', () => {
    expect(() => parseAnswers({ conditions: { items: [{ code: 'gout' }] } })).toThrow();
  });
});

describe('When:', () => {
  it('is an ISO date or blank — what the picker hands over', () => {
    const when = (text: string) =>
      interviewAnswersSchema.safeParse({ immunizations: { items: [{ code: 'flu', when: text }] } });
    expect(when('').success).toBe(true);
    expect(when('2019-03-01').success).toBe(true);
    const loose = when('Mar 2019');
    expect(loose.success).toBe(false);
    expect(loose.error?.issues[0].path).toEqual(['immunizations', 'items', 0, 'when']);
  });
});

describe('interviewSubmitSchema', () => {
  it('needs the two consents and reviewed-with, and nothing else', () => {
    const result = interviewSubmitSchema.safeParse(parseAnswers({}));
    expect(result.success).toBe(false);
    const paths = result.success ? [] : result.error.issues.map((issue) => issue.path.join('.'));
    expect(paths.sort()).toEqual(['consents.medication_history', 'consents.share_data', 'reviewed_with']);

    const ok = interviewSubmitSchema.safeParse(
      parseAnswers({ consents: { medication_history: 'yes', share_data: 'no' }, reviewed_with: 'patient' }),
    );
    expect(ok.success).toBe(true);
  });
});
