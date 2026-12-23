import { z } from 'zod';
import { requiredSelect } from '../../../lib/field-schemas';

/** Rejecting needs a reason the sender will read; the note is optional. */
export const rejectSchema = z.object({
  reason: requiredSelect('Reason'),
  note: z.string(),
  notifySender: z.boolean(),
});

export type RejectFormValues = z.infer<typeof rejectSchema>;
