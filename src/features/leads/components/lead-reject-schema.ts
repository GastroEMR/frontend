import { z } from 'zod';
import { msg, requiredSelect } from '../../../lib/field-schemas';

/**
 * Rejecting always records a reportable reason — chosen, never free text.
 * "Other" is the one exception, and it must say why in a note.
 */
export const rejectLeadSchema = z
  .object({
    reason: requiredSelect('Reason'),
    note: z.string(),
  })
  .superRefine((values, ctx) => {
    if (values.reason === 'Other' && !values.note.trim()) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['note'], message: msg.required('Reason Details') });
    }
  });

export type RejectLeadValues = z.infer<typeof rejectLeadSchema>;
