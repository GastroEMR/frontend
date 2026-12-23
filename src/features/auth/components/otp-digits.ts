import { OTP_LENGTH } from '../constants/auth-constants';

/**
 * The digit-string arithmetic behind `otp-form`, kept out of the component so
 * it can be tested — this repo's Vitest setup runs `.test.ts` only, and has no
 * harness for rendering a component.
 */

/** Everything in `text` that is a digit, capped at the code's length. */
export const digitsFrom = (text: string): string =>
  text.replace(/\D/g, '').slice(0, OTP_LENGTH);

/**
 * `value` with box `index` set to `digit` (`''` clears it).
 *
 * The result closes up rather than keeping holes: clearing box 2 of "123456"
 * gives "13456", and typing into box 4 of an empty code puts the digit in box
 * 0. Deliberate — the value stays a contiguous run of digits, so its length is
 * the count entered, which is what the submit guard and the paste cap both
 * read. Focus starts at box 0 and advances, so a hole is only reachable by
 * clicking ahead into an empty form.
 */
export function withDigit(value: string, index: number, digit: string): string {
  const boxes = Array.from({ length: OTP_LENGTH }, (_, i) => value[i] ?? '');
  boxes[index] = digit;
  return boxes.join('').slice(0, OTP_LENGTH);
}

/**
 * The digit a keystroke leaves in a box: the last one typed, so overwriting a
 * filled box does what it looks like. `''` when nothing typed was a digit.
 */
export const typedDigit = (raw: string): string => raw.replace(/\D/g, '').slice(-1);
