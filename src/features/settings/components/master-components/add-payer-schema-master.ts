import { z } from 'zod';
import { msg, optionalZip } from '../../../../lib/field-schemas';

/** The values the Add Payer drawer collects — status is not user-set on create. */
export interface AddPayerValues {
  name: string;
  payerId: string;
  type: string;
  addressLine1: string;
  addressLine2: string;
  city: string;
  state: string;
  zip: string;
}

export const PAYER_NAME_MAX_LENGTH = 120;
export const PAYER_ID_MAX_LENGTH = 20;

/**
 * Validation for the payer create/edit form.
 *
 * Kept out of the drawer component so a component file only exports components
 * (the repo's fast-refresh lint rule), and so the rules read in one place.
 *
 * Required and max length only; a duplicate Payer ID is the server's to refuse.
 */
export const buildAddPayerSchema = () =>
  z.object({
    name: z
      .string()
      .trim()
      .min(1, msg.required('Payer Name'))
      .max(PAYER_NAME_MAX_LENGTH, msg.maxLength('Payer Name', PAYER_NAME_MAX_LENGTH)),
    payerId: z
      .string()
      .trim()
      // Payer ids are quoted upper-case on every payer's own paperwork, so the
      // stored value is normalised rather than kept exactly as typed.
      .transform((value) => value.toUpperCase())
      .pipe(
        z
          .string()
          .min(1, msg.required('Payer ID'))
          .max(PAYER_ID_MAX_LENGTH, msg.maxLength('Payer ID', PAYER_ID_MAX_LENGTH)),
      ),
    type: z.string().min(1, msg.select('Payer Type')),
    // The claims mailing address, printed in the CMS-1500 carrier block. Optional: not every payer takes paper.
    addressLine1: z.string().trim().max(120, msg.maxLength('Address Line 1', 120)),
    addressLine2: z.string().trim().max(120, msg.maxLength('Address Line 2', 120)),
    city: z.string().trim().max(60, msg.maxLength('City', 60)),
    state: z.string().trim(),
    zip: optionalZip('ZIP'),
  });
