import { z } from 'zod';
import type { AutoCompleteOption } from '../../../../components/common';
import { isNotFuture, msg, required, requiredDate, requiredTime } from '../../../../lib/field-schemas';
import { LAB_TEST_OPTIONS, OTHER_LAB_TEST } from '../../constants/patient-chart-constants';
import type { LabOrderBody } from '../../hooks/use-patient-lab-orders';
import type { LabOrder } from '../../types';

const entrySchema = z.object({
  /** A `LAB_TEST_OPTIONS` id, or `OTHER_LAB_TEST` when the user types the test. */
  testKey: z.string(),
  testName: z.string(),
  testDescription: z.string().max(1000, msg.maxLength('Test Description', 1000)),
  /** ICD-10 rows picked from the coding master, kept whole so the chips stay labelled. */
  icds: z.array(z.object({ key: z.string(), value: z.string(), chip: z.string().optional(), favorite: z.boolean().optional() })),
});

export type LabOrderEntry = z.infer<typeof entrySchema>;

export const emptyLabOrderEntry = (): LabOrderEntry => ({ testKey: '', testName: '', testDescription: '', icds: [] });

/** Picking a listed test copies its name and description; "Other" clears them for typing. */
export const pickLabTest = (entry: LabOrderEntry, testKey: string): LabOrderEntry => {
  const listed = LAB_TEST_OPTIONS.find((t) => t.id === testKey);
  return { ...entry, testKey, testName: listed?.name ?? '', testDescription: listed?.description ?? '' };
};

/** Each entry has a test (typed, for Other) and an ICD code, and no test is ordered twice. */
const entriesSchema = z
  .array(entrySchema)
  .min(1, msg.required('Test'))
  .superRefine((entries, ctx) => {
    const seen = new Set<string>();
    entries.forEach((entry, i) => {
      const other = entry.testKey === OTHER_LAB_TEST;
      const name = entry.testName.trim().toLowerCase();
      if (!entry.testKey) ctx.addIssue({ code: 'custom', path: [i, 'testKey'], message: msg.select('Test') });
      else if (other && !name) ctx.addIssue({ code: 'custom', path: [i, 'testName'], message: msg.required('Test Name') });
      else if (other && name.length > 255) ctx.addIssue({ code: 'custom', path: [i, 'testName'], message: msg.maxLength('Test Name', 255) });
      else if (seen.has(name))
        ctx.addIssue({ code: 'custom', path: [i, other ? 'testName' : 'testKey'], message: 'This test is already on the order.' });
      if (name) seen.add(name);
      if (entry.icds.length === 0) ctx.addIssue({ code: 'custom', path: [i, 'icds'], message: msg.selectOne });
    });
  });

export const labOrderFormSchema = z.object({
  name: required('Lab Order Name').max(100, msg.maxLength('Lab Order Name', 100)),
  appointmentId: z.string(),
  entries: entriesSchema,
  instructions: required('Instructions').max(500, msg.maxLength('Instructions', 500)),
  recordedDate: requiredDate('Recorded Date').refine(isNotFuture, msg.notFuture('Recorded Date')),
  recordedTime: requiredTime('Recorded Time'),
});

export type LabOrderFormValues = z.infer<typeof labOrderFormSchema>;

/** The form as the API's create / update body. */
export const toLabOrderBody = (values: LabOrderFormValues): LabOrderBody => ({
  name: values.name.trim(),
  appointment: values.appointmentId || null,
  instructions: values.instructions.trim(),
  recorded_on: values.recordedDate,
  recorded_time: values.recordedTime,
  tests: values.entries.map((entry) => ({
    test_name: entry.testName.trim(),
    test_description: entry.testDescription.trim(),
    icd_codes: entry.icds.map((icd) => icd.key),
  })),
});

export const icdOption = (icd: LabOrder['tests'][number]['icds'][number]): AutoCompleteOption => ({
  key: icd.uuid,
  value: `${icd.code} — ${icd.description}`,
  chip: icd.code,
});

/** A saved order back into the form, for Edit. A test not on the list comes back as Other. */
export const fromLabOrder = (order: LabOrder): LabOrderFormValues => ({
  name: order.name,
  appointmentId: order.appointmentUuid,
  instructions: order.instructions,
  recordedDate: order.recordedDate,
  recordedTime: order.recordedTime,
  entries: order.tests.map((test) => ({
    testKey: LAB_TEST_OPTIONS.find((t) => t.name === test.name)?.id ?? OTHER_LAB_TEST,
    testName: test.name,
    testDescription: test.description,
    icds: test.icds.map(icdOption),
  })),
});
