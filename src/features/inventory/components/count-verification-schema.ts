import { z } from 'zod';
import { msg } from '../../../lib/field-schemas';

/**
 * Two nurses against one end of the day.
 *
 * Both are required and neither is checked against anything: the backend has no
 * role system, so this records two names and cannot verify that either belongs
 * to a nurse. The rule is stated in `docs/inventory.md` so the column is never
 * mistaken for access control.
 */
export const nursePairSchema = z.object({
  nurse1: z.string().trim().min(1, msg.required('RN 1')).max(8, msg.maxLength('RN 1', 8)),
  nurse2: z.string().trim().min(1, msg.required('RN 2')).max(8, msg.maxLength('RN 2', 8)),
});

export type NursePairValues = z.infer<typeof nursePairSchema>;

export const EMPTY_NURSE_PAIR: NursePairValues = { nurse1: '', nurse2: '' };
