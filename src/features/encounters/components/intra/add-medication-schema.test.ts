import { describe, expect, it } from 'vitest';
import { msg } from '../../../../lib/field-schemas';
import { ADD_MEDICATION_DEFAULTS, addMedicationSchema } from './add-medication-schema';

const valid = { ...ADD_MEDICATION_DEFAULTS, name: 'Propofol', strength: '200', unit: 'mg', route: 'IV' };

describe('add medication schema', () => {
  it('requires the design\'s starred fields, with msg sentences', () => {
    const result = addMedicationSchema.safeParse(ADD_MEDICATION_DEFAULTS);
    const messages = Object.fromEntries(result.error!.issues.map((i) => [String(i.path[0]), i.message]));
    expect(messages).toEqual({
      name: msg.required('Medication Name'), strength: msg.required('Default Dosage'), unit: msg.required('Unit'), route: msg.select('Route'),
    });
  });

  it('takes a decimal default dosage and refuses anything else', () => {
    expect(addMedicationSchema.safeParse({ ...valid, strength: '2.5', concentration: '10 mg/mL', brand_name: 'Diprivan' }).success).toBe(true);
    expect(addMedicationSchema.safeParse({ ...valid, strength: 'two' }).error!.issues[0].message).toBe(msg.invalid('Default Dosage'));
  });
});
