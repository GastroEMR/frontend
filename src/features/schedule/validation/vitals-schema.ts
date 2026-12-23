import { z } from 'zod';
import { msg } from '../../../lib/field-schemas';
import { HEIGHT_IN, WEIGHT_LB, bloodPressureField } from '../../patients/components/patient-chart-components/vitals-form-schema';

/**
 * A number in the unit the window shows, to `places` decimals, from `min` to
 * `max` (clinical limits, KAN-1815). Blank is "required", or fine for an
 * optional reading; letters, signs and extra decimals are "Enter a valid …".
 */
const reading = (label: string, min: number, max: number, places: 0 | 1, optional = false) =>
  z.string().trim().superRefine((v, ctx) => {
    const fail = (message: string) => ctx.addIssue({ code: 'custom', message });
    if (v === '') return optional ? undefined : fail(msg.required(label));
    if (!(places ? /^\d+(\.\d)?$/ : /^\d+$/).test(v)) return fail(msg.invalid(label));
    if (Number(v) < min || Number(v) > max) fail(msg.between(label, min, max));
  });

/** Check Vitals: every reading but Temperature is required. BMI is worked out
 *  from Weight and Height, so it is not typed and not in here. */
export const vitalsSchema = z.object({
  bp: bloodPressureField.refine((v) => v !== '', msg.required('Blood Pressure')),
  heartRate: reading('Heart Rate', 20, 250, 0),
  temperature: reading('Temperature', 90, 110, 1, true),
  respRate: reading('Respiratory Rate', 4, 60, 0),
  weight: reading('Weight', WEIGHT_LB.min, WEIGHT_LB.max, 1),
  height: reading('Height', HEIGHT_IN.min, HEIGHT_IN.max, 1),
  pain: reading('Pain Score', 0, 10, 0, true),
});

export type VitalsFormValues = z.infer<typeof vitalsSchema>;
