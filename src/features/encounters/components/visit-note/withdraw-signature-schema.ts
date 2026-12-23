import { z } from 'zod';
import { msg, required } from '../../../../lib/field-schemas';

/** The API's limit on the reason. */
export const UNLOCK_REASON_MAX = 500;

/** KAN-817 AC4: a signed note is unlocked only with a reason, kept in the audit log. */
export const withdrawSignatureSchema = z.object({
  reason: required('Reason for Unlocking').max(UNLOCK_REASON_MAX, msg.maxLength('Reason for Unlocking', UNLOCK_REASON_MAX)),
});
export type WithdrawSignatureValues = z.infer<typeof withdrawSignatureSchema>;
