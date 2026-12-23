import { z } from 'zod';
import dayjs from '../../../../lib/dayjs';
import { documentUploadSchema } from '../../../../components/common';
import { isNotFuture, msg, optionalDate, optionalTime, required, requiredSelect } from '../../../../lib/field-schemas';
import type { ImagingOrder, ImagingOrderBody } from '../../hooks/use-patient-imaging-orders';

export const imagingResultFormSchema = z.object({
  /** Attach to the order it was opened from, or file a new completed study with none. */
  mode: z.enum(['order', 'none']),
  reviewerUuid: z.string(),
  recordedDate: optionalDate('Recorded Date').refine((value) => !value || isNotFuture(value), msg.notFuture('Recorded Date')),
  recordedTime: optionalTime('Recorded Time'),
  modality: requiredSelect('Imaging Type'),
  bodyPart: required('Imaging Name').max(200, msg.maxLength('Imaging Name', 200)),
  // Same rules as any chart document: the file is filed as one.
  file: documentUploadSchema.shape.file,
  note: z.string().max(1000, msg.maxLength('Note', 1000)),
});

export type ImagingResultFormValues = z.infer<typeof imagingResultFormSchema>;

export const emptyImagingResult = (order?: ImagingOrder): ImagingResultFormValues => ({
  mode: order ? 'order' : 'none',
  reviewerUuid: '',
  recordedDate: '',
  recordedTime: '',
  modality: order?.modality ?? '',
  bodyPart: order?.bodyPart ?? '',
  file: null,
  note: '',
});

/** The chart document's name: unique per chart, so it carries when the result was recorded (or now). */
export const imagingResultDocumentName = (values: ImagingResultFormValues, now = dayjs()) => {
  const stamp = values.recordedDate
    ? `${values.recordedDate}${values.recordedTime ? ` ${values.recordedTime}` : ''}`
    : now.format('YYYY-MM-DD HH:mm:ss');
  return `${values.modality} Result ${stamp} - ${values.bodyPart.trim()}`.slice(0, 255);
};

/**
 * The imaging-order write that files the uploaded document as the result: a PATCH of the
 * order (the note appended to its notes), or a new completed study when there is none.
 */
export const toImagingResultBody = (values: ImagingResultFormValues, documentUuid: string, order?: ImagingOrder): ImagingOrderBody => {
  const note = values.note.trim();
  const base = { modality: values.modality, body_part: values.bodyPart.trim(), result: documentUuid };
  if (values.mode === 'order' && order) {
    return { ...base, ...(note && { notes: [order.notes, `Result note: ${note}`].filter(Boolean).join('\n\n') }) };
  }
  // ponytail: reviewer stands in as the provider — imaging orders have no reviewer field yet.
  return { ...base, status: 'Completed', provider: values.reviewerUuid || null, notes: note };
};
