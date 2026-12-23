import { z } from 'zod';
import { msg } from '../../../lib/field-schemas';

export interface MedicationFormValues {
  name: string;
  strength: string;
  unit: string;
  category: string;
  isActive: boolean;
}

/**
 * Validation for one medication.
 *
 * Only the shape of the input. Whether this name and strength already exist is
 * the server's call — the list is paginated, so the browser never sees every
 * row — and its sentence comes back through the drawer's error toast.
 */
export const medicationSchema = z.object({
  name: z.string().trim().min(1, msg.required('Medication Name')).max(200, msg.maxLength('Medication Name', 200)),
  // The number only — `unit` carries the measure. `5 mg/mL` cannot be stored,
  // so it is rejected here rather than by the database.
  strength: z
    .string()
    .trim()
    .refine(
      (value) => value === '' || /^\d{1,7}(\.\d{1,3})?$/.test(value),
      msg.invalid('Strength'),
    ),
  unit: z.string().trim().min(1, msg.select('Unit')).max(16, msg.maxLength('Unit', 16)),
  category: z.string().trim().max(60, msg.maxLength('Category', 60)),
  isActive: z.boolean(),
});
