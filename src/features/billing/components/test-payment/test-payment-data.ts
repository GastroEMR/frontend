import { z } from 'zod';
import { msg } from '../../../../lib/field-schemas';
import type { StripePaymentStatusEnum as PaymentStatusEnum, TestCheckoutConfig } from '../../../../sdk/schemas';
import type { ChipTone } from '../../../settings/components/settings-tone-chip';

/** How often the Billing page re-asks the API after Checkout, and for how long. */
export const POLL_MS = 3000;
export const POLL_LIMIT_MS = 2 * 60 * 1000;

/**
 * What each status reads as. Every one comes from the API, which moves a
 * payment only on a signed Stripe webhook — never from the `?checkout=` the
 * browser came back with.
 */
export const TEST_PAYMENT_STATUS: Record<PaymentStatusEnum, { label: string; tone: ChipTone }> = {
  pending: { label: 'Pending: waiting for Stripe to confirm', tone: 'caution' },
  paid: { label: 'Paid (test)', tone: 'success' },
  failed: { label: 'Failed', tone: 'critical' },
  cancelled: { label: 'Cancelled', tone: 'neutral' },
};

/** Keep asking while Stripe has not confirmed, up to `POLL_LIMIT_MS`. */
export const keepPolling = (status: PaymentStatusEnum | undefined, startedAt: number, now: number) =>
  status === 'pending' && now - startedAt < POLL_LIMIT_MS;

/** Integer minor units → "$10.00", using the currency's own number of decimals. */
export function formatMinorUnits(amount: number, currency: string) {
  const format = new Intl.NumberFormat('en-US', { style: 'currency', currency: currency.toUpperCase() });
  return format.format(amount / 10 ** (format.resolvedOptions().maximumFractionDigits ?? 2));
}

/** "Pay with" choice for a card typed on Stripe Checkout rather than one on file. */
export const NEW_CARD = 'new';

/** The API's own settings (`GET test-checkout/`); these stand in until they load. */
export const DEFAULT_CHECKOUT: TestCheckoutConfig = { currency: 'usd', min_amount: 50, max_amount: 1_000_000 };

/** Typed amount → integer minor units. Rounded, so 19.99 is 1999, not 1998.9999. */
export const toMinorUnits = (typed: string) => Math.round(Number(typed) * 100);

/** "$", "₹"… for the field's prefix. */
export const currencySymbol = (currency: string) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: currency.toUpperCase() })
    .formatToParts(0).find((part) => part.type === 'currency')?.value ?? currency.toUpperCase();

/** The amount the server will accept, worded in its currency. */
export const buildTestPaymentSchema = ({ currency, min_amount, max_amount }: TestCheckoutConfig) =>
  z.object({
    /** Optional patient uuid: Checkout then offers their saved cards. */
    patient: z.string(),
    /** A saved card's uuid (charged directly), or `NEW_CARD` for Stripe Checkout. */
    card: z.string(),
    amount: z
      .string()
      .trim()
      .min(1, msg.required('Amount'))
      .refine((value) => /^\d+(\.\d{1,2})?$/.test(value), msg.invalid('Amount'))
      .refine(
        (value) => toMinorUnits(value) >= min_amount && toMinorUnits(value) <= max_amount,
        msg.between('Amount', formatMinorUnits(min_amount, currency), formatMinorUnits(max_amount, currency)),
      ),
  });

export type TestPaymentFormValues = z.infer<ReturnType<typeof buildTestPaymentSchema>>;
