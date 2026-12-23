import dayjs from '../../../../lib/dayjs';
import { describe, expect, it } from 'vitest';
import { msg } from '../../../../lib/field-schemas';
import { rescheduleRequestDefaults, rescheduleRequestSchema, toRescheduleRequest } from './reschedule-request-schema';

const errorsOf = (values: Record<string, string>) => {
  const result = rescheduleRequestSchema.safeParse({ ...rescheduleRequestDefaults(), ...values });
  return result.success ? {} : Object.fromEntries(result.error.issues.map((i) => [i.path[0], i.message]));
};

describe('reschedule request form', () => {
  it('accepts its own defaults, on the browser clock', () => {
    expect(errorsOf({})).toEqual({});
    expect(rescheduleRequestDefaults().timezone).toBe(Intl.DateTimeFormat().resolvedOptions().timeZone);
  });

  it('refuses a past start, a backwards range and a backwards window', () => {
    const yesterday = dayjs().subtract(1, 'day').format('YYYY-MM-DD');
    expect(errorsOf({ fromDate: yesterday, toDate: yesterday }).fromDate).toBe(msg.notPast('From Date'));
    expect(errorsOf({ toDate: dayjs().format('YYYY-MM-DD') }).toDate).toBe(msg.after('To Date', 'From Date'));
    expect(errorsOf({ startTime: '14:00', endTime: '09:00' }).endTime).toBe(msg.after('End Time', 'Start Time'));
    expect(errorsOf({ timezone: '' }).timezone).toBe(msg.select('Time Zone'));
  });

  it('builds the API body', () => {
    const values = rescheduleRequestDefaults();
    expect(toRescheduleRequest('abc', values)).toMatchObject({
      appointment: 'abc', from_date: values.fromDate, start_time: '09:00', timezone: values.timezone,
    });
  });
});
