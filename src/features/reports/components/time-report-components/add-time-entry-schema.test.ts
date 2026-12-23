import { describe, expect, it } from 'vitest';
import dayjs from '../../../../lib/dayjs';
import { addTimeEntrySchema, toAdjust, type AddTimeEntryValues } from './add-time-entry-schema';

const start = dayjs().subtract(1, 'day').hour(8).minute(0).second(0).millisecond(0);
const valid: AddTimeEntryValues = {
  employee: 'u1',
  shiftType: 'regular',
  clockIn: start.toISOString(),
  clockOut: start.add(8, 'hour').toISOString(),
  breakStart: '',
  breakEnd: '',
  totalBreakMinutes: '0',
  notes: '',
  reason: 'missed_clock_in',
  reasonNote: '',
};

const errorPaths = (values: AddTimeEntryValues) => {
  const result = addTimeEntrySchema.safeParse(values);
  return result.success ? [] : result.error.issues.map((issue) => issue.path.join('.'));
};

describe('time entry reason (KAN-713 AC6/AC7)', () => {
  it('is required on every manual entry and correction', () => {
    expect(errorPaths(valid)).toEqual([]);
    expect(errorPaths({ ...valid, reason: '' })).toEqual(['reason']);
  });

  it('needs a note when the reason is Other', () => {
    expect(errorPaths({ ...valid, reason: 'other' })).toEqual(['reasonNote']);
    expect(errorPaths({ ...valid, reason: 'other', reasonNote: 'Badge reader down' })).toEqual([]);
  });

  it('is sent to the API with the entry', () => {
    expect(toAdjust({ ...valid, reason: 'other', reasonNote: 'x' })).toMatchObject({ reason: 'other', reason_note: 'x' });
  });
});
