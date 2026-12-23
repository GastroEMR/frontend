import { describe, expect, it } from 'vitest';
import { buildAppointmentTypeSchema } from './appointment-type-schema';

const base = {
  title: 'Consult',
  color: '#123456',
  durationUnit: 'minute',
  providerDurations: [],
  procedures: [],
  instructions: '',
};

/** The message the form would show under the Duration field, if any. */
function durationError(duration: string, durationUnit = 'minute') {
  const result = buildAppointmentTypeSchema([]).safeParse({ ...base, duration, durationUnit });
  return result.success
    ? null
    : result.error.issues.find((issue) => issue.path.join('.') === 'duration')?.message ?? null;
}

describe('appointment type duration', () => {
  it('answers every under-minimum value with the same message', () => {
    // KAN-668: "0" used to say "at least 1", "1" said "at least 5 minutes".
    expect(durationError('0')).toBe(durationError('1'));
    expect(durationError('0')).toContain('5 minutes');
  });

  it('reports one error per value, not two', () => {
    const result = buildAppointmentTypeSchema([]).safeParse({ ...base, duration: '0' });
    expect(result.success).toBe(false);
    expect(result.success ? [] : result.error.issues.filter((i) => i.path[0] === 'duration')).toHaveLength(1);
  });

  it('still rejects blanks, non-numbers and over-long durations', () => {
    expect(durationError('')).toContain('required');
    expect(durationError('abc')).toContain('valid');
    expect(durationError('9', 'hour')).toContain('8 hours');
    expect(durationError('30')).toBeNull();
  });

  it('holds a per-provider override to the same bounds', () => {
    const result = buildAppointmentTypeSchema([]).safeParse({
      ...base,
      duration: '30',
      providerDurations: [{ providerId: 'p1', providerName: 'Dr A', minutes: '0' }],
    });
    expect(result.success).toBe(false);
  });
});
