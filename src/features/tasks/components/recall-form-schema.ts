import dayjs from '../../../lib/dayjs';
import { z } from 'zod';
import { msg, requiredDate, requiredSelect, text } from '../../../lib/field-schemas';

/** `editing` keeps whatever due date the recall already has, even a past one. */
export const recallFormSchema = (editing = false) => z.object({
  patient: requiredSelect('Patient'),
  provider: requiredSelect('Provider'),
  location: z.string(),
  recallType: requiredSelect('Recall Type'),
  dueDate: requiredDate('Due Date').refine(
    (v) => editing || !dayjs(v).isBefore(dayjs(), 'day'),
    msg.notPast('Due Date'),
  ),
  note: text('Description', 2000),
});

export type RecallFormValues = z.infer<ReturnType<typeof recallFormSchema>>;

export const EMPTY_RECALL_FORM: RecallFormValues = {
  patient: '',
  provider: '',
  location: '',
  recallType: '',
  dueDate: '',
  note: '',
};
