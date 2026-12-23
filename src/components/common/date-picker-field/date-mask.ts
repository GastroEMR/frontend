import dayjs from '../../../lib/dayjs';
import customParseFormat from 'dayjs/plugin/customParseFormat';

dayjs.extend(customParseFormat);

/**
 * Free-typing support for the date fields.
 *
 * MUI's own field edits one section at a time and keeps that section
 * highlighted — every keystroke lands on a selected "MM" / "YYYY", and a
 * leading 0 shows nothing until the next digit. For all-numeric formats we
 * use a plain text box instead and put the separators in as the user types.
 */

/** Numeric formats only (`MM-DD-YYYY`, `MM/YYYY`); `MMM D, YYYY` keeps MUI's field. */
export const isMaskableFormat = (format: string) =>
  /^(MM|DD|YYYY)([^A-Za-z0-9](MM|DD|YYYY))*$/.test(format);

/** Lays the typed digits into `format`, adding separators: `0515` → `05-15-`. */
export function maskDate(input: string, format: string): string {
  const digits = input.replace(/\D/g, '');
  let out = '';
  let i = 0;
  for (const ch of format) {
    if (i >= digits.length) break;
    if (/[MDY]/.test(ch)) out += digits[i++];
    else out += ch;
  }
  // Show the separator once a section is full, so the caret sits after it.
  const next = format[out.length];
  if (out && next && !/[MDY]/.test(next) && i === digits.length) out += next;
  return out;
}

/** Shown for a typed date that is not real, or falls outside the field's min/max. */
export const INVALID_DATE = 'Invalid date.';

/** "Invalid date." while the typed text is not a complete, real date (13-, 11-31, 02-29-2023); else `null`. */
export const dateTextError = (text: string, format: string): string | null =>
  !text || dayjs(text, format, true).isValid() ? null : INVALID_DATE;
