import { z } from 'zod';
import { msg } from '../../../../lib/field-schemas';
import {
  MAX_CANCELLATION_FEE_AMOUNT,
  MAX_CANCELLATION_WINDOW_HOURS,
} from '../../constants/appointment-constants/appointment-status-constants';

/**
 * Policy form values.
 *
 * The two numbers are strings because the fields are text inputs; the tab parses
 * them back on save. Keeping them as strings in the form means a half-typed "2"
 * is a valid intermediate state rather than a number the schema has to
 * special-case.
 */
export interface CancellationPolicyFormValues {
  window: string;
  windowUnit: string;
  fee: string;
  feeKind: string;
}

/** A whole number of at least 1, as typed. The API stores whole numbers, so a decimal is refused, not rounded (KAN-2453). */
const wholeNumber = (label: string) =>
  z
    .string()
    .trim()
    .min(1, msg.required(label))
    .refine((value) => !value.includes('.'), `${label} must be a whole number.`)
    .refine((value) => value.includes('.') || /^\d+$/.test(value), msg.invalid(label));

/**
 * Validation for the cancellation policy: the notice window's bound depends on its unit (hours or days), so
 * it needs a refine rather than a per-field `max`. The fee is whole dollars.
 */
export function buildCancellationPolicySchema() {
  return z
    .object({
      window: wholeNumber('Notice Period'),
      windowUnit: z.string().min(1, msg.select('Unit')),
      fee: wholeNumber('Fee'),
      feeKind: z.string().min(1, msg.select('Fee Type')),
    })
    .superRefine((values, ctx) => {
      const window = Number(values.window);
      const hours = values.windowUnit === 'day' ? window * 24 : window;

      if (window < 1) {
        ctx.addIssue({
          code: 'custom',
          path: ['window'],
          message: msg.min('Notice Period', 1),
        });
      } else if (hours > MAX_CANCELLATION_WINDOW_HOURS) {
        // A window longer than a fortnight is not a late-cancellation rule any
        // more — it is a deposit policy, and it would catch almost every booking.
        ctx.addIssue({
          code: 'custom',
          path: ['window'],
          message: msg.max('Notice Period', `${MAX_CANCELLATION_WINDOW_HOURS / 24} days`),
        });
      }

      const fee = Number(values.fee);

      if (fee > MAX_CANCELLATION_FEE_AMOUNT) {
        ctx.addIssue({
          code: 'custom',
          path: ['fee'],
          message: msg.max('Fee', `$${MAX_CANCELLATION_FEE_AMOUNT.toLocaleString()}`),
        });
      }
    });
}
