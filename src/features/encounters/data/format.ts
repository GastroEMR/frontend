import dayjs from '../../../lib/dayjs';
import { DATETIME_FORMAT } from '../../../lib/formatters';

/** "09-24-2026 09:14 AM" — a signature's time in the app's one date-time format, the same on screen, print and PDF (KAN-1922). */
export const formatSignedAt = (at?: string | null) => (at ? dayjs(at).format(DATETIME_FORMAT) : '');

/** "Adam Smith, MD" — the signer's typed name with their credential, unless they typed one themselves ("Adam Smith, MD" stays as typed) (KAN-1924, KAN-1986). */
export const signerLabel = (name: string, role?: string | null) => (role && !name.includes(',') ? `${name}, ${role}` : name);

/** The note's heading: a template already called "… Note" is not called "… Note Note" (KAN-1923). */
export const noteTitle = (templateTitle: string) => (/\bnote\b/i.test(templateTitle) ? templateTitle : `${templateTitle} Note`);

/** The longest run a printed table cell keeps unbroken: a real word fits, a pasted code or key-mash does not. */
export const PRINT_CHUNK = 20;
/** Tighter runs a table falls back to, in turn, while it is still wider than the page (many long values at once). */
export const PRINT_CHUNK_FALLBACKS = [12, 6] as const;

/**
 * Lets a printed cell wrap a run longer than `size` every `size` characters (a zero-width break opportunity),
 * leaving ordinary words whole. Cells wrap at word boundaries so "Adam Smith" never splits (KAN-1975), which
 * also made one long unbroken string widen its column past the page and cut the table off; this caps that.
 */
export const breakLongWords = (text: string, size = PRINT_CHUNK) =>
  text.replace(new RegExp(`\\S{${size + 1},}`, 'g'), (word) => word.match(new RegExp(`.{1,${size}}`, 'gu'))!.join('​'));
