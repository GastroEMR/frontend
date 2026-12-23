/**
 * The zod rules for fields that have a shape: a phone number, a ZIP, an email,
 * an SSN, a date, a time.
 *
 * One home, because the same rule used to be copy-pasted into each schema file
 * and each copy drifted — one phone rule took a `.`, the next did not. The
 * inputs already mask these as they are typed (`CustomInput`'s `phone`, `ssn`
 * and `zipCode` props); these are the check at submit that the masked value
 * is *complete*, which a mask alone cannot say.
 *
 * Messages come from `msg` below, so a rule that fires here reads the same as
 * the 400 the API returns for it.
 */
import dayjs from './dayjs';
import customParseFormat from 'dayjs/plugin/customParseFormat';
import { z } from 'zod';
import { digitsOnly } from './formatters';

dayjs.extend(customParseFormat);

export const PHONE_DIGITS = 10;
export const SSN_DIGITS = 9;
export const ZIP_PATTERN = /^\d{5}(-\d{4})?$/;
export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;
/** What `RHFDatePicker` stores and the API's DateFields accept. */
const ISO_DATE = 'YYYY-MM-DD';

export const isPhone = (value: string) => digitsOnly(value).length === PHONE_DIGITS;
export const isZip = (value: string) => ZIP_PATTERN.test(value);
export const isEmail = (value: string) => EMAIL_PATTERN.test(value);
export const isSsn = (value: string) => digitsOnly(value).length === SSN_DIGITS;
export const isIsoDate = (value: string) => dayjs(value, ISO_DATE, true).isValid();
export const isTime = (value: string) => TIME_PATTERN.test(value);
export const isNotFuture = (value: string) => !dayjs(value).isAfter(dayjs(), 'day');
/** A full `https://` address with a host — what the API's meeting-link field accepts. */
export const isHttpsUrl = (value: string) => {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && url.hostname.includes('.');
  } catch {
    return false;
  }
};

/**
 * Every validation message in the app is built here (see
 * `.claude/skills/forms/SKILL.md` → Messages). `f` is the input's visible
 * label in Title Case, exactly as rendered (`Mobile Phone`, `ZIP Code`).
 */
/** By sound, not letter: "a Unit", "a User", "a One-time code" — vowels that read as a consonant. */
const article = (label: string) => (/^(uni|use|usu|ure|eu|one)/i.test(label) ? 'a' : /^[aeiou]/i.test(label) ? 'an' : 'a');
export const msg = {
  required: (f: string) => `${f} is required.`,
  invalid: (f: string) => `Enter a valid ${f}.`,
  select: (f: string) => `Select ${article(f)} ${f}.`,
  selectOne: 'Select at least one option.',
  yesNo: 'Select Yes or No.',
  timeFormat: 'Enter the time in hh:mm AM/PM format.',
  after: (end: string, start: string) => `${end} must be later than ${start}.`,
  notFuture: (f: string) => `${f} cannot be in the future.`,
  notPast: (f: string) => `${f} cannot be in the past.`,
  notBeforeBirth: (f: string) => `${f} cannot be before the patient's date of birth.`,
  /** A date that may equal `other` but not pass it (`after` is strictly later). */
  notAfter: (f: string, other: string) => `${f} cannot be after the ${other}.`,
  minAge: (who: string, years: number) => `${who} must be at least ${years} years old.`,
  maxLength: (f: string, n: number) => `${f} must be at most ${n} characters.`,
  /** `types` reads like "PDF, JPEG, PNG, GIF or SVG". */
  fileType: (types: string) => `Upload a ${types} file.`,
  min: (f: string, n: number | string) => `${f} must be at least ${n}.`,
  max: (f: string, n: number | string) => `${f} must be at most ${n}.`,
  greaterThan: (f: string, n: number | string) => `${f} must be greater than ${n}.`,
  between: (f: string, a: number | string, b: number | string) =>
    `${f} must be between ${a} and ${b}.`,
  exists: (f: string) => `${f} already exists.`,
  slotUnavailable: 'The selected time is unavailable. Select another time.',
  passwordsMismatch: 'Passwords do not match.',
};

/** Required free text. */
export const required = (label: string) => z.string().trim().min(1, msg.required(label));
/** Required select / autocomplete / radio value. */
export const requiredSelect = (label: string) => z.string().trim().min(1, msg.select(label));
/** Optional free text with a length cap. */
export const text = (label: string, max: number) =>
  z.string().trim().max(max, msg.maxLength(label, max));

/** Blank passes; anything typed must satisfy `test`. */
export const optionalShape = (test: (value: string) => boolean, label: string) =>
  z.string().trim().refine((value) => value === '' || test(value), msg.invalid(label));

/** Blank is its own error, shown alone — the shape rule does not pile on top. */
export const requiredShape = (test: (value: string) => boolean, label: string) =>
  z
    .string()
    .trim()
    .min(1, { message: msg.required(label), abort: true })
    .refine(test, msg.invalid(label));

/** Optional field that, when present, must match `pattern`. */
export const optionalMatching = (pattern: RegExp, message: string) =>
  z.string().trim().refine((value) => value === '' || pattern.test(value), message);

/** A person's (or place's) name: a letter (any script) first, then letters, spaces and . ' - (Dr. O'Brien-Smith). */
export const isName = (value: string) => /^\p{L}[\p{L}\s.'-]*$/u.test(value);
/** Free text that needs a word in it somewhere — '@@@' or '12345' is not a street. */
export const hasLetter = (value: string) => /\p{L}/u.test(value);

/** Optional person's name with a length cap. */
export const optionalName = (label: string, max: number) =>
  text(label, max).refine((value) => value === '' || isName(value), msg.invalid(label));

export const optionalPhone = (label = 'Phone Number') => optionalShape(isPhone, label);
export const requiredPhone = (label = 'Phone Number') => requiredShape(isPhone, label);

export const optionalZip = (label = 'ZIP Code') => optionalShape(isZip, label);
export const requiredZip = (label = 'ZIP Code') => requiredShape(isZip, label);

export const optionalEmail = (label = 'Email') => optionalShape(isEmail, label);
export const requiredEmail = (label = 'Email') => requiredShape(isEmail, label);

export const optionalSsn = (label = 'SSN') => optionalShape(isSsn, label);

export const optionalDate = (label = 'Date') => optionalShape(isIsoDate, label);
export const requiredDate = (label = 'Date') => requiredShape(isIsoDate, label);

export const optionalDob = (label = 'Date of Birth') =>
  optionalDate(label).refine((value) => value === '' || isNotFuture(value), msg.notFuture(label));
export const requiredDob = (label = 'Date of Birth') =>
  requiredDate(label).refine(isNotFuture, msg.notFuture(label));

export const optionalTime = (label = 'Time') => optionalShape(isTime, label);
export const requiredTime = (label = 'Time') => requiredShape(isTime, label);
