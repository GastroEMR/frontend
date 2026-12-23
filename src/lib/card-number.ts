import dayjs from './dayjs';
import { z } from 'zod';
import { msg } from './field-schemas';

/**
 * What a card number says about the card, without keeping the number.
 *
 * IN `lib/` BECAUSE BOTH PRODUCTS ASK FOR ONE. The desk records a card on the
 * patient chart and the patient records their own in the portal; the portal is
 * a separate product that may not import from `features/patients/`, and a
 * second copy of a Luhn check or an IIN table is a second thing to be wrong.
 *
 * Nothing here stores or transmits a number. These turn what somebody typed
 * into the two facts that are kept — the network and the last four — and then
 * the number is dropped on the floor.
 */

/**
 * How long a card number can be (ISO/IEC 7812-1): Diners is 14, Amex 15,
 * most of the rest 16, and Visa / Discover / UnionPay go to 19. Anything in
 * the range that passes Luhn is a number somebody could be holding.
 */
export const CARD_NUMBER_MIN_DIGITS = 13;
export const CARD_NUMBER_MAX_DIGITS = 19;

/** Digits only, however the field was grouped as it was typed. */
export const digitsOf = (value: string) => value.replace(/\D/g, '');

/**
 * The check every card number satisfies, and a mistyped one usually does not.
 * Catches a transposed pair at the desk before the row is written.
 */
export function luhnValid(digits: string): boolean {
  if (!digits) return false;
  let sum = 0;
  let double = false;
  for (let index = digits.length - 1; index >= 0; index -= 1) {
    let digit = Number(digits[index]);
    if (double) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
    double = !double;
  }
  return sum % 10 === 0;
}

/**
 * The network, read off the leading digits (the IIN) — the same way a terminal
 * knows it. Derived rather than asked for: the person at the desk is holding
 * the card, and one fact typed twice is one fact that can disagree.
 */
export function brandFromNumber(digits: string): string {
  if (/^4/.test(digits)) return 'Visa';
  if (/^(5[1-5]|2(2[2-9]|[3-6]\d|7[01]|720))/.test(digits)) return 'Mastercard';
  if (/^3[47]/.test(digits)) return 'Amex';
  if (/^(6011|65|64[4-9])/.test(digits)) return 'Discover';
  return 'Other';
}

export const lastFourOf = (digits: string) => digits.slice(-4);

/** `MM/YY` -> the month and the four-digit year. */
export const expiryParts = (expiry: string) => ({
  month: Number(expiry.slice(0, 2)),
  year: 2000 + Number(expiry.slice(3, 5)),
});

export const EXPIRY_PATTERN = /^\d{2}\/\d{2}$/;

/** `MM/YY` -> the first of that month, for the picker. */
export function expiryToDate(expiry: string) {
  if (!EXPIRY_PATTERN.test(expiry)) return null;
  const { month, year } = expiryParts(expiry);
  // Built from the string rather than by setting month on today, which would
  // roll a 31st into the next month.
  return dayjs(`${year}-${String(month).padStart(2, '0')}-01`);
}

/**
 * The submit-time checks both card forms share, as a `superRefine` body. The
 * field names differ between the desk (`cardNumber`) and the portal
 * (`card_number`), so each form passes its own `path`s; `requireNumber` is
 * false when editing a stored card, whose number cannot be shown back.
 */
export function refineCard(
  ctx: z.RefinementCtx,
  cardNumber: { value: string; path: string },
  expiry: { value: string; path: string; label: string },
  requireNumber = true,
) {
  const digits = digitsOf(cardNumber.value);
  const wrongLength = digits.length < CARD_NUMBER_MIN_DIGITS || digits.length > CARD_NUMBER_MAX_DIGITS;
  if ((requireNumber || digits) && (wrongLength || !luhnValid(digits))) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: [cardNumber.path],
      message: msg.invalid('Card Number'),
    });
  }

  const { month, year } = expiryParts(expiry.value);
  if (!EXPIRY_PATTERN.test(expiry.value) || month < 1 || month > 12) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: [expiry.path], message: msg.select(expiry.label) });
    return;
  }
  const today = dayjs();
  // A card is good to the end of its expiry month.
  if (year < today.year() || (year === today.year() && month < today.month() + 1)) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: [expiry.path], message: msg.notPast(expiry.label) });
  }
}
