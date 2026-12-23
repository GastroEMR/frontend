import { z } from 'zod';
import { msg, optionalDate, requiredDate } from '../../../../lib/field-schemas';

/** The values the repair form collects. Dates are ISO strings, or '' when unset. */
export interface AddRepairValues {
  repairDate: string;
  sentDate: string;
  returnedDate: string;
  details: string;
}

export const REPAIR_DETAILS_MAX_LENGTH = 500;

/**
 * Validation for logging a repair.
 *
 * Only the repair date and what was done are required. The instrument may still
 * be away, so a blank return date is a meaningful answer rather than a missing
 * one — which is why the ordering rules below all skip when a date is absent.
 */
export const addRepairSchema = z
  .object({
    repairDate: requiredDate('Repair Date'),
    sentDate: optionalDate('Sent Date'),
    returnedDate: optionalDate('Returned Date'),
    details: z
      .string()
      .trim()
      .min(1, msg.required('Repair Details'))
      .max(REPAIR_DETAILS_MAX_LENGTH, msg.maxLength('Repair Details', REPAIR_DETAILS_MAX_LENGTH)),
  })
  /*
   * Cross-field rules, reported against the later date in each pair — that is
   * the one the user just entered, and the one they have to change.
   */
  .refine((values) => !values.sentDate || !values.returnedDate || values.sentDate <= values.returnedDate, {
    path: ['returnedDate'],
    message: msg.after('Returned Date', 'Sent Date'),
  })
  .refine((values) => !values.sentDate || values.sentDate <= values.repairDate, {
    path: ['repairDate'],
    message: msg.after('Repair Date', 'Sent Date'),
  });
