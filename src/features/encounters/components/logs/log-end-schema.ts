import { z } from 'zod';
import { isTime, msg } from '../../../../lib/field-schemas';

/** IV End: what is left in the bag, 0 up to what was hung (the server's own check, `Volume Left`). */
export const buildIvEndSchema = (hung: number) => z.object({
  left_ml: z.string().trim()
    .min(1, msg.required('Volume Left'))
    .refine((v) => v !== '' && !Number.isNaN(Number(v)), msg.invalid('Volume Left'))
    .refine((v) => Number(v) >= 0 && Number(v) <= hung, msg.between('Volume Left', 0, hung)),
});
export type IvEndValues = z.infer<ReturnType<typeof buildIvEndSchema>>;

export const OXYGEN_ENDS_BEFORE_START = 'End time must be after the start time.';

/**
 * Oxygen End: the time it came off — not before the minute it went on (`startedAt`, "HH:mm[:ss]"; the server's own check).
 * ponytail: bare times, so oxygen running past midnight reads as ending before it started; dates on the row if that happens.
 */
export const buildOxygenEndSchema = (startedAt = '') => z.object({
  stopped_at: z.string().min(1, msg.required('Time')).refine((v) => v === '' || isTime(v), msg.invalid('Time'))
    .refine((v) => !startedAt || !isTime(v) || v.slice(0, 5) >= startedAt.slice(0, 5), OXYGEN_ENDS_BEFORE_START),
});
export type OxygenEndValues = z.infer<ReturnType<typeof buildOxygenEndSchema>>;
