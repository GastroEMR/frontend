import { z } from 'zod';
import { msg, optionalEmail, optionalPhone, optionalZip } from '../../../../lib/field-schemas';

/** The values the Add Pharmacy drawer collects — status is not user-set on create. */
export interface AddPharmacyValues {
  name: string;
  contactPerson: string;
  email: string;
  open24Hours: string;
  addressLine1: string;
  addressLine2: string;
  city: string;
  state: string;
  zip: string;
  phone: string;
  fax: string;
  rcopiaId: string;
  type: string;
}

/**
 * Validation for the pharmacy create/edit form.
 *
 * Only the name is required — matching the design, where it carries the sole
 * asterisk. A pharmacy is often recorded from a prescription slip with nothing
 * but a name and a fax number, and demanding the rest just means it never gets
 * recorded.
 *
 * The duplicate rule is not here: it is name AND phone together, and the list
 * is paginated, so this form has never seen every pharmacy. The API owns it
 * and flags the two fields it involves.
 */
export const buildAddPharmacySchema = () =>
  z.object({
    name: z
      .string()
      .trim()
      .min(1, msg.required('Pharmacy Name'))
      .max(160, msg.maxLength('Pharmacy Name', 160)),
    // Checked only when given: an unrecorded email is normal, a malformed one is
    // a typo that will bounce.
    email: optionalEmail('Email'),
    // Picked from a fixed list, so there is nothing left to validate.
    state: z.string().trim(),
    zip: optionalZip('ZIP'),
    contactPerson: z.string().trim().max(80, msg.maxLength('Contact Person', 80)),
    open24Hours: z.string(),
    addressLine1: z.string().trim().max(120, msg.maxLength('Address Line 1', 120)),
    addressLine2: z.string().trim().max(120, msg.maxLength('Address Line 2', 120)),
    city: z.string().trim().max(60, msg.maxLength('City', 60)),
    phone: optionalPhone('Phone Number'),
    fax: optionalPhone('Fax Number'),
    // Optional; blank stays blank. Uniqueness is the API's.
    rcopiaId: z.string().trim().max(40, msg.maxLength('RCopia ID', 40)),
    type: z.string(),
  });
