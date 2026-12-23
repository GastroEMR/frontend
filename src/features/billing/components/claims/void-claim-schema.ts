import { z } from 'zod';
import { msg, required, text } from '../../../../lib/field-schemas';

export const PAYER_CLAIM_NUMBER = 'Payer Claim Number';
export const PAYER_CLAIM_NUMBER_MAX = 32;

/**
 * Void Claim's one field. The payer needs its claim number (ICN) to void: a claim with one on file sends that
 * (the box stays optional and is ignored by the API); one without must have it typed from the EOB or payer portal.
 */
export const buildVoidClaimSchema = (icnOnFile: boolean) => z.object({
  payerClaimNumber: icnOnFile
    ? text(PAYER_CLAIM_NUMBER, PAYER_CLAIM_NUMBER_MAX)
    : required(PAYER_CLAIM_NUMBER).max(PAYER_CLAIM_NUMBER_MAX, msg.maxLength(PAYER_CLAIM_NUMBER, PAYER_CLAIM_NUMBER_MAX)),
});

export type VoidClaimValues = z.infer<ReturnType<typeof buildVoidClaimSchema>>;
