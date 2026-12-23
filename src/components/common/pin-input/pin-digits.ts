/**
 * The digit-string arithmetic behind `PinInput`, kept out of the component so
 * it can be tested (Vitest here runs `.test.ts` only). Unlike the login code's
 * `otp-digits`, every digit keeps its box: a cleared box is a space, so the
 * value is positional ("1 34") and fails the 4-digit check until it is filled.
 */

/** What a value shows in box `index` — `''` for an empty one. */
export const pinBox = (value: string, index: number): string => (value[index] ?? '').trim();

/** Everything in `text` that is a digit, capped at `length`. */
export const pinDigitsFrom = (text: string, length: number): string =>
  text.replace(/\D/g, '').slice(0, length);

/** `value` with box `index` set to `digit` (`''` clears it, leaving the others where they are). */
export function withPinDigit(value: string, index: number, digit: string, length: number): string {
  const boxes = Array.from({ length }, (_, i) => pinBox(value, i) || ' ');
  boxes[index] = digit || ' ';
  // Trailing empties dropped, so an untouched or fully cleared PIN is ''.
  return boxes.join('').trimEnd();
}

/** The digit a keystroke leaves in a box: the last one typed, or `''`. */
export const typedPinDigit = (raw: string): string => raw.replace(/\D/g, '').slice(-1);
