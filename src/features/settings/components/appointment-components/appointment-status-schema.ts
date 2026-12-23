import { z } from 'zod';
import { normaliseHex } from '../../../../lib/color';
import { msg } from '../../../../lib/field-schemas';
import { STATUS_NAME_MAX_LENGTH } from '../../constants/appointment-constants/appointment-status-constants';

export interface AppointmentStatusFormValues {
  name: string;
  backgroundColor: string;
  textColor: string;
}

/** Validation for one appointment status. Duplicate names are the API's call (case-insensitive). */
export function buildAppointmentStatusSchema() {
  return z.object({
    name: z
      .string()
      .trim()
      .min(1, msg.required('Status Name'))
      .max(STATUS_NAME_MAX_LENGTH, msg.maxLength('Status Name', STATUS_NAME_MAX_LENGTH)),
    // Checked rather than assumed: the picker's hex field lets the user type,
    // and an unparseable value would otherwise be stored and render as nothing.
    backgroundColor: z
      .string()
      .refine((value) => normaliseHex(value) !== null, msg.select('Background Color')),
    textColor: z
      .string()
      .refine((value) => normaliseHex(value) !== null, msg.select('Font Color')),
  });
}
