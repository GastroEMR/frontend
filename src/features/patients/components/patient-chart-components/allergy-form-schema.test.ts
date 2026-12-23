import dayjs from '../../../../lib/dayjs';
import { describe, expect, it } from 'vitest';
import { msg } from '../../../../lib/field-schemas';
import { allergyFormSchema } from './allergy-form-schema';

const base = { allergen: 'Penicillin', type: 'Drug', severity: 'Severe', reaction: '', status: 'Active', onsetDate: '', note: '' };
const firstError = (values: object, born = '') => allergyFormSchema(born).safeParse(values).error?.issues[0]?.message;

describe('allergyFormSchema', () => {
  it('requires the allergen, type, severity and status; onset date is optional', () => {
    expect(allergyFormSchema().safeParse(base).success).toBe(true);
    expect(firstError({ ...base, allergen: '  ' })).toBe(msg.required('Allergy'));
    expect(firstError({ ...base, type: '' })).toBe(msg.required('Type'));
    expect(firstError({ ...base, severity: '' })).toBe(msg.required('Severity'));
    expect(firstError({ ...base, status: '' })).toBe(msg.required('Status'));
  });

  it('rejects a future onset date and an over-long allergen', () => {
    expect(firstError({ ...base, onsetDate: dayjs().add(1, 'day').format('YYYY-MM-DD') })).toBe(msg.notFuture('Onset Date'));
    expect(firstError({ ...base, allergen: 'x'.repeat(201) })).toBe(msg.maxLength('Allergy', 200));
  });

  it('rejects an onset date before the date of birth', () => {
    expect(firstError({ ...base, onsetDate: '1990-01-01' }, '1999-03-10')).toBe("Onset Date cannot be before the patient's date of birth.");
    expect(allergyFormSchema('1999-03-10').safeParse({ ...base, onsetDate: '1999-03-10' }).success).toBe(true);
  });

  it('requires at least one letter in an allergen', () => {
    expect(firstError({ ...base, allergen: '12345' })).toBe(msg.invalid('Allergy'));
    expect(firstError({ ...base, allergen: '@#$%^&*' })).toBe(msg.invalid('Allergy'));
    expect(allergyFormSchema().safeParse({ ...base, allergen: 'A&B' }).success).toBe(true);
  });
});
