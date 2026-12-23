import { describe, expect, it } from 'vitest';
import { answeredSections } from './progress';
import { emptyAnswers } from './schema';

describe('answeredSections', () => {
  it('counts nothing on a blank form', () => {
    expect(answeredSections(emptyAnswers()).size).toBe(0);
  });

  it('counts a section once anything in it is filled', () => {
    const answers = emptyAnswers();
    answers.studies.none = true;
    answers.allergies.other[1] = 'Penicillin';
    answers.demographics.marital_status = 'married';
    expect([...answeredSections(answers)].sort()).toEqual(['allergies', 'social', 'studies']);
  });

  it('counts consents only when all three required answers are in', () => {
    const answers = emptyAnswers();
    answers.consents.medication_history = 'yes';
    answers.consents.share_data = 'no';
    expect(answeredSections(answers).has('consents')).toBe(false);
    answers.reviewed_with = 'patient';
    expect(answeredSections(answers).has('consents')).toBe(true);
  });
});
