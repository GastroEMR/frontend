import { z } from 'zod';
import { msg, requiredDate, requiredSelect, requiredTime } from '../../../../lib/field-schemas';
import { BLOCK_DAY_TITLE_MAX_LENGTH } from '../../constants/appointment-constants/availability-constants';
import { minutesFromTime, type Weekday } from '../../types';

export { BLOCK_DAY_TITLE_MAX_LENGTH };

/**
 * Block Days form values.
 *
 * Dates are ISO strings and times are `HH:mm`, both as strings, because that is
 * what the pickers hand back and what the record stores — nothing is parsed
 * twice on the way through.
 */
export interface BlockDayFormValues {
  title: string;
  startDate: string;
  endDate: string;
  startTime: string;
  endTime: string;
  /** Where, for which visits and on which weekdays of the range the block applies. */
  locationId: string;
  appointmentTypeIds: string[];
  daysOfWeek: Weekday[];
}

/**
 * Validation for adding or editing a blocked stretch.
 *
 * The two cross-field rules are what make this worth a schema at all: a block
 * that ends before it starts silences nothing, and a block whose end time
 * precedes its start does the same. Either would look saved and quietly leave
 * the provider bookable.
 */
export function buildBlockDaySchema() {
  return z
    .object({
      title: z
        .string()
        .trim()
        .min(1, msg.required('Title'))
        .max(BLOCK_DAY_TITLE_MAX_LENGTH, msg.maxLength('Title', BLOCK_DAY_TITLE_MAX_LENGTH)),
      startDate: requiredDate('Start Date'),
      endDate: requiredDate('End Date'),
      startTime: requiredTime('Start Time'),
      endTime: requiredTime('End Time'),
      locationId: requiredSelect('Location'),
      appointmentTypeIds: z.array(z.string()).min(1, msg.selectOne),
      daysOfWeek: z.array(z.custom<Weekday>()).min(1, msg.selectOne),
    })
    .superRefine((values, ctx) => {
      if (values.startDate && values.endDate && values.endDate < values.startDate) {
        ctx.addIssue({
          code: 'custom',
          path: ['endDate'],
          message: msg.after('End Date', 'Start Date'),
        });
        return;
      }

      // The times are each day's window, so the end must follow the start on
      // a multi-day block too — the server rejects it otherwise.
      const start = minutesFromTime(values.startTime);
      const end = minutesFromTime(values.endTime);
      if (Number.isNaN(start) || Number.isNaN(end)) return;

      if (end <= start) {
        ctx.addIssue({
          code: 'custom',
          path: ['endTime'],
          message: msg.after('End Time', 'Start Time'),
        });
      }
    });
}
