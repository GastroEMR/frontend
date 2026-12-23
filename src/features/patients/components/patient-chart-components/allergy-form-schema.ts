import { z } from 'zod';
import { msg, required, text } from '../../../../lib/field-schemas';
import { pastDate } from './history-form-schemas';

/** `born` is the patient's ISO date of birth ('' when unknown); onset can't precede it. */
export const allergyFormSchema = (born = '') => z.object({
  allergen: required('Allergy')
    .max(200, msg.maxLength('Allergy', 200))
    .refine((value) => /\p{L}/u.test(value), msg.invalid('Allergy')),
  type: required('Type'),
  severity: required('Severity'),
  reaction: text('Reaction', 200),
  status: required('Status'),
  onsetDate: pastDate('Onset Date').refine((value) => !value || !born || value >= born, "Onset Date cannot be before the patient's date of birth."),
  note: text('Note', 500),
});

export type AllergyFormValues = z.infer<ReturnType<typeof allergyFormSchema>>;
