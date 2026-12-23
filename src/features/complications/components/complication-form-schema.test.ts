import dayjs from '../../../lib/dayjs';
import { describe, expect, it } from 'vitest';
import { msg } from '../../../lib/field-schemas';
import { complicationFormSchema, emptyComplicationForm } from './complication-form-schema';

const errorsOf = (values: unknown) => {
  const result = complicationFormSchema.safeParse(values);
  return result.success ? {} : Object.fromEntries(result.error.issues.map((i) => [i.path.join('.'), i.message]));
};

describe('complicationFormSchema', () => {
  it('needs a procedure, a type and a date', () => {
    const errors = errorsOf({ ...emptyComplicationForm(), occurredOn: '' });
    expect(errors.procedure).toBe(msg.required('Procedure'));
    expect(errors.complicationType).toBe(msg.select('Complication Type'));
    expect(errors.occurredOn).toBe(msg.required('Date of Occurrence'));
    // Severity and notes are optional.
    expect(errors.severity).toBeUndefined();
    expect(errors.notes).toBeUndefined();
  });

  it('asks what "Other" was, and only then', () => {
    const base = { ...emptyComplicationForm(), procedure: 'EGD' };
    expect(errorsOf({ ...base, complicationType: 'other' }).otherType).toBe(msg.required('Other Complication Type'));
    expect(errorsOf({ ...base, complicationType: 'other', otherType: '   ' }).otherType).toBe(msg.required('Other Complication Type'));
    expect(complicationFormSchema.safeParse({ ...base, complicationType: 'other', otherType: 'Post-ERCP pancreatitis' }).success).toBe(true);
    // A named type never asks for it.
    expect(errorsOf({ ...base, complicationType: 'bleeding' }).otherType).toBeUndefined();
    expect(errorsOf({ ...base, complicationType: 'other', otherType: 'x'.repeat(121) }).otherType).toBe(msg.maxLength('Other Complication Type', 120));
  });

  it('caps the procedure, refuses a future date, and defaults the date to today', () => {
    const filled = { ...emptyComplicationForm(), procedure: 'Colonoscopy', complicationType: 'bleeding' };
    expect(complicationFormSchema.safeParse(filled).success).toBe(true);
    expect(errorsOf({ ...filled, procedure: 'x'.repeat(121) }).procedure).toBe(msg.maxLength('Procedure', 120));
    expect(errorsOf({ ...filled, occurredOn: dayjs().add(1, 'day').format('YYYY-MM-DD') }).occurredOn).toBe(msg.notFuture('Date of Occurrence'));
    expect(emptyComplicationForm().occurredOn).toBe(dayjs().format('YYYY-MM-DD'));
  });

  it('takes only the types an encounter log has once tied to an encounter', () => {
    const caseDay = dayjs().subtract(2, 'day').format('YYYY-MM-DD');
    const linked = { ...emptyComplicationForm(), encounter: 'e-1', encounterDate: caseDay, procedure: 'Colonoscopy', complicationType: 'bleeding' };
    expect(complicationFormSchema.safeParse(linked).success).toBe(true);
    expect(errorsOf({ ...linked, complicationType: 'sedation_reaction' }).complicationType).toBe(msg.select('Complication Type'));
    expect(complicationFormSchema.safeParse({ ...linked, encounter: '', encounterDate: '', complicationType: 'sedation_reaction' }).success).toBe(true);
  });

  it('refuses a date before the encounter (KAN-1959)', () => {
    const caseDay = dayjs().subtract(2, 'day');
    const linked = { ...emptyComplicationForm(), encounterDate: caseDay.format('YYYY-MM-DD'), procedure: 'Colonoscopy', complicationType: 'bleeding' };
    expect(errorsOf({ ...linked, occurredOn: caseDay.subtract(1, 'day').format('YYYY-MM-DD') }).occurredOn).toBe('Date of Occurrence cannot be before the encounter date.');
    expect(errorsOf({ ...linked, occurredOn: caseDay.format('YYYY-MM-DD') }).occurredOn).toBeUndefined();
  });
});
