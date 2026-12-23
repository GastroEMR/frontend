import dayjs from '../../../../lib/dayjs';
import { z } from 'zod';
import { msg, requiredDate, requiredSelect, requiredTime, text } from '../../../../lib/field-schemas';
import { detectTimezone } from '../../../../lib/timezones';

export const RESCHEDULE_NOTE_MAX = 500;

/**
 * "Request a new time": the days and the window of the day that suit the
 * patient, read on the clock they pick — the browser's own by default. The
 * desk's reschedule window opens in that zone.
 */
export const rescheduleRequestSchema = z
  .object({
    fromDate: requiredDate('From Date'),
    toDate: requiredDate('To Date'),
    startTime: requiredTime('Start Time'),
    endTime: requiredTime('End Time'),
    timezone: requiredSelect('Time Zone'),
    note: text('Note', RESCHEDULE_NOTE_MAX),
  })
  .superRefine((values, ctx) => {
    if (values.fromDate && dayjs(values.fromDate).isBefore(dayjs(), 'day')) {
      ctx.addIssue({ code: 'custom', path: ['fromDate'], message: msg.notPast('From Date') });
    }
    if (values.fromDate && values.toDate && dayjs(values.toDate).isBefore(dayjs(values.fromDate), 'day')) {
      ctx.addIssue({ code: 'custom', path: ['toDate'], message: msg.after('To Date', 'From Date') });
    }
    // HH:mm compares as text.
    if (values.startTime && values.endTime && values.endTime <= values.startTime) {
      ctx.addIssue({ code: 'custom', path: ['endTime'], message: msg.after('End Time', 'Start Time') });
    }
  });

export type RescheduleRequestValues = z.infer<typeof rescheduleRequestSchema>;

/** The next week, office hours, on the browser's clock. */
export const rescheduleRequestDefaults = (): RescheduleRequestValues => ({
  fromDate: dayjs().add(1, 'day').format('YYYY-MM-DD'),
  toDate: dayjs().add(7, 'day').format('YYYY-MM-DD'),
  startTime: '09:00',
  endTime: '17:00',
  timezone: detectTimezone(),
  note: '',
});

/** The portal's request body. */
export const toRescheduleRequest = (appointment: string, values: RescheduleRequestValues) => ({
  appointment,
  from_date: values.fromDate,
  to_date: values.toDate,
  start_time: values.startTime,
  end_time: values.endTime,
  timezone: values.timezone,
  note: values.note,
});
