import { z } from 'zod';
import { msg, required, requiredSelect, text } from '../../../../lib/field-schemas';

/** Design's Category list: stored value → label. The column itself is free text, so older rows may hold anything. */
export const MEDICATION_CATEGORIES = [
  { value: 'sedation', label: 'Sedation' }, { value: 'analgesic', label: 'Analgesic' }, { value: 'antibiotic', label: 'Antibiotic' },
  { value: 'reversal', label: 'Reversal Agent' }, { value: 'emergency', label: 'Emergency' },
];
export const medicationCategoryLabel = (value: string) => MEDICATION_CATEGORIES.find((c) => c.value === value)?.label ?? value;

/** Intra → Medication inventory → Add medication (design "Save Medication"): the cart row the server stores. */
export const addMedicationSchema = z.object({
  name: required('Medication Name').pipe(z.string().max(200, msg.maxLength('Medication Name', 200))),
  generic_name: text('Generic Name', 200),
  brand_name: text('Brand Name', 200),
  category: z.string(),
  // The number only (the server's `strength`); Unit carries the measure.
  strength: required('Default Dosage').pipe(z.string().refine((v) => /^\d{1,7}(\.\d{1,3})?$/.test(v), msg.invalid('Default Dosage'))),
  unit: required('Unit').pipe(z.string().max(16, msg.maxLength('Unit', 16))),
  route: requiredSelect('Route'),
  concentration: text('Concentration', 32),
});

export type AddMedicationValues = z.infer<typeof addMedicationSchema>;

export const ADD_MEDICATION_DEFAULTS: AddMedicationValues = {
  name: '', generic_name: '', brand_name: '', category: '', strength: '', unit: '', route: '', concentration: '',
};
