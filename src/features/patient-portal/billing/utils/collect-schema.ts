import { z } from 'zod';
import { msg, requiredShape } from '../../../../lib/field-schemas';
import { formatMoney } from '../../../../lib/formatters';
import { isMoney } from '../../../billing';

/** Stripe's smallest charge in dollars. */
const STRIPE_MIN = 0.5;

/** Collect Payment: an amount up to the statement's balance (part of it is fine), and optionally a saved card — none goes to Stripe's page. */
export const collectSchema = (balance: number) => z.object({
  amount: requiredShape(isMoney, 'Payment Amount')
    .refine((value) => Number(value) >= STRIPE_MIN, msg.min('Payment Amount', formatMoney(STRIPE_MIN, { symbol: true })))
    .refine((value) => Number(value) <= balance, msg.max('Payment Amount', formatMoney(balance, { symbol: true }))),
  card: z.string(),
});

export type CollectValues = z.infer<ReturnType<typeof collectSchema>>;
