import { describe, expect, it } from 'vitest';
import { msg } from '../../../lib/field-schemas';
import { emptyTriageDraft, fromVitalRow, toVitalBody } from '../constants/triage';
import { vitalsSchema } from './vitals-schema';

const valid = { bp: '120/80', heartRate: '72', temperature: '', respRate: '16', weight: '154', height: '67' };
const errorsOf = (values: typeof valid) =>
  vitalsSchema.safeParse(values).error?.issues.map((issue) => issue.message) ?? [];

describe('vitalsSchema', () => {
  it('takes every reading but Temperature as required', () => {
    expect(errorsOf(valid)).toEqual([]);
    expect(errorsOf({ ...valid, bp: '', weight: '' })).toEqual([msg.required('Blood Pressure'), msg.required('Weight')]);
  });

  it('rejects text, signs, extra decimals and out-of-range readings (KAN-1815)', () => {
    expect(errorsOf({ ...valid, bp: '120', heartRate: 'abc', temperature: 'warm' }))
      .toEqual([msg.invalid('Blood Pressure'), msg.invalid('Heart Rate'), msg.invalid('Temperature')]);
    expect(errorsOf({ ...valid, weight: '-5', height: '67.25', respRate: '16.5' }))
      .toEqual([msg.invalid('Respiratory Rate'), msg.invalid('Weight'), msg.invalid('Height')]);
    // Weight and Height in the chart's lb / in, with the chart's limits (KAN-1908).
    expect(errorsOf({ ...valid, heartRate: '19', temperature: '110.1', weight: '9999', height: '7.9' })).toEqual([
      msg.between('Heart Rate', 20, 250), msg.between('Temperature', 90, 110),
      msg.between('Weight', 0.5, 1500), msg.between('Height', 8, 108),
    ]);
    expect(errorsOf({ ...valid, heartRate: '250', temperature: '90.0', weight: '0.5', height: '108' })).toEqual([]);
  });
});

describe('vitals round trip', () => {
  it('stores lb / in as typed — the chart columns — and reads them back unchanged (KAN-1816, KAN-1908)', () => {
    const body = toVitalBody({ ...emptyTriageDraft(), vitals: { ...emptyTriageDraft().vitals, height: '67', weight: '154' } })!;
    expect([body.height_in, body.weight_lb]).toEqual(['67.0', '154.0']);
    const { vitals } = fromVitalRow(body);
    expect([vitals.height, vitals.weight]).toEqual(['67', '154']);
    const half = toVitalBody({ ...emptyTriageDraft(), vitals: { ...emptyTriageDraft().vitals, height: '67.5' } })!;
    expect(fromVitalRow(half).vitals.height).toBe('67.5');
  });
});
