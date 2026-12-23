import { describe, expect, it } from 'vitest';
import { msg } from '../../../../lib/field-schemas';
import { OTHER_LAB_TEST } from '../../constants/patient-chart-constants';
import type { LabOrder } from '../../types';
import {
  emptyLabOrderEntry,
  fromLabOrder,
  labOrderFormSchema,
  pickLabTest,
  toLabOrderBody,
  type LabOrderFormValues,
} from './lab-order-form-schema';

const icd = { key: 'u-e11', value: 'E11.9 — Type 2 diabetes', chip: 'E11.9' };
const a1c = { ...pickLabTest(emptyLabOrderEntry(), 'a1c'), icds: [icd] };
const other = { testKey: OTHER_LAB_TEST, testName: 'Celiac Panel', testDescription: 'tTG-IgA', icds: [icd] };
const base: LabOrderFormValues = {
  name: 'Annual Labs', appointmentId: '', entries: [a1c], instructions: 'Fasting.', recordedDate: '2026-01-10', recordedTime: '09:30',
};
const errors = (values: object) => labOrderFormSchema.safeParse(values).error?.issues.map((i) => i.message) ?? [];

describe('labOrderFormSchema', () => {
  it('accepts a listed test and a typed Other test', () => {
    expect(errors({ ...base, entries: [a1c, other] })).toEqual([]);
  });

  it('picking a listed test fills its name and description', () => {
    expect([a1c.testName, a1c.testDescription]).toEqual(['Hemoglobin A1c', 'Glycated hemoglobin']);
  });

  it('requires a test, a typed name for Other, and an ICD code', () => {
    expect(errors({ ...base, entries: [{ ...a1c, testKey: '' }] })).toEqual([msg.select('Test')]);
    expect(errors({ ...base, entries: [{ ...other, testName: ' ' }] })).toEqual([msg.required('Test Name')]);
    expect(errors({ ...base, entries: [{ ...a1c, icds: [] }] })).toEqual([msg.selectOne]);
  });

  it('flags a test ordered twice, listed or typed', () => {
    expect(errors({ ...base, entries: [a1c, { ...other, testName: 'hemoglobin a1c' }] })).toEqual(['This test is already on the order.']);
  });

  it('requires the order name, instructions, date and time', () => {
    expect(errors({ ...base, name: '' })).toEqual([msg.required('Lab Order Name')]);
    expect(errors({ ...base, instructions: ' ' })).toEqual([msg.required('Instructions')]);
    expect(errors({ ...base, recordedDate: '' })).toEqual([msg.required('Recorded Date')]);
    expect(errors({ ...base, recordedTime: '' })).toEqual([msg.required('Recorded Time')]);
  });

  it('builds the API body and reads a saved order back', () => {
    const body = toLabOrderBody({ ...base, entries: [a1c, other] });
    expect(body.appointment).toBeNull();
    expect(body.tests).toEqual([
      { test_name: 'Hemoglobin A1c', test_description: 'Glycated hemoglobin', icd_codes: ['u-e11'] },
      { test_name: 'Celiac Panel', test_description: 'tTG-IgA', icd_codes: ['u-e11'] },
    ]);

    const saved: LabOrder = {
      uuid: 'o1', name: 'Annual Labs', appointmentUuid: '', orderedBy: 'Amara', instructions: 'Fasting.',
      recordedDate: '2026-01-10', recordedTime: '09:30',
      tests: body.tests.map((t, i) => ({
        uuid: `t${i}`, name: t.test_name, description: t.test_description, lab: '', report: null,
        icds: [{ uuid: 'u-e11', code: 'E11.9', description: 'Type 2 diabetes' }],
      })),
    };
    expect(fromLabOrder(saved).entries.map((e) => e.testKey)).toEqual(['a1c', OTHER_LAB_TEST]);
  });
});
