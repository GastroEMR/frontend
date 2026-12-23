import { z } from 'zod';
import { required, requiredDob, requiredEmail, requiredPhone } from '../../../lib/field-schemas';

/**
 * Mirrors `/api/leads/register/`: five required fields, dob not in the
 * future, a complete ten-digit phone — so almost every submission that
 * passes here is accepted server-side.
 */
export const leadRegisterSchema = z.object({
  firstName: required('First Name'),
  lastName: required('Last Name'),
  dob: requiredDob(),
  phone: requiredPhone(),
  email: requiredEmail('Email Address'),
});

export type LeadRegisterValues = z.infer<typeof leadRegisterSchema>;
