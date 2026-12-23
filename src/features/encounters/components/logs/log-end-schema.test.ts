import { describe, expect, it } from 'vitest';
import { msg } from '../../../../lib/field-schemas';
import { OXYGEN_ENDS_BEFORE_START, buildIvEndSchema, buildOxygenEndSchema } from './log-end-schema';

const first = (r: { success: boolean; error?: { issues: { message: string }[] } }) => (r.success ? null : r.error!.issues[0].message);

describe('End dialogs', () => {
  it('keeps what is left in the bag between 0 and what was hung', () => {
    const iv = buildIvEndSchema(500);
    expect(first(iv.safeParse({ left_ml: '100' }))).toBeNull();
    expect(first(iv.safeParse({ left_ml: '900' }))).toBe(msg.between('Volume Left', 0, 500));
    expect(first(iv.safeParse({ left_ml: '' }))).toBe(msg.required('Volume Left'));
  });

  it('needs the time the oxygen came off, not before it went on', () => {
    const oxygen = buildOxygenEndSchema('09:15:30');
    expect(first(oxygen.safeParse({ stopped_at: '09:40' }))).toBeNull();
    expect(first(oxygen.safeParse({ stopped_at: '09:15' }))).toBeNull(); // the same minute
    expect(first(oxygen.safeParse({ stopped_at: '09:14' }))).toBe(OXYGEN_ENDS_BEFORE_START);
    expect(first(oxygen.safeParse({ stopped_at: '' }))).toBe(msg.required('Time'));
  });
});
