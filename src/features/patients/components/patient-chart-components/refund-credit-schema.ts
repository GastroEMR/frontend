import { z } from 'zod';
import { msg } from '../../../../lib/field-schemas';
import { isMoney } from '../../../billing';

const LABEL = 'Refund Amount';

/** The Credit Entries popup's Refund: an amount above 0 and no more than the credit on hand. */
export const buildRefundCreditSchema = (credit: number) =>
  z.object({ amount: z.string().trim() }).superRefine(({ amount }, ctx) => {
    const issue = (message: string) => ctx.addIssue({ code: 'custom', path: ['amount'], message });
    if (!amount) return issue(msg.required(LABEL));
    if (!isMoney(amount)) return issue(msg.invalid(LABEL));
    if (Number(amount) <= 0) return issue(msg.greaterThan(LABEL, 0));
    if (Number(amount) > credit) issue(msg.max(LABEL, credit.toFixed(2)));
  });

export type RefundCreditValues = z.infer<ReturnType<typeof buildRefundCreditSchema>>;
