import { describe, expect, it } from 'vitest';
import { msg } from '../../../lib/field-schemas';
import { emptyTaskForm, taskFormSchema } from './task-form-schema';

const valid = { ...emptyTaskForm(), recipients: ['user:1'], subject: 'Call back', startDate: '2026-09-21', taskType: 'general', priority: 'low', patient: 'p1' };

const errorsOf = (values: unknown) => {
  const result = taskFormSchema.safeParse(values);
  return result.success ? {} : Object.fromEntries(result.error.issues.map((i) => [i.path.join('.'), i.message]));
};

describe('taskFormSchema', () => {
  it('accepts the minimum', () => {
    expect(taskFormSchema.safeParse(valid).success).toBe(true);
  });

  it('needs a recipient, a subject and the three picks', () => {
    const errors = errorsOf({ ...valid, recipients: [], subject: '  ', taskType: '', priority: '', patient: '' });
    expect(errors.recipients).toBe(msg.selectOne);
    expect(errors.subject).toBe(msg.required('Subject'));
    expect(errors.taskType).toBe(msg.select('Type'));
    expect(errors.priority).toBe(msg.select('Priority'));
    expect(errors.patient).toBe(msg.select('Patient'));
  });

  it('refuses a due date before the start date', () => {
    expect(errorsOf({ ...valid, dueDate: '2026-09-20' }).dueDate).toBe(msg.after('Due Date', 'Start Date'));
    expect(taskFormSchema.safeParse({ ...valid, dueDate: '2026-09-21' }).success).toBe(true);
  });

  it('caps the message', () => {
    expect(errorsOf({ ...valid, message: 'x'.repeat(2001) }).message).toBe(msg.maxLength('Message', 2000));
  });
});
