import { z } from 'zod';
import { icdValid } from '../../../../lib/billing-formats';
import { msg } from '../../../../lib/field-schemas';

/** The values the Add ICD-10 Code drawer collects — status is not user-set on create. */
export interface AddIcdCodeValues {
  code: string;
  description: string;
}

/** Keeps the counter under the field and the rule in the schema from drifting apart. */
export const DESCRIPTION_MAX_LENGTH = 250;
export const CODE_MAX_LENGTH = 10;

/**
 * Validation for the ICD-10 create form: required, max length, and the ICD-10-CM
 * shape the API (`billing_formats.icd_valid`) and Claim.MD hold it to.
 *
 * Kept out of the drawer component so a component file only exports components
 * (the repo's fast-refresh lint rule), and so the rules read in one place.
 *
 * Uniqueness is not checked here. The list is paginated, so the client only ever
 * holds one page and cannot know whether a code exists elsewhere in the set —
 * the API's `(code_type, code)` constraint owns that, and its rejection is shown
 * on the form.
 */
export const buildAddIcdCodeSchema = () =>
  z.object({
    code: z
      .string()
      .trim()
      // Codes are written upper-case, so the stored value is normalised rather
      // than kept exactly as typed, so the value the API stores is canonical
      // however it was entered.
      .transform((value) => value.toUpperCase())
      .pipe(
        z
          .string()
          .min(1, { message: msg.required('ICD-10 Code'), abort: true })
          .max(CODE_MAX_LENGTH, msg.maxLength('ICD-10 Code', CODE_MAX_LENGTH))
          .refine(icdValid, msg.invalid('ICD-10 Code')),
      ),
    description: z
      .string()
      .trim()
      .min(1, msg.required('Description'))
      .max(DESCRIPTION_MAX_LENGTH, msg.maxLength('Description', DESCRIPTION_MAX_LENGTH)),
  });
