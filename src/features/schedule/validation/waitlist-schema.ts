import { z } from 'zod';
import { msg, optionalTime, requiredDate, requiredSelect, text } from '../../../lib/field-schemas';

/** Editing a standing request — the patient is fixed, everything else can change. */
export const waitlistSchema = z
  .object({
    appointmentType: requiredSelect('Activity'),
    provider: requiredSelect('Provider'),
    location: requiredSelect('Location'),
    priority: z.enum(['urgent', 'soon', 'routine']),
    availableFrom: requiredDate('Available From'),
    availableTo: requiredDate('Available Until'),
    preferredStart: optionalTime('Earliest Time'),
    preferredEnd: optionalTime('Latest Time'),
    note: text('Note', 2000),
  })
  .superRefine((values, ctx) => {
    if (values.availableFrom && values.availableTo && values.availableTo < values.availableFrom) {
      ctx.addIssue({ code: 'custom', path: ['availableTo'], message: msg.after('Available Until', 'Available From') });
    }
    if (values.preferredStart && values.preferredEnd && values.preferredEnd <= values.preferredStart) {
      ctx.addIssue({ code: 'custom', path: ['preferredEnd'], message: msg.after('Latest Time', 'Earliest Time') });
    }
  });

export type WaitlistFormValues = z.infer<typeof waitlistSchema>;
