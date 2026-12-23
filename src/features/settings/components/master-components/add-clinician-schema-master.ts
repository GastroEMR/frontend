import { z } from 'zod';
import { msg, optionalPhone, optionalZip } from '../../../../lib/field-schemas';

/** The values the Add Clinician drawer collects — status is not user-set on create. */
export interface AddClinicianValues {
  lastName: string;
  firstName: string;
  middleName: string;
  title: string;
  suffix: string;
  clinicName: string;
  addressLine1: string;
  addressLine2: string;
  city: string;
  state: string;
  zip: string;
  phone: string;
  fax: string;
}

/**
 * Validation for the clinician create/edit form.
 *
 * Only the two name fields are required. A referring clinician is often added
 * from a fax header with nothing else to hand, and a directory that refuses the
 * entry until every field is filled just means the entry never gets made.
 */
export const buildAddClinicianSchema = () =>
  z.object({
    lastName: z
      .string()
      .trim()
      .min(1, msg.required('Last Name'))
      .max(60, msg.maxLength('Last Name', 60)),
    firstName: z
      .string()
      .trim()
      .min(1, msg.required('First Name'))
      .max(60, msg.maxLength('First Name', 60)),
    middleName: z.string().trim().max(60, msg.maxLength('Middle Name', 60)),
    title: z.string(),
    suffix: z.string().trim().max(20, msg.maxLength('Suffix', 20)),
    clinicName: z.string().trim().max(120, msg.maxLength('Clinic Name', 120)),
    addressLine1: z.string().trim().max(120, msg.maxLength('Address Line 1', 120)),
    addressLine2: z.string().trim().max(120, msg.maxLength('Address Line 2', 120)),
    city: z.string().trim().max(60, msg.maxLength('City', 60)),
    // Picked from a fixed list, so there is nothing left to validate.
    state: z.string().trim(),
    zip: optionalZip('ZIP'),
    phone: optionalPhone('Phone Number'),
    fax: optionalPhone('Fax Number'),
  });
