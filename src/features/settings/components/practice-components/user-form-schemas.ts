import { z } from 'zod';
import { taxonomyValid } from '../../../../lib/billing-formats';
import {
  msg, optionalDate, optionalDob, optionalEmail, optionalPhone, optionalShape, optionalZip, requiredEmail,
} from '../../../../lib/field-schemas';
import { KIOSK_PIN_RE } from '../../../../lib/kiosk-pin-schema';
import { PROVIDER_NOTES_MAX_LENGTH } from '../../constants/practice-constants/user-constants';
import type { ProviderAddress as AddressFormValues } from '../../types';

/** A labelled row — an address, a number, an email, an identifier. */
export interface EntryFormValues {
  id: string;
  label: string;
  value: string;
}

/** Kiosk access, asked by both onboarding drawers. */
export interface KioskFormValues {
  kioskAccess: boolean;
  /** Four digits; blank on an edit keeps the PIN already set. */
  kioskPin: string;
  /** The account already has a PIN on file, so blank is allowed. */
  kioskPinSet: boolean;
}

const kioskFields = {
  kioskAccess: z.boolean(),
  kioskPin: z.string().trim(),
  kioskPinSet: z.boolean(),
};

/** 0000 to 9999 — required when access is first given, checked whenever typed. */
function checkKioskPin(values: KioskFormValues, ctx: z.RefinementCtx) {
  if (!values.kioskAccess) return;
  if (values.kioskPin && !KIOSK_PIN_RE.test(values.kioskPin)) {
    ctx.addIssue({ code: 'custom', path: ['kioskPin'], message: msg.invalid('Kiosk PIN') });
  } else if (!values.kioskPin && !values.kioskPinSet) {
    ctx.addIssue({ code: 'custom', path: ['kioskPin'], message: msg.required('Kiosk PIN') });
  }
}

/** One licence row, as the form holds it. Dates are ISO strings. */
export interface LicenseFormValues {
  id: string;
  taxonomyNumber: string;
  licenseNumber: string;
  startDate: string;
  endDate: string;
}

/**
 * What onboarding asks for, and no more.
 *
 * Credentialing, payer enrolment, supervision and scope are deliberately absent:
 * none of them is known on the day someone is hired, and a form that asks for
 * them gets blank rows. They live on the provider's own record, which is where
 * they are filled in once they are true.
 */
export interface AddProviderFormValues extends KioskFormValues {
  prefix: string;
  firstName: string;
  middleName: string;
  lastName: string;
  suffix: string;
  title: string;
  dateOfBirth: string;
  gender: string;
  specialty: string;
  status: string;
  /** The access role's uuid. See `addUserSchema.accessRole`. */
  accessRole: string;
  notes: string;
  isCertified: boolean;
  avatarUrl: string;
  signatureUrl: string;
  addresses: AddressFormValues[];
  contactNumbers: EntryFormValues[];
  emails: EntryFormValues[];
  /** Location ids, chosen in one multi-select. */
  locations: string[];
  /** Where the NPI and DEA live now — both are rows here, not fields of their own. */
  identifications: EntryFormValues[];
  licenses: LicenseFormValues[];
}

/**
 * Rows where one of two boxes was filled and the other forgotten.
 *
 * Saved as-is that becomes a number with no type or a type with no number,
 * which is worse than the row not existing — so both halves are flagged.
 */
function checkPairedRows(
  rows: EntryFormValues[],
  path: string,
  ctx: z.RefinementCtx,
  valueLabel: string,
  valueKey = 'value',
) {
  rows.forEach((row, index) => {
    if (row.label && !row.value) {
      ctx.addIssue({
        code: 'custom',
        path: [path, index, valueKey],
        message: msg.required(valueLabel),
      });
    }
    if (row.value && !row.label) {
      ctx.addIssue({
        code: 'custom',
        path: [path, index, 'label'],
        message: msg.select('Type'),
      });
    }
  });
}

/**
 * Validation for onboarding a provider.
 *
 * Lenient by design. The only hard requirements are a name, a status
 * and an email — the email because it is the address the invitation is sent to,
 * and everything else because a new hire's paperwork arrives over the following
 * weeks and a form that blocks on it just gets filled with junk.
 *
 * The server owns email and NPI uniqueness: the directory is paginated, so this
 * client has never seen every other provider and cannot honestly check.
 */
/** Type ships pre-chosen, so every address row is real: these must all be there. */
const ADDRESS_REQUIRED = [
  ['label', 'select', 'Type'],
  ['city', 'required', 'City'],
  ['state', 'required', 'State'],
  ['zip', 'required', 'ZIP'],
] as const;

export function buildAddProviderSchema() {
  return z
    .object({
      prefix: z.string().trim(),
      firstName: z.string().trim().min(1, msg.required('First Name')),
      middleName: z.string().trim(),
      lastName: z.string().trim().min(1, msg.required('Last Name')),
      suffix: z.string().trim(),
      title: z.string().trim(),
      dateOfBirth: optionalDob('Date of Birth'),
      gender: z.string().trim(),
      specialty: z.string().trim(),
      status: z.string().trim().min(1, msg.select('Status')),
      accessRole: z.string().trim().min(1, msg.select('Role')),
      notes: z
        .string()
        .trim()
        .max(PROVIDER_NOTES_MAX_LENGTH, msg.maxLength('Notes', PROVIDER_NOTES_MAX_LENGTH)),
      isCertified: z.boolean(),
      ...kioskFields,
      avatarUrl: z.string(),
      signatureUrl: z.string(),
      addresses: z.array(
        z.object({
          id: z.string(),
          label: z.string().trim(),
          addressLine1: z.string().trim(),
          addressLine2: z.string().trim(),
          city: z.string().trim(),
          state: z.string().trim(),
          zip: optionalZip('ZIP'),
        }),
      ),
      contactNumbers: z.array(
        z.object({ id: z.string(), label: z.string().trim(), value: optionalPhone('Contact Number') }),
      ),
      emails: z.array(z.object({ id: z.string(), label: z.string().trim(), value: optionalEmail('Email') })),
      locations: z.array(z.string()),
      identifications: z.array(
        z.object({ id: z.string(), label: z.string().trim(), value: z.string().trim() }),
      ),
      licenses: z.array(
        z.object({
          id: z.string(),
          // Goes on the claim as the provider taxonomy, so it must hold a real 10-character code.
          taxonomyNumber: optionalShape(taxonomyValid, 'Taxonomy Number'),
          licenseNumber: z.string().trim(),
          startDate: optionalDate('Start Date'),
          endDate: optionalDate('End Date'),
        }),
      ),
    })
    .superRefine((values, ctx) => {
      checkKioskPin(values, ctx);
      // An address row is "filled" when it has a first line.
      checkPairedRows(
        values.addresses.map((row) => ({ id: row.id, label: row.label, value: row.addressLine1 })),
        'addresses', ctx, 'Address Line 1', 'addressLine1',
      );
      // Type ships pre-chosen, so every row is a real address: the columns
      // the card marks required must all be there.
      values.addresses.forEach((row, index) => {
        for (const [key, kind, label] of ADDRESS_REQUIRED) {
          if (!row[key]) {
            ctx.addIssue({ code: 'custom', path: ['addresses', index, key], message: msg[kind](label) });
          }
        }
      });
      checkPairedRows(values.contactNumbers, 'contactNumbers', ctx, 'Contact Number');
      checkPairedRows(values.emails, 'emails', ctx, 'Email');
      checkPairedRows(values.identifications, 'identifications', ctx, 'Identification');
      // An NPI is exactly ten digits — nine or eleven is not a typo the payer forgives (KAN-1898).
      values.identifications.forEach((row, index) => {
        if (row.label === 'NPI' && row.value && !/^\d{10}$/.test(row.value)) {
          ctx.addIssue({ code: 'custom', path: ['identifications', index, 'value'], message: 'NPI must be a 10-digit number.' });
        }
      });

      /*
       * An email is required, not merely one of email-or-phone: the first one
       * becomes the login address the invitation is sent to, and "Save & invite"
       * cannot do either half of its job without it.
       */
      if (!values.emails.some((row) => row.value.trim())) {
        ctx.addIssue({
          code: 'custom',
          path: ['emails', 0, 'value'],
          message: msg.required('Email'),
        });
      }

      /*
       * A licence that expires before it starts covers no period at all — and
       * unlike most date pairs here, this one decides whether the provider is
       * billable, so it is worth catching at entry.
       */
      values.licenses.forEach((row, index) => {
        if (row.licenseNumber && !row.taxonomyNumber) {
          ctx.addIssue({
            code: 'custom',
            path: ['licenses', index, 'taxonomyNumber'],
            message: msg.required('Taxonomy Number'),
          });
        }
        if (row.startDate && row.endDate && row.endDate < row.startDate) {
          ctx.addIssue({
            code: 'custom',
            path: ['licenses', index, 'endDate'],
            message: msg.after('End Date', 'Start Date'),
          });
        }
      });

    });
}

/**
 * Validation for adding a staff user.
 *
 * Email is required here where it is optional on the provider form, because it
 * is the address the invitation is sent to — an account nobody can be invited
 * into is not an account.
 *
 * Uniqueness is not checked here. The directory is paginated on the server now,
 * so the only addresses a client could compare against are the twenty on the
 * current page — a check that passes for the other several hundred reads as a
 * guarantee and is not one. The API owns it and answers with its own message.
 */
export const addUserSchema = z.object({
  avatarUrl: z.string(),
  firstName: z.string().trim().min(1, msg.required('First Name')),
  lastName: z.string().trim().min(1, msg.required('Last Name')),
  email: requiredEmail('Email'),
  phone: optionalPhone('Phone'),
  /**
   * The role's name, as the directory prints it.
   *
   * Not asked for any more — it is the label of whichever role `accessRole`
   * names, filled in by the drawer on save. Two fields meant a practice could
   * hire a "Receptionist" holding the Billing Specialist permission set, with
   * nothing on screen showing the mismatch; one choice cannot disagree with
   * itself.
   */
  role: z.string(),
  /**
   * The access role's uuid — the one thing the Role select writes.
   *
   * Required. What an account may do is the whole of what this form decides
   * about access, and an account created without it can sign in and do
   * nothing — a state worth reaching deliberately, by picking a role that
   * grants nothing, rather than by leaving a box alone.
   */
  accessRole: z.string().trim().min(1, msg.select('Role')),
  /** Location ids, chosen in one multi-select. */
  locations: z.array(z.string()),
  status: z.string().trim().min(1, msg.select('Status')),
  ...kioskFields,
}).superRefine(checkKioskPin);

export type AddUserFormValues = z.infer<typeof addUserSchema>;
