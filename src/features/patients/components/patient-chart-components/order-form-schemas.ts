import { z } from 'zod';
import { msg, required, requiredSelect, text } from '../../../../lib/field-schemas';
import type { ImagingOrder, ImagingOrderBody } from '../../hooks/use-patient-imaging-orders';
import type { NonVisitOrder, NonVisitOrderBody } from '../../hooks/use-patient-non-visit-orders';
import { icdOption } from './lab-order-form-schema';

export const imagingOrderSchema = z.object({
  modality: requiredSelect('Modality'),
  bodyPart: required('Body Part / Region').max(200, msg.maxLength('Body Part / Region', 200)),
  priority: z.enum(['Routine', 'STAT']),
  facility: z.string(),
  /** ICD-10 rows picked from the coding master, kept whole so the chips stay labelled; any number. */
  indications: z.array(z.object({ key: z.string(), value: z.string(), chip: z.string().optional(), favorite: z.boolean().optional() })),
  providerUuid: z.string(),
  notes: text('Notes', 1000),
});

export type ImagingOrderFormValues = z.infer<typeof imagingOrderSchema>;

export const emptyImagingOrder = (): ImagingOrderFormValues => ({
  modality: '', bodyPart: '', priority: 'Routine', facility: '', indications: [], providerUuid: '', notes: '',
});

/** A saved order back into the form, for Edit. */
export const imagingOrderValues = (order: ImagingOrder): ImagingOrderFormValues => ({
  modality: order.modality,
  bodyPart: order.bodyPart,
  priority: order.priority === 'STAT' ? 'STAT' : 'Routine',
  facility: order.facility,
  indications: order.indications.map(icdOption),
  providerUuid: order.providerUuid,
  notes: order.notes,
});

export const toImagingOrderBody = (values: ImagingOrderFormValues): ImagingOrderBody => ({
  modality: values.modality,
  body_part: values.bodyPart.trim(),
  priority: values.priority,
  facility: values.facility,
  indications: values.indications.map((icd) => icd.key),
  provider: values.providerUuid || null,
  notes: values.notes.trim(),
});

export const nonVisitOrderSchema = z.object({
  orderType: requiredSelect('Order Type'),
  providerUuid: z.string(),
  description: required('Description').max(1000, msg.maxLength('Description', 1000)),
});

export type NonVisitOrderFormValues = z.infer<typeof nonVisitOrderSchema>;

export const emptyNonVisitOrder = (): NonVisitOrderFormValues => ({ orderType: '', providerUuid: '', description: '' });

/** A saved order back into the form, for Edit. */
export const nonVisitOrderValues = (order: NonVisitOrder): NonVisitOrderFormValues => ({
  orderType: order.type,
  providerUuid: order.providerUuid,
  description: order.note,
});

export const toNonVisitOrderBody = (values: NonVisitOrderFormValues): NonVisitOrderBody => ({
  order_type: values.orderType,
  description: values.description.trim(),
  provider: values.providerUuid || null,
});
