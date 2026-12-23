import dayjs from '../../../lib/dayjs';
import { z } from 'zod';
import { msg, optionalDate, required, requiredDate, requiredSelect, text } from '../../../lib/field-schemas';
import type { Task } from '../../../sdk/schemas';

const facts = {
  subject: required('Subject').max(200, msg.maxLength('Subject', 200)),
  message: text('Message', 2000),
  // Plain strings, worded as selections — `z.enum` would list every value in its message.
  taskType: requiredSelect('Type'),
  priority: requiredSelect('Priority'),
  patient: requiredSelect('Patient'),
  startDate: requiredDate('Start Date'),
  dueDate: optionalDate('Due Date'),
};

const dueAfterStart = (v: { startDate: string; dueDate: string }) =>
  !v.dueDate || !dayjs(v.dueDate).isBefore(dayjs(v.startDate), 'day');
const dueAfterStartError = { path: ['dueDate'], message: msg.after('Due Date', 'Start Date') };

/** A new task: at least one recipient (`user:<uuid>` / `role:<uuid>` keys — see `recipientKey`). */
export const taskFormSchema = z
  .object({ recipients: z.array(z.string()).min(1, msg.selectOne), ...facts })
  .refine(dueAfterStart, dueAfterStartError);

/** Editing: the recipient is already fixed, only the facts change. */
export const taskEditSchema = z
  .object({ recipients: z.array(z.string()), ...facts })
  .refine(dueAfterStart, dueAfterStartError);

export type TaskFormValues = z.infer<typeof taskFormSchema>;

export const emptyTaskForm = (): TaskFormValues => ({
  recipients: [],
  subject: '',
  message: '',
  taskType: '',
  priority: 'low',
  patient: '',
  startDate: dayjs().format('YYYY-MM-DD'),
  dueDate: '',
});

/** An existing task's editable facts as form values; recipients are not re-editable. */
export const taskFormFrom = (task: Task): TaskFormValues => ({
  recipients: [],
  subject: task.subject,
  message: task.message,
  taskType: task.task_type,
  priority: task.priority,
  patient: task.patient?.uuid ?? '',
  startDate: task.start_date,
  dueDate: task.due_date ?? '',
});
