import { describe, expect, it } from 'vitest';
import dayjs from '../../../../lib/dayjs';
import type { ImagingOrder } from '../../hooks/use-patient-imaging-orders';
import { emptyImagingResult, imagingResultDocumentName, toImagingResultBody } from './imaging-result-form-schema';

const order = { uuid: 'o1', modality: 'CT Scan', bodyPart: 'Abdomen', notes: 'With contrast.' } as ImagingOrder;

describe('imaging result', () => {
  it('prefills from the order and attaches to it, appending the note', () => {
    const values = { ...emptyImagingResult(order), note: 'Normal.' };
    expect(values.mode).toBe('order');
    expect(toImagingResultBody(values, 'd1', order)).toEqual({
      modality: 'CT Scan', body_part: 'Abdomen', result: 'd1', notes: 'With contrast.\n\nResult note: Normal.',
    });
  });

  it('files a completed study when there is no order', () => {
    const values = { ...emptyImagingResult(), modality: 'MRI', bodyPart: 'Brain', reviewerUuid: 'p1' };
    expect(values.mode).toBe('none');
    expect(toImagingResultBody(values, 'd1')).toEqual({
      modality: 'MRI', body_part: 'Brain', result: 'd1', status: 'Completed', provider: 'p1', notes: '',
    });
  });

  it('names the document with the recorded time, or now', () => {
    const values = { ...emptyImagingResult(order), recordedDate: '2026-10-01', recordedTime: '09:30' };
    expect(imagingResultDocumentName(values)).toBe('CT Scan Result 2026-10-01 09:30 - Abdomen');
    expect(imagingResultDocumentName(emptyImagingResult(order), dayjs('2026-10-02T08:00:05'))).toBe('CT Scan Result 2026-10-02 08:00:05 - Abdomen');
  });
});
