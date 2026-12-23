import { describe, expect, it } from 'vitest';
import { msg } from '../../../../lib/field-schemas';
import {
  emptyImagingOrder,
  emptyNonVisitOrder,
  imagingOrderSchema,
  imagingOrderValues,
  nonVisitOrderSchema,
  toImagingOrderBody,
} from './order-form-schemas';

const messages = (result: { error?: { issues: { message: string }[] } }) => result.error?.issues.map((i) => i.message) ?? [];

describe('imagingOrderSchema', () => {
  it('requires the modality and body part, nothing else', () => {
    expect(messages(imagingOrderSchema.safeParse(emptyImagingOrder()))).toEqual([msg.select('Modality'), msg.required('Body Part / Region')]);
    expect(imagingOrderSchema.safeParse({ ...emptyImagingOrder(), modality: 'CT Scan', bodyPart: 'Abdomen' }).success).toBe(true);
  });

  it('round-trips a saved order through Edit into the API body, with every indication', () => {
    const values = imagingOrderValues({
      uuid: 'o1', modality: 'X-Ray', bodyPart: 'Abdomen, 2 views', priority: 'STAT', facility: 'Dakota Imaging Center',
      indications: [{ uuid: 'i1', code: 'R10.9', description: 'Abdominal pain' }, { uuid: 'i2', code: 'R11.0', description: 'Nausea' }],
      providerUuid: '', orderedBy: '', orderedOn: '2026-10-22', status: 'Ordered', notes: '',
    });
    expect(toImagingOrderBody(values)).toEqual({
      modality: 'X-Ray', body_part: 'Abdomen, 2 views', priority: 'STAT', facility: 'Dakota Imaging Center',
      indications: ['i1', 'i2'], provider: null, notes: '',
    });
  });
});

describe('nonVisitOrderSchema', () => {
  it('requires the order type and description', () => {
    expect(messages(nonVisitOrderSchema.safeParse(emptyNonVisitOrder()))).toEqual([msg.select('Order Type'), msg.required('Description')]);
    expect(nonVisitOrderSchema.safeParse({ ...emptyNonVisitOrder(), orderType: 'Telephone Order', description: 'Hold dose.' }).success).toBe(true);
  });
});
