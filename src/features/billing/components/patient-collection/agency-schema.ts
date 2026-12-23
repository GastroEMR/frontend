import { z } from 'zod';
import { msg, required, requiredEmail } from '../../../../lib/field-schemas';

/** Send to Agency: who the invoices go to and where their referral packet is mailed. */
export const agencySchema = z.object({
  agency: required('Agency Name').max(255, msg.maxLength('Agency Name', 255)),
  email: requiredEmail('Agency Email'),
});

export type AgencyFormValues = z.infer<typeof agencySchema>;
