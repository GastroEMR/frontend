/**
 * The shapes a claim field must have — the frontend twin of the backend's
 * `settings/billing_formats.py`, so a form refuses exactly what the API (and
 * Claim.MD after it) would. Same regexes, same NPI check digit; change both
 * files together.
 *
 * Checkers only, bar the NDC: the backend's normalisers (state, ZIP, POS…) feed
 * the claim payload, which the browser never builds.
 */

const ICD = /^[A-Z][0-9][0-9A-Z](\.?[0-9A-Z]{1,4})?$/;
const CPT = /^\d{4}[0-9FTU]$/;
const HCPCS = /^[A-V]\d{4}$/;
const MODIFIER = /^[A-Z0-9]{2}$/;
const TAXONOMY = /\b\d{3}[0-9A-Z]{6}X\b/;

const clean = (value: string) => value.trim().toUpperCase();

const luhnOk = (digits: string) => {
  let total = 0;
  [...digits].reverse().forEach((char, index) => {
    let n = Number(char);
    if (index % 2) n = n > 4 ? n * 2 - 9 : n * 2;
    total += n;
  });
  return total % 10 === 0;
};

/** Ten digits whose last is the Luhn check digit over `80840` + the first nine (CMS rule). */
export const npiOk = (value: string) => /^\d{10}$/.test(clean(value)) && luhnOk(`80840${clean(value)}`);

/** Holds a 10-character taxonomy code (`207RG0100X`, or `207RG0100X — Gastroenterology`). */
export const taxonomyValid = (value: string) => TAXONOMY.test(clean(value));

/** ICD-10-CM shape: letter, digit, alphanumeric, then up to four more after an optional dot. */
export const icdValid = (code: string) => ICD.test(clean(code));

/** CPT (`45378`, `0075T`, `3008F`, `0001U`) or HCPCS Level II (`G0121`). */
export const procedureValid = (code: string) => {
  const value = clean(code);
  return CPT.test(value) || HCPCS.test(value);
};

/** Two letters or digits (`26`, `LT`, `XS`). */
export const modifierValid = (code: string) => MODIFIER.test(clean(code));

/**
 * The NDC as 11-digit 5-4-2 with hyphens (`1234-5678-90` → `01234-5678-90`), or
 * `''` when invalid. Hyphenated 4-4-2 / 5-3-2 / 5-4-1 / 5-4-2, or 11 bare digits;
 * 10 bare digits is refused (which segment is short?), as is all zeros.
 */
export const ndcNormalized = (value: string) => {
  const raw = value.trim();
  const parts = raw.split('-');
  let digits = '';
  if (parts.length === 1) {
    digits = /^\d{11}$/.test(raw) ? raw : '';
  } else if (parts.length === 3 && parts.every((p) => /^\d+$/.test(p)) && [10, 11].includes(parts.join('').length)) {
    const padded = parts.map((p, i) => p.padStart([5, 4, 2][i], '0'));
    digits = padded.every((p, i) => p.length === [5, 4, 2][i]) ? padded.join('') : '';
  }
  return /[1-9]/.test(digits) ? `${digits.slice(0, 5)}-${digits.slice(5, 9)}-${digits.slice(9)}` : '';
};
