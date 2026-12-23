import { describe, expect, it } from 'vitest';
import { msg } from '../../../lib/field-schemas';
import type { DocSpec } from '../types';
import { buildDocSchema } from './spec-schema';

const spec: DocSpec = {
  title: 'Checklist', version: 1, signature: null,
  sections: [{ id: 's', title: 'S', columns: 1, fields: [
    { key: 'lastBloodSugar', type: 'number', label: 'Last Blood Sugar', min: 20, max: 800 },
    { key: 'initials', type: 'text', label: 'Staff Initials', max_length: 8, required: true },
  ] }],
};

const messages = (values: Record<string, unknown>) => {
  const result = buildDocSchema(spec).safeParse(values);
  return result.success ? {} : Object.fromEntries(result.error.issues.map((i) => [String(i.path[0]), i.message]));
};

describe('document schema from the spec', () => {
  it('flags a number off its range and text past its length with msg sentences', () => {
    expect(messages({ lastBloodSugar: '900', initials: 'ABCDEFGHIJ' })).toEqual({
      lastBloodSugar: msg.between('Last Blood Sugar', 20, 800),
      initials: msg.maxLength('Staff Initials', 8),
    });
    expect(messages({ lastBloodSugar: 'abc' }).lastBloodSugar).toBe(msg.invalid('Last Blood Sugar'));
  });

  it('never errors on a blank answer — missing answers are the footer count, not errors', () => {
    expect(messages({ lastBloodSugar: '', initials: '' })).toEqual({});
  });

  it('refuses a not_future time later than now on today\'s case, and judges nothing without a day (KAN-1985)', () => {
    const timed: DocSpec = { ...spec, sections: [{ id: 's', title: 'S', columns: 1, fields: [
      { key: 'dischargeTime', type: 'time', label: 'Discharge Time', not_future: true },
    ] }] };
    const parse = (value: string, day?: { start: string }) => buildDocSchema(timed, day).safeParse({ dischargeTime: value });
    const today = { start: new Date().toISOString() };
    const yesterday = { start: new Date(Date.now() - 864e5).toISOString() };
    if (new Date().getHours() < 23) expect(parse('23:59', today).success).toBe(false);
    expect(parse('00:00', today).success).toBe(true);
    expect(parse('23:59', yesterday).success).toBe(true); // late charting: any time goes
    expect(parse('23:59').success).toBe(true); // no day to judge on
    const issue = parse('23:59', today);
    if (!issue.success) expect(issue.error.issues[0].message).toBe('Discharge Time cannot be in the future.');
  });
});
