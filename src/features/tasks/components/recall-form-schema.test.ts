import dayjs from '../../../lib/dayjs';
import { describe, expect, it } from 'vitest';
import { msg } from '../../../lib/field-schemas';
import { EMPTY_RECALL_FORM, recallFormSchema } from './recall-form-schema';

const errorsOf = (values: unknown) => {
  const result = recallFormSchema().safeParse(values);
  return result.success ? {} : Object.fromEntries(result.error.issues.map((i) => [i.path.join('.'), i.message]));
};

describe('recallFormSchema', () => {
  it('needs patient, provider, type and a due date', () => {
    const errors = errorsOf(EMPTY_RECALL_FORM);
    expect(errors.patient).toBe(msg.select('Patient'));
    expect(errors.provider).toBe(msg.select('Provider'));
    expect(errors.recallType).toBe(msg.select('Recall Type'));
    expect(errors.dueDate).toBe(msg.required('Due Date'));
  });

  it('refuses a past due date', () => {
    const filled = { ...EMPTY_RECALL_FORM, patient: 'p', provider: 'd', recallType: 't' };
    expect(errorsOf({ ...filled, dueDate: dayjs().subtract(1, 'day').format('YYYY-MM-DD') }).dueDate).toBe(msg.notPast('Due Date'));
    expect(recallFormSchema().safeParse({ ...filled, dueDate: dayjs().format('YYYY-MM-DD') }).success).toBe(true);
    expect(recallFormSchema(true).safeParse({ ...filled, dueDate: '2020-01-01' }).success).toBe(true);
  });
});
