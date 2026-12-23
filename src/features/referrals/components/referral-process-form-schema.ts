import { z } from 'zod';
import { OTHER_PAYER } from '../../../lib/payer-options';
import dayjs from '../../../lib/dayjs';
import { isPhone, isZip, msg, optionalDate, optionalDob, optionalEmail, optionalPhone, optionalZip, required, requiredDob, requiredSelect, requiredZip, text } from '../../../lib/field-schemas';
import { NOTE_MAX } from '../../../components/common/skippable-field/skip-note';
import type { Payer } from '../../../sdk/schemas';
import { stateName } from '../../../lib/us-states';
import type { OcrExtract } from '../types';

/** Under 18 on the day of review — the same test the Add Patient form makes. */
export const isMinorDob = (dob: string) => Boolean(dob) && dayjs().diff(dayjs(dob), 'year') < 18;

/**
 * The extraction-review form. Required is what a patient chart needs, so a
 * reviewed referral can become a chart (new, or merged into one): name, DOB,
 * sex, mobile number, address. An adult needs their own email; a minor needs a
 * guarantor instead — name, relationship, cell phone and an email (the chart's
 * contact of record), and an address unless it is the patient's. The rest the
 * desk corrects if the fax had it.
 */
/**
 * Mobile Phone, or a "Skip & add note" note saying why there is none. Intersected rather than
 * refined on the form: zod skips an object's refinements while any field aborts (DOB does), and
 * this must be flagged with the rest of the blanks, as the field-level rule it replaces was.
 */
const mobileOrNote = z
  .object({ phone: z.string(), mobileNote: z.string() })
  .refine((v) => Boolean(v.phone.trim() || v.mobileNote.trim()), { path: ['phone'], message: msg.required('Mobile Phone') });

export const processFormSchema = z
  .intersection(z.object({
  prefix: z.string(),
  firstName: required('First Name'),
  lastName: required('Last Name'),
  middleName: z.string(),
  preferredName: z.string(),
  dob: requiredDob('Date of Birth'),
  gender: requiredSelect('Sex at Birth'),
  // Required unless "Skip & add note" says why it is missing (`mobileNote` / `emailNote`) — see superRefine.
  phone: optionalPhone('Mobile Phone'),
  mobileNote: text('Note', NOTE_MAX),
  email: optionalEmail('Email'),
  emailNote: text('Note', NOTE_MAX),
  address1: required('Address Line 1'),
  address2: z.string(),
  country: z.string(),
  state: requiredSelect('State'),
  city: required('City'),
  zip: requiredZip('ZIP Code'),
  reason: z.string(),
  diagnosis: z.string(),
  coverageOrder: z.string(),
  /** Narrows the carrier search; saved as an "Other" payer's type (a master payer brings its own). */
  payerType: z.string(),
  /** A payer-master uuid, `OTHER_PAYER` (typed below), or blank (self-pay). */
  insurer: z.string(),
  /** The picked payer's name and Payer ID — display only, so a pick reads before any search finds it. */
  insurerName: z.string(),
  insurerPayerId: z.string(),
  otherPayerId: z.string(),
  otherPayerName: z.string(),
  memberId: z.string(),
  groupNumber: z.string(),
  effectiveStart: optionalDate('Effective Start Date'),
  effectiveEnd: optionalDate('Effective End Date'),
  relationshipToInsured: z.string(),
  relationshipOther: z.string(),
  subscriberFirst: z.string(),
  subscriberLast: z.string(),
  subscriberDob: optionalDob('Subscriber Date of Birth'),
  subscriberSex: z.string(),
  subscriberSameAddress: z.boolean(),
  subscriberAddress1: z.string(),
  subscriberAddress2: z.string(),
  subscriberCity: z.string(),
  subscriberState: z.string(),
  subscriberZip: optionalZip('ZIP Code'),
  // Guarantor — asked, and checked, only for a minor.
  guarantorRelationship: z.string(),
  guarantorFirst: z.string(),
  guarantorLast: z.string(),
  guarantorPhone: z.string(),
  guarantorEmail: optionalEmail('Email'),
  guarantorSameAddress: z.boolean(),
  guarantorAddress1: z.string(),
  guarantorCity: z.string(),
  guarantorState: z.string(),
  guarantorZip: z.string(),
  }), mobileOrNote)
  .superRefine((values, ctx) => {
    const missing = (path: keyof typeof values, message: string) => ctx.addIssue({ code: 'custom', path: [path], message });
    refineCoverage(values, missing);
    if (!values.dob) return;
    if (!isMinorDob(values.dob)) {
      if (!values.email.trim() && !values.emailNote.trim()) missing('email', msg.required('Email'));
      return;
    }
    if (!values.guarantorRelationship) missing('guarantorRelationship', msg.select('Patient Relationship'));
    if (!values.guarantorFirst.trim()) missing('guarantorFirst', msg.required('First Name'));
    if (!values.guarantorLast.trim()) missing('guarantorLast', msg.required('Last Name'));
    if (!values.guarantorEmail.trim()) missing('guarantorEmail', msg.required('Email'));
    if (!values.guarantorPhone.trim()) missing('guarantorPhone', msg.required('Cell Phone'));
    else if (!isPhone(values.guarantorPhone)) missing('guarantorPhone', msg.invalid('Cell Phone'));
    if (values.guarantorSameAddress) return;
    if (!values.guarantorAddress1.trim()) missing('guarantorAddress1', msg.required('Address Line 1'));
    if (!values.guarantorCity.trim()) missing('guarantorCity', msg.required('City'));
    if (!values.guarantorState) missing('guarantorState', msg.select('State'));
    if (!values.guarantorZip.trim()) missing('guarantorZip', msg.required('ZIP Code'));
    else if (!isZip(values.guarantorZip)) missing('guarantorZip', msg.invalid('ZIP Code'));
  });

export type ProcessFormValues = z.infer<typeof processFormSchema>;

/**
 * The coverage, as the chart's Add Insurance requires it — once there is any: a carrier (or "Other"
 * with its Payer ID and Name), a Member ID, and the subscriber when it is not the patient.
 * Nothing at all is self-pay.
 */
function refineCoverage(values: ProcessFormValues, missing: (path: keyof ProcessFormValues, message: string) => void) {
  const started = [values.insurer, values.memberId, values.groupNumber].some((v) => v.trim());
  if (!started) return;
  if (!values.insurer) missing('insurer', msg.select('Insurance Name'));
  if (values.insurer === OTHER_PAYER) {
    if (!values.otherPayerId.trim()) missing('otherPayerId', msg.required('Payer ID'));
    if (!values.otherPayerName.trim()) missing('otherPayerName', msg.required('Other Insurance Name'));
  }
  if (!values.memberId.trim()) missing('memberId', msg.required('Member ID'));
  if (!values.relationshipToInsured) missing('relationshipToInsured', msg.select('Patient Relationship To Insured'));
  if (values.relationshipToInsured === 'Other' && !values.relationshipOther.trim()) missing('relationshipOther', msg.required('Relationship'));
  if (values.relationshipToInsured && values.relationshipToInsured !== 'Self') {
    if (!values.subscriberFirst.trim()) missing('subscriberFirst', msg.required('Subscriber First Name'));
    if (!values.subscriberLast.trim()) missing('subscriberLast', msg.required('Subscriber Last Name'));
    // Unticking "same address" is a promise to give one — half an address is no better than none.
    if (!values.subscriberSameAddress) {
      if (!values.subscriberAddress1.trim()) missing('subscriberAddress1', msg.required('Address Line 1'));
      if (!values.subscriberCity.trim()) missing('subscriberCity', msg.required('City'));
      if (!values.subscriberState) missing('subscriberState', msg.select('State'));
      if (!values.subscriberZip.trim()) missing('subscriberZip', msg.required('ZIP Code'));
    }
  }
  // Mirrors the API: a policy that ends before it starts covers nothing.
  if (values.effectiveStart && values.effectiveEnd && values.effectiveEnd < values.effectiveStart) {
    missing('effectiveEnd', msg.after('Effective End Date', 'Effective Start Date'));
  }
}

/** How the fax wrote it → the dropdown's option: `F` → Female, `ND` → North Dakota. */
const birthSex = (read: string) => ({ f: 'Female', female: 'Female', m: 'Male', male: 'Male' })[read.toLowerCase()] ?? read;

/** Letters and digits only, one space between words: "Humana  Medicare-Advantage" → "humana medicare advantage". */
const plain = (text: string) => text.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

/** Edits to turn `a` into `b` (Levenshtein). */
function editDistance(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i += 1) {
    const next = [i];
    for (let j = 1; j <= b.length; j += 1) {
      next.push(Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)));
    }
    row = next;
  }
  return row[b.length];
}

/** One misread letter in ten still names the payer ("Mecicare" for "Medicare"); more is a guess. */
const MAX_MISREAD = 0.1;

/**
 * The payer-master name the fax's insurer is, or '' when none is close enough — then the desk picks
 * from the dropdown. Same name, then one containing the other ("Blue Shield" → "Blue Shield of
 * California"), then the nearest within OCR's misreads.
 */
export function matchPayer(read: string, names: readonly string[]): string {
  const wanted = plain(read);
  if (!wanted) return '';
  const exact = names.find((name) => plain(name) === wanted);
  if (exact) return exact;
  const contains = names.find((name) => plain(name).includes(wanted) || wanted.includes(plain(name)));
  if (contains) return contains;
  let best = { name: '', share: MAX_MISREAD };
  for (const name of names) {
    const target = plain(name);
    const share = editDistance(wanted, target) / Math.max(wanted.length, target.length);
    if (share <= best.share) best = { name, share };
  }
  return best.name;
}

export type PayerRow = Pick<Payer, 'uuid' | 'name' | 'payer_id' | 'payer_type'>;

/** How the fax's insurer was found in the payer master: by its Payer ID, by its name, or not at all ("Other"). */
export type PayerMatch = 'payerId' | 'name' | 'none';

/**
 * The fax's insurer as the form's carrier. Its Payer ID decides when the master has it — an ID is
 * exact where a name is OCR's reading; else the name (`matchPayer`); else "Other", with the
 * fax's Payer ID and name typed in for the desk to check.
 */
export function resolvePayer(name: string, payerId: string, payers: readonly PayerRow[]) {
  const byId = payerId ? payers.find((p) => p.payer_id.toLowerCase() === payerId.toLowerCase()) : undefined;
  const named = byId ? undefined : matchPayer(name, payers.map((p) => p.name));
  const payer = byId ?? (named ? payers.find((p) => p.name === named) : undefined);
  const match: PayerMatch = byId ? 'payerId' : payer ? 'name' : 'none';
  const carrier = payer
    ? { insurer: payer.uuid, insurerName: payer.name, insurerPayerId: payer.payer_id, payerType: payer.payer_type, otherPayerId: '', otherPayerName: '' }
    : { insurer: name || payerId ? OTHER_PAYER : '', insurerName: '', insurerPayerId: '', payerType: '', otherPayerId: payerId, otherPayerName: name };
  return { carrier, match };
}

/**
 * Prefill from the OCR pass; preferred name is the fax's, else mirrors the first name (reference). The carrier is
 * `resolvePayer`'s; the subscriber is the patient unless the fax says otherwise.
 */
export function buildProcessDefaults(extract: OcrExtract | undefined, payers: readonly PayerRow[] = []): ProcessFormValues {
  const value = (key: string) => extract?.fields[key]?.value ?? '';
  const { carrier } = resolvePayer(value('insurer'), value('payerId'), payers);
  return {
    prefix: value('prefix'),
    firstName: value('firstName'),
    lastName: value('lastName'),
    middleName: value('middleName'),
    preferredName: value('preferredName') || value('firstName'),
    dob: value('dob'),
    gender: birthSex(value('gender')),
    phone: value('phone'),
    mobileNote: '',
    email: value('email'),
    emailNote: '',
    address1: value('address1'),
    address2: value('address2'),
    country: value('country') || (value('state') ? 'United States' : ''),
    state: stateName(value('state')),
    city: value('city'),
    zip: value('zip'),
    reason: value('reason'),
    diagnosis: value('diagnosis'),
    coverageOrder: 'Primary',
    ...carrier,
    memberId: value('memberId'),
    groupNumber: value('groupNumber'),
    effectiveStart: value('effectiveStart'),
    effectiveEnd: value('effectiveEnd'),
    relationshipToInsured: value('relationshipToInsured') || 'Self',
    relationshipOther: '',
    subscriberFirst: value('subscriberFirst'),
    subscriberLast: value('subscriberLast'),
    subscriberDob: value('subscriberDob'),
    subscriberSex: birthSex(value('subscriberSex')),
    subscriberSameAddress: true,
    subscriberAddress1: '',
    subscriberAddress2: '',
    subscriberCity: '',
    subscriberState: '',
    subscriberZip: '',
    guarantorRelationship: value('guarantorRelationship'),
    guarantorFirst: value('guarantorFirst'),
    guarantorLast: value('guarantorLast'),
    guarantorPhone: value('guarantorPhone'),
    guarantorEmail: value('guarantorEmail'),
    guarantorSameAddress: true,
    guarantorAddress1: '',
    guarantorCity: '',
    guarantorState: '',
    guarantorZip: '',
  };
}
