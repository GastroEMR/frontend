import { z } from 'zod';
import { msg, required, text } from '../../../../lib/field-schemas';

export const medicationFormSchema = z.object({
  name: required('Medication')
    .max(200, msg.maxLength('Medication', 200))
    .refine((value) => /\p{L}/u.test(value), msg.invalid('Medication')),
  dose: text('Dose', 120),
  route: text('Route', 40),
  frequency: text('Frequency', 120),
  note: text('Note', 500),
});

export type MedicationFormValues = z.infer<typeof medicationFormSchema>;
