import { z } from 'zod';
import { requiredPhone, text } from '../../../lib/field-schemas';
import type { SentFax } from '../../../sdk/schemas';
import { localNumber } from '../hooks/use-sent-faxes';

/** Resend a failed fax: the number (as it was, or corrected), redials, and the comment kept with it. */
export const resendSchema = z.object({
  toFaxNumber: requiredPhone('Fax Number'),
  retries: z.string(),
  note: text('Comments', 1000),
});

export type ResendFormValues = z.infer<typeof resendSchema>;

/**
 * The failed fax's number and comment, and more redials than it had: a fax
 * that failed Busy already used up its own, so the same count likely fails
 * the same way. At least 3 (the send form's default), at most SRFax's 6.
 */
export const resendDefaults = (fax: Pick<SentFax, 'to_number' | 'retries' | 'note'>): ResendFormValues => ({
  toFaxNumber: localNumber(fax.to_number),
  retries: String(Math.min(6, Math.max(3, (fax.retries ?? 0) + 2))),
  note: fax.note,
});

/** Whether the typed number dials somewhere other than where the fax first went. */
export const numberChanged = (fax: Pick<SentFax, 'to_number'>, typed: string) =>
  localNumber(typed) !== localNumber(fax.to_number);
