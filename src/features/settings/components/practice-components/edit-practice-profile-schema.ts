import { z } from 'zod';
import { npiOk, taxonomyValid } from '../../../../lib/billing-formats';
import {
  isSsn, msg, optionalEmail, optionalPhone, optionalShape, optionalTime, optionalZip,
} from '../../../../lib/field-schemas';
import { minutesFromTime } from '../../types';
import {
  PRACTICE_INFO_MAX_LENGTH,
  PRACTICE_NAME_MAX_LENGTH,
} from '../../constants/practice-constants/practice-constants';

/** One address, as the form holds it. */
export interface AddressFormValues {
  addressLine1: string;
  addressLine2: string;
  city: string;
  state: string;
  zip: string;
}

export interface EditPracticeProfileFormValues {
  logoUrl: string;
  name: string;
  specialty: string;
  contactNumber: string;
  contactPerson: string;
  placeOfService: string;
  email: string;
  website: string;
  timeZone: string;
  groupNpi: string;
  faxNumber: string;
  ehrSystem: string;
  information: string;
  billingType: string;
  claimForm: string;
  feeSchedule: string;
  taxonomyCode: string;
  taxId: string;
  /** `E` EIN or `S` SSN. */
  taxIdType: string;
  cmsCertificationNumber: string;
  cliaNumber: string;
  acceptsAssignment: boolean;
  idQualifiers: { id: string; qualifier: string; number: string }[];
  physicalAddress: AddressFormValues;
  billingSameAsPhysical: boolean;
  billingAddress: AddressFormValues;
  officeHours: { day: string; isOpen: boolean; openTime: string; closeTime: string }[];
}

/**
 * An address is validated as a unit.
 *
 * Blank throughout is allowed unless `mandatory`. Both practice addresses are:
 * the physical one is where the practice is, the billing one is where a payer
 * writes to, and a profile missing either is incomplete. A *part-filled*
 * address is worse than none — a claim posted to a street with no ZIP is
 * rejected, not delivered — so the rule is checked across the group rather
 * than field by field.
 */
const addressSchema = (mandatory = false) => z
  .object({
    addressLine1: z.string().trim(),
    addressLine2: z.string().trim(),
    city: z.string().trim(),
    state: z.string().trim(),
    zip: optionalZip('ZIP'),
  })
  .superRefine((values, ctx) => {
    const required = [
      ['addressLine1', values.addressLine1, 'Address Line 1'],
      ['city', values.city, 'City'],
      ['state', values.state, 'State'],
      ['zip', values.zip, 'ZIP'],
    ] as const;

    const filled = required.filter(([, value]) => value !== '');
    if (filled.length === required.length) return;
    // Blank is fine for an optional (billing) address; not for the physical one.
    if (filled.length === 0 && !mandatory) return;

    required.forEach(([path, value, label]) => {
      if (value === '') {
        ctx.addIssue({ code: 'custom', path: [path], message: msg.required(label) });
      }
    });
  });

/**
 * Validation for the practice profile.
 *
 * Deliberately strict on the identifiers and lenient on everything else. An NPI,
 * a Tax ID and a ZIP are the fields a rejected claim traces back to, and they
 * have exact shapes worth holding a user to; a practice's own description does
 * not.
 */
export function buildEditPracticeProfileSchema() {
  return z
    .object({
      logoUrl: z.string(),
      name: z
        .string()
        .trim()
        .min(1, msg.required('Practice Name'))
        .max(PRACTICE_NAME_MAX_LENGTH, msg.maxLength('Practice Name', PRACTICE_NAME_MAX_LENGTH)),
      specialty: z.string().trim().min(1, msg.select('Specialty Type')),
      contactNumber: optionalPhone('Contact Number'),
      contactPerson: z.string().trim(),
      placeOfService: z.string().trim().min(1, msg.select('Place of Service')),
      email: optionalEmail('Email Id'),
      website: z.string().trim(),
      timeZone: z.string().trim(),
      // Ten digits with a valid check digit — a typo'd NPI is a claim that
      // comes straight back. Same rule as the API (`billing_formats.npi_ok`).
      groupNpi: optionalShape(npiOk, 'Group NPI'),
      faxNumber: optionalPhone('Fax Number'),
      ehrSystem: z.string().trim(),
      // Free text on the API too — no choice lists exist for these yet.
      billingType: z.string().trim(),
      claimForm: z.string().trim(),
      feeSchedule: z.string().trim(),
      // Must contain a 10-character code (`207RG0100X`); a label after it is fine.
      taxonomyCode: optionalShape(taxonomyValid, 'Taxonomy Code'),
      // Nine digits, dashes allowed.
      taxId: optionalShape(isSsn, 'Tax ID'),
      taxIdType: z.string().min(1, msg.select('Tax ID Type')),
      cmsCertificationNumber: z.string().trim(),
      cliaNumber: z.string().trim(),
      acceptsAssignment: z.boolean(),
      information: z
        .string()
        .trim()
        .max(PRACTICE_INFO_MAX_LENGTH, msg.maxLength('Practice Information', PRACTICE_INFO_MAX_LENGTH)),
      idQualifiers: z.array(
        z.object({
          id: z.string(),
          qualifier: z.string().trim(),
          number: z.string().trim(),
        }),
      ),
      physicalAddress: addressSchema(true),
      billingSameAsPhysical: z.boolean(),
      // Mandatory too: "same as physical" copies the values in, so ticking it
      // satisfies this rather than bypassing it.
      billingAddress: addressSchema(true),
      officeHours: z.array(
        z.object({
          day: z.string(),
          isOpen: z.boolean(),
          openTime: optionalTime('Open Time'),
          closeTime: optionalTime('Close Time'),
        }),
      ),
    })
    .superRefine((values, ctx) => {
      // A qualifier row half-filled means one of the two boxes was forgotten,
      // which sends an identifier with no type or a type with no identifier.
      values.idQualifiers.forEach((entry, index) => {
        if (entry.qualifier && !entry.number) {
          ctx.addIssue({
            code: 'custom',
            path: ['idQualifiers', index, 'number'],
            message: msg.required('Number'),
          });
        }
        if (entry.number && !entry.qualifier) {
          ctx.addIssue({
            code: 'custom',
            path: ['idQualifiers', index, 'qualifier'],
            message: msg.select('Qualifier'),
          });
        }
      });

      // Only open days are checked: a closed day keeps its times so reopening
      // does not cost you them, and those kept times are not offering anything.
      values.officeHours.forEach((entry, index) => {
        if (!entry.isOpen) return;

        const open = minutesFromTime(entry.openTime);
        const close = minutesFromTime(entry.closeTime);
        if (Number.isNaN(open) || Number.isNaN(close)) {
          ctx.addIssue({
            code: 'custom',
            path: ['officeHours', index, 'openTime'],
            message: msg.required('Open Time'),
          });
          return;
        }

        if (close <= open) {
          ctx.addIssue({
            code: 'custom',
            path: ['officeHours', index, 'closeTime'],
            message: msg.after('Close Time', 'Open Time'),
          });
        }
      });
    });
}
