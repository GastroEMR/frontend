import { z } from 'zod';
import { msg } from '../../../../lib/field-schemas';

/** The values the Add Recall Type drawer collects — status is not user-set on create. */
export interface AddRecallTypeValues {
  name: string;
  description: string;
  activity: string;
  /** Held as a string because the field is a text input; coerced on submit. */
  timeframe: string;
  unit: string;
}

export const RECALL_NAME_MAX_LENGTH = 80;
export const RECALL_TIMEFRAME_MAX = 120;

/**
 * Validation for the recall create/edit form.
 *
 * Built per call so the duplicate check closes over the current list — two
 * recalls with the same name would be indistinguishable in the picker a
 * clinician chooses from at the end of a procedure.
 */
export const buildAddRecallTypeSchema = (existingNames: string[]) =>
  z.object({
    name: z
      .string()
      .trim()
      .min(1, msg.required('Name'))
      .max(RECALL_NAME_MAX_LENGTH, msg.maxLength('Name', RECALL_NAME_MAX_LENGTH))
      .refine(
        (value) => !existingNames.some((name) => name.toLowerCase() === value.toLowerCase()),
        msg.exists('Name'),
      ),
    description: z.string().trim().max(250, msg.maxLength('Description', 250)),
    activity: z.string().min(1, msg.select('Activity')),
    timeframe: z
      .string()
      .trim()
      .min(1, msg.required('Timeframe'))
      /*
       * Whole numbers only, and at least one. A recall of "0 years" is not an
       * interval, and a fractional one has no meaning against a unit the user
       * also picks — half a year is six months, and the form can say so.
       */
      .refine((value) => /^\d+$/.test(value), msg.invalid('Timeframe'))
      .refine((value) => Number(value) >= 1, msg.min('Timeframe', 1))
      .refine(
        (value) => Number(value) <= RECALL_TIMEFRAME_MAX,
        msg.max('Timeframe', RECALL_TIMEFRAME_MAX),
      ),
    unit: z.string().min(1, msg.select('Unit')),
  });
