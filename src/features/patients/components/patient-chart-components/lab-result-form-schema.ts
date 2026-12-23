import { z } from 'zod';
import dayjs from '../../../../lib/dayjs';
import { documentUploadSchema } from '../../../../components/common';
import { isNotFuture, msg, requiredDate, requiredTime } from '../../../../lib/field-schemas';
import type { LabResultUpload } from '../../hooks/use-patient-lab-results';

export const labResultFormSchema = z
  .object({
    /** Associate with an existing lab order, or upload with none. */
    mode: z.enum(['order', 'none']),
    labOrderUuid: z.string(),
    reviewerUuid: z.string(),
    recordedDate: requiredDate('Recorded Date').refine(isNotFuture, msg.notFuture('Recorded Date')),
    recordedTime: requiredTime('Recorded Time'),
    labName: z.string().max(255, msg.maxLength('Lab Name', 255)),
    // Same rules as any chart document: the file is filed as one.
    file: documentUploadSchema.shape.file,
    note: z.string().max(1000, msg.maxLength('Note', 1000)),
  })
  .superRefine((values, ctx) => {
    if (values.mode === 'order' && !values.labOrderUuid) {
      ctx.addIssue({ code: 'custom', path: ['labOrderUuid'], message: msg.select('Existing Lab Order') });
    }
  });

export type LabResultFormValues = z.infer<typeof labResultFormSchema>;

export const emptyLabResult = (labOrderUuid: string, labName: string): LabResultFormValues => ({
  mode: 'order',
  labOrderUuid,
  reviewerUuid: '',
  recordedDate: dayjs().format('YYYY-MM-DD'),
  recordedTime: dayjs().format('HH:mm'),
  labName,
  file: null,
  note: '',
});

export const toLabResultUpload = (values: LabResultFormValues): LabResultUpload => ({
  labOrderUuid: values.mode === 'order' ? values.labOrderUuid : '',
  reviewerUuid: values.reviewerUuid,
  recordedOn: values.recordedDate,
  recordedTime: values.recordedTime,
  labName: values.labName,
  note: values.note.trim(),
  // The schema has already refused a null file.
  file: values.file!.file,
});
