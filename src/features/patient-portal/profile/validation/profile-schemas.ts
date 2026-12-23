import { OTHER_PAYER } from '../../../../lib/payer-options';
import { z } from 'zod';
import { refineCard } from '../../../../lib/card-number';
import {
  msg, optionalDate, optionalDob, optionalEmail, optionalPhone, optionalZip, required,
  requiredPhone, requiredSelect, requiredZip,
} from '../../../../lib/field-schemas';

/**
 * Schemas for the portal's three write forms.
 *
 * Each mirrors what the backend actually accepts, and no more. Where the two
 * could drift the backend wins — it re-validates everything here — so these
 * exist to tell the patient what is wrong *before* a round trip, not to be the
 * only thing standing between a payload and the database.
 */

/** Edit Profile — the whitelist `PatientMeUpdateSerializer` will take. */
export const editProfileSchema = z.object({
  /*
   * A blob: preview, a stored bucket URL, or blank. Not validated beyond that:
   * the picker already refused the wrong type or an oversized file, and the
   * server checks the type, the leading bytes AND the size again — which is the
   * check that counts, because a browser is not a trust boundary.
   */
  avatar_url: z.string(),
  mobile_phone: requiredPhone('Contact Number'),
  home_phone: optionalPhone('Home Phone'),
  work_phone: optionalPhone('Work Phone'),
  preferred_language: z.string().trim(),
  pronouns: z.string().trim(),
  gender_identity: z.string().trim(),
  line1: required('Street Address'),
  line2: z.string().trim(),
  city: required('City'),
  state: requiredSelect('State'),
  zip: requiredZip('ZIP Code'),

  /*
   * The emergency contact, edited in the same drawer.
   *
   * All-or-nothing, matching the API: leave it entirely blank and nothing is
   * sent, but fill in any part and the four that matter are required. A
   * contact with a name and no phone number is the one thing an emergency
   * contact must not be.
   */
  ec_first_name: z.string().trim(),
  ec_last_name: z.string().trim(),
  ec_relationship: z.string().trim(),
  ec_phone: optionalPhone('Emergency Contact Contact Number'),
  ec_email: optionalEmail('Emergency Contact Email ID'),
}).superRefine((values, ctx) => {
  const parts = [
    values.ec_first_name, values.ec_last_name, values.ec_relationship,
    values.ec_phone, values.ec_email,
  ];
  if (!parts.some(Boolean)) return;

  const needed = [
    ['ec_first_name', values.ec_first_name, 'First Name'],
    ['ec_last_name', values.ec_last_name, 'Last Name'],
    ['ec_relationship', values.ec_relationship, 'Relationship'],
    ['ec_phone', values.ec_phone, 'Contact Number'],
  ] as const;

  for (const [path, value, label] of needed) {
    if (!value) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: [path],
        message: msg.required(`Emergency Contact ${label}`),
      });
    }
  }
});
export type EditProfileValues = z.infer<typeof editProfileSchema>;

/**
 * Add Insurance.
 *
 * Two rules are duplicated from the serializer deliberately, because both are
 * things a patient can see and fix without waiting for a 400: the end date
 * cannot precede the start, and a subscriber who is not you has to be named.
 */
export const addInsuranceSchema = z
  .object({
    payer_uuid: requiredSelect('Insurance Name'),
    /** "Other": an insurer not in the list, as the card prints it. */
    other_payer_id: z.string().trim(),
    other_payer_name: z.string().trim(),
    coverage_order: z.string().min(1),
    insurance_type: z.string().trim(),
    member_id: required('Member ID'),
    insurance_plan: z.string().trim(),
    insured_group_name: z.string().trim(),
    group_number: z.string().trim(),
    effective_start: optionalDate('Effective Start Date'),
    effective_end: optionalDate('Effective End Date'),
    relationship_to_insured: z.string().min(1),
    /** "Other" with no WHICH is an answer no claim can be built on. */
    relationship_other: z.string().trim(),
    subscriber_first_name: z.string().trim(),
    subscriber_last_name: z.string().trim(),
    subscriber_dob: optionalDob('Subscriber Date of Birth'),
    subscriber_sex: z.string().trim(),
    subscriber_same_address: z.boolean(),
    subscriber_line1: z.string().trim(),
    subscriber_line2: z.string().trim(),
    subscriber_city: z.string().trim(),
    subscriber_state: z.string().trim(),
    subscriber_zip: optionalZip('Subscriber ZIP Code'),
    /*
     * Photographs of the card: a `blob:` preview, a stored bucket URL, or
     * blank. Unvalidated beyond being a string for the same reason the
     * profile picture is — the picker refused the wrong type or an
     * oversized file, and the server checks type, BYTES and size again.
     */
    card_front_url: z.string(),
    card_back_url: z.string(),
  })
  .superRefine((values, ctx) => {
    if (
      values.effective_start &&
      values.effective_end &&
      values.effective_end < values.effective_start
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['effective_end'],
        message: msg.after('Effective End Date', 'Effective Start Date'),
      });
    }

    const need = (field: keyof typeof values, message: string) => {
      if (!values[field]) ctx.addIssue({ code: z.ZodIssueCode.custom, path: [field], message });
    };

    if (values.payer_uuid === OTHER_PAYER) {
      need('other_payer_id', msg.required('Payer ID'));
      need('other_payer_name', msg.required('Payer Name'));
    }

    if (values.relationship_to_insured === 'OTHER') {
      need('relationship_other', msg.required('Relationship'));
    }

    if (values.relationship_to_insured !== 'SELF') {
      need('subscriber_first_name', msg.required('Subscriber First Name'));
      need('subscriber_last_name', msg.required('Subscriber Last Name'));

      // Unticking "same address" is a promise to give one — half an address
      // is no better than none.
      if (!values.subscriber_same_address) {
        need('subscriber_line1', msg.required('Subscriber Street Address'));
        need('subscriber_city', msg.required('Subscriber City'));
        need('subscriber_state', msg.select('Subscriber State'));
        need('subscriber_zip', msg.required('Subscriber ZIP Code'));
      }
    }
  });
export type AddInsuranceValues = z.infer<typeof addInsuranceSchema>;

export { changePasswordSchema, type ChangePasswordValues } from '../../../../lib/change-password-schema';


/**
 * Add Card — the SAME questions the desk is asked on the patient chart.
 *
 * ⚠ THE NUMBER IS ASKED FOR AND NEVER SENT. It was the last four and the
 * network, typed separately, which is one fact entered twice and two chances to
 * disagree — a patient reading "5" off a Mastercard and picking Visa from a
 * list leaves a row that matches no card in their wallet. Now the number is
 * typed once, as it is printed, and `brandFromNumber` / `lastFourOf` derive
 * both facts from it at save; the digits themselves never leave the browser.
 *
 * Luhn is checked here for the same reason the desk's form checks it: a
 * transposed pair is caught while the card is still in somebody's hand, rather
 * than at the till weeks later.
 *
 * `billing_zip` and `nickname` are gone. The desk's own form does not ask for
 * them either, and the portal's read serializer already calls them "the desk's
 * working notes, not something the patient's own list needs" — collecting them
 * here contradicted that.
 */
const cardFields = z.object({
  /** Typed here, never sent — see the note above. */
  card_number: z.string(),
  cardholder_name: required('Cardholder Name'),
  /** `MM/YY`, from the month-and-year picker. */
  expiry: z.string(),
  is_default: z.boolean(),
});

const refineCardValues = (requireNumber: boolean) =>
  (values: z.infer<typeof cardFields>, ctx: z.RefinementCtx) =>
    refineCard(
      ctx,
      { value: values.card_number, path: 'card_number' },
      { value: values.expiry, path: 'expiry', label: 'Expiry' },
      requireNumber,
    );

export const addCardSchema = cardFields.superRefine(refineCardValues(true));
/** Editing never touches the number — the row keeps its brand and last four. */
export const editCardSchema = cardFields.superRefine(refineCardValues(false));

export type AddCardValues = z.infer<typeof addCardSchema>;
