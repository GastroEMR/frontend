import { z } from 'zod';
import { npiOk } from '../../../../lib/billing-formats';
import {
  EMAIL_PATTERN, msg, optionalDate, optionalMatching, optionalPhone, optionalShape, required, requiredSelect, requiredZip,
} from '../../../../lib/field-schemas';
import {
  LOCATION_DESCRIPTION_MAX_LENGTH,
  LOCATION_NAME_MAX_LENGTH,
  MAX_TAX_RATE,
} from '../../constants/practice-constants/location-constants';

/** Values the location form holds. Numbers are strings — the fields are inputs. */
export interface LocationFormValues {
  name: string;
  businessUnit: string;
  color: string;
  description: string;
  status: string;
  placeOfService: string;
  directAddress: string;
  isOutsideLab: boolean;
  taxRate: string;
  contactFirstName: string;
  contactMiddleName: string;
  contactLastName: string;
  address: {
    addressLine1: string;
    addressLine2: string;
    city: string;
    state: string;
    zip: string;
  };
  facilityName: string;
  contactNumbers: { id: string; type: string; number: string }[];
  billingTypes: { id: string; businessUnit: string; billingType: string }[];
  costCenters: { id: string; name: string; effectiveDate: string; expirationDate: string }[];
  users: { id: string; firstName: string; middleName: string; lastName: string }[];
  connectionMappings: { id: string; interfaceName: string; vendorItem: string }[];
  dftBillingTypes: { id: string; source: string; billingType: string }[];
  identifiers: {
    locationNpi: string;
    cliaNumber: string;
    stateId: string;
    immunizationRegistryId: string;
    immunizationLocationId: string;
    syndromicSurveillanceId: string;
    externalErxLocationId: string;
    location340bId: string;
    cahpsId: string;
    ccn: string;
    ccnName: string;
  };
}

/**
 * Validation for one location.
 *
 * The name and the street address are required — a location is somewhere.
 * Everything else on this form is a field some practices fill and others never
 * touch — a mobile screening unit has no CLIA number and an outreach clinic
 * has no cost centre — so the rule there is "correct if present" rather than
 * "present".
 */
export function buildLocationSchema(existingNames: string[]) {
  const taken = new Set(existingNames.map((name) => name.trim().toLowerCase()));

  return z
    .object({
      name: z
        .string()
        .trim()
        .min(1, msg.required('Location Name'))
        .max(LOCATION_NAME_MAX_LENGTH, msg.maxLength('Location Name', LOCATION_NAME_MAX_LENGTH))
        .refine(
          (value) => !taken.has(value.toLowerCase()),
          msg.exists('Location Name'),
        ),
      businessUnit: requiredSelect('Business Unit'),
      color: z.string().trim(),
      description: z
        .string()
        .trim()
        .max(LOCATION_DESCRIPTION_MAX_LENGTH, msg.maxLength('Description', LOCATION_DESCRIPTION_MAX_LENGTH)),
      status: z.string().trim().min(1, msg.select('Status')),
      placeOfService: requiredSelect('Place of Service'),
      // A direct address is an email-shaped secure-messaging address, not a
      // street — worth checking, because a street typed here silently fails to
      // deliver anything.
      directAddress: optionalMatching(
        EMAIL_PATTERN,
        msg.invalid('Direct Address'),
      ),
      isOutsideLab: z.boolean(),
      taxRate: z
        .string()
        .trim()
        .refine((value) => value === '' || /^\d+(\.\d{1,2})?$/.test(value), msg.invalid('Tax Rate'))
        .refine(
          (value) => value === '' || Number(value) <= MAX_TAX_RATE,
          msg.max('Tax Rate', `${MAX_TAX_RATE}%`),
        ),
      contactFirstName: z.string().trim(),
      contactMiddleName: z.string().trim(),
      contactLastName: z.string().trim(),
      address: z.object({
        addressLine1: required('Address Line 1'),
        addressLine2: z.string().trim(),
        city: required('City'),
        state: required('State'),
        zip: requiredZip('ZIP'),
      }),
      facilityName: z.string().trim(),
      contactNumbers: z.array(
        z.object({
          id: z.string(),
          type: z.string().trim(),
          number: optionalPhone('Contact Number'),
        }),
      ),
      billingTypes: z.array(
        z.object({ id: z.string(), businessUnit: z.string().trim(), billingType: z.string().trim() }),
      ),
      costCenters: z.array(
        z.object({
          id: z.string(),
          name: z.string().trim(),
          effectiveDate: optionalDate('Effective Date'),
          expirationDate: optionalDate('Expiration Date'),
        }),
      ),
      users: z.array(
        z.object({
          id: z.string(),
          firstName: z.string().trim(),
          middleName: z.string().trim(),
          lastName: z.string().trim(),
        }),
      ),
      connectionMappings: z.array(
        z.object({ id: z.string(), interfaceName: z.string().trim(), vendorItem: z.string().trim() }),
      ),
      dftBillingTypes: z.array(
        z.object({ id: z.string(), source: z.string().trim(), billingType: z.string().trim() }),
      ),
      identifiers: z.object({
        // Ten digits with a valid check digit — a typo'd NPI is a claim the
        // payer sends straight back. Same rule as the API (`npi_ok`).
        locationNpi: optionalShape(npiOk, 'Location NPI'),
        // Ten characters: two digits, a letter, then seven digits.
        cliaNumber: optionalMatching(
          /^\d{2}[A-Za-z]\d{7}$/,
          msg.invalid('CLIA Number'),
        ),
        stateId: z.string().trim(),
        immunizationRegistryId: z.string().trim(),
        immunizationLocationId: z.string().trim(),
        syndromicSurveillanceId: z.string().trim(),
        externalErxLocationId: z.string().trim(),
        location340bId: z.string().trim(),
        cahpsId: z.string().trim(),
        ccn: optionalMatching(/^\d{6}$/, msg.invalid('CCN')),
        ccnName: z.string().trim(),
      }),
    })
    .superRefine((values, ctx) => {
      // A half-filled repeater row means one of two boxes was forgotten, which
      // saves a number with no type or a type with no number.
      values.contactNumbers.forEach((row, index) => {
        if (row.type && !row.number) {
          ctx.addIssue({
            code: 'custom',
            path: ['contactNumbers', index, 'number'],
            message: msg.required('Contact Number'),
          });
        }
        if (row.number && !row.type) {
          ctx.addIssue({
            code: 'custom',
            path: ['contactNumbers', index, 'type'],
            message: msg.select('Type'),
          });
        }
      });

      // A cost centre that expires before it takes effect covers no period at
      // all, so nothing would ever book against it.
      values.costCenters.forEach((row, index) => {
        if (!row.effectiveDate || !row.expirationDate) return;
        if (row.expirationDate < row.effectiveDate) {
          ctx.addIssue({
            code: 'custom',
            path: ['costCenters', index, 'expirationDate'],
            message: msg.after('Expiration Date', 'Effective Date'),
          });
        }
      });

    });
}
