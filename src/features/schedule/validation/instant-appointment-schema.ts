import { z } from 'zod';
import { msg, requiredSelect } from '../../../lib/field-schemas';

export const instantAppointmentSchema = z
  .object({
    careType: z.enum(['clinical', 'procedure', 'infusion']),
    appointmentType: z.string(),
    /** A Procedure's picks, as the booking form's Procedure Type (KAN-2072); appointmentType is the first. */
    procedureTypes: z.array(z.string()),
    patient: requiredSelect('Patient'),
    provider: requiredSelect('Provider'),
    // Optional: a walk-in may have none; billing adds the service location on the claim if it needs one.
    location: z.string(),
  })
  .superRefine((values, ctx) => {
    if (values.careType === 'procedure') {
      if (values.procedureTypes.length === 0) {
        ctx.addIssue({ code: 'custom', path: ['procedureTypes'], message: msg.selectOne });
      }
    } else if (!values.appointmentType) {
      ctx.addIssue({ code: 'custom', path: ['appointmentType'], message: msg.select('Activity') });
    }
  });

export type InstantAppointmentFormValues = z.infer<typeof instantAppointmentSchema>;
