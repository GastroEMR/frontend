/**
 * What a field will accept as it is typed.
 *
 * These run on every keystroke and on paste, so a rejected character never
 * appears rather than appearing and being complained about later. That is the
 * difference between a mask and validation: validation tells you afterwards,
 * a mask means the wrong thing was never in the box.
 *
 * `CustomInput` already masks the shapes with a *format* — phone, SSN, ZIP —
 * by rewriting the value as it goes. These are the ones with no format, only a
 * vocabulary: which characters belong, and how many.
 */

/** Longest a person's name part can be; matches the accounts table. */
const NAME_MAX = 150;

/** Longest identifier any payer issues, with room to spare. */
const CODE_MAX = 32;

export const INPUT_MASKS = {
  /**
   * A name part. Letters in any script, plus the punctuation names actually
   * use — O'Brien, Sainte-Marie, Van der Berg.
   *
   * `\p{L}` rather than `A-Za-z`: this practice has patients and clinicians
   * whose names carry accents, and a mask that eats the é in Renée is worse
   * than no mask at all. Runs of spaces collapse, and a leading one is
   * dropped, so a name cannot be typed with a gap in front of it.
   */
  name: (value: string) =>
    value
      .replace(/[^\p{L}\s'-]/gu, '')
      .replace(/\s{2,}/g, ' ')
      .replace(/^\s/, '')
      .slice(0, NAME_MAX),

  /**
   * An identifier somebody else issued: an NPI, a DEA number, a licence, a
   * taxonomy code. Letters and digits only, upper-cased.
   *
   * Upper-cased because that is how every one of them is printed, and because
   * two records holding `1a2b` and `1A2B` are the same number stored twice.
   * A hyphen is kept — state licence numbers use them.
   */
  code: (value: string) => value.replace(/[^A-Za-z0-9-]/g, '').toUpperCase().slice(0, CODE_MAX),

  /**
   * An email address: anything except whitespace.
   *
   * Not lower-cased. The local part is case-sensitive by the spec, and the
   * server matches addresses case-insensitively anyway — so folding it here
   * would only change what the person sees themselves having typed. Stripping
   * spaces is the useful half: they arrive from copy-paste, and are invisible.
   */
  email: (value: string) => value.replace(/\s/g, ''),

  /**
   * A payment card number: up to nineteen digits (the ISO/IEC 7812 maximum —
   * Amex is 15, Visa can be 19), grouped in fours as it is printed on most
   * cards. The grouping is what makes a mistyped digit findable by eye, which
   * matters because the number is read off a card at the desk.
   */
  cardNumber: (value: string) =>
    value.replace(/\D/g, '').slice(0, 19).replace(/(.{4})/g, '$1 ').trim(),

  /**
   * A National Drug Code: digits and hyphens only, kept exactly as typed.
   *
   * No hyphens are inserted and nothing is trimmed to fit: a 10-digit NDC is
   * 4-4-2, 5-3-2 or 5-4-1 and the digits alone cannot say which, so re-shaping
   * or cutting would turn a wrong NDC into a different "valid" one (KAN-1734).
   * The schema rejects bad shapes; the generous cap only stops runaway pastes.
   */
  ndc: (value: string) => value.replace(/[^\d-]/g, '').replace(/-{2,}/g, '-').replace(/^-/, '').slice(0, 20),

  /** A card's expiry, `MM/YY`, as it is printed. */
  expiry: (value: string) => {
    const digits = value.replace(/\D/g, '').slice(0, 4);
    return digits.length <= 2 ? digits : `${digits.slice(0, 2)}/${digits.slice(2)}`;
  },
} as const;

export type InputMask = keyof typeof INPUT_MASKS;
