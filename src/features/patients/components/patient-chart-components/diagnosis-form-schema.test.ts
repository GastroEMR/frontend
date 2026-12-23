import { describe, expect, it } from 'vitest';
import { msg } from '../../../../lib/field-schemas';
import {
  ACTIVE_RESOLVE_DATE,
  diagnosisFormSchema,
  HISTORICAL_RESOLVE_DATE,
} from './diagnosis-form-schema';

const base = { icdUuid: 'x', type: 'Acute', status: 'Active', onsetDate: '2025-10-10', resolveDate: '', note: '' };
const firstError = (values: object) => diagnosisFormSchema.safeParse(values).error?.issues[0]?.message;

describe('diagnosisFormSchema', () => {
  it('requires the diagnosis, type, status and onset date', () => {
    expect(firstError({ ...base, icdUuid: '' })).toBe(msg.required('Diagnosis'));
    expect(firstError({ ...base, type: '' })).toBe(msg.required('Type'));
    expect(firstError({ ...base, status: '' })).toBe(msg.required('Status'));
    expect(firstError({ ...base, onsetDate: '' })).toBe(msg.required('Onset Date'));
  });

  it('ties resolve date to status', () => {
    expect(firstError({ ...base, resolveDate: '2025-12-23' })).toBe(ACTIVE_RESOLVE_DATE);
    expect(firstError({ ...base, status: 'Historical' })).toBe(HISTORICAL_RESOLVE_DATE);
    expect(diagnosisFormSchema.safeParse({ ...base, status: 'Historical', resolveDate: '2025-12-23' }).success).toBe(true);
  });

  it('requires the resolve date to be later than the onset', () => {
    for (const resolveDate of ['2025-10-10', '2025-10-01']) {
      expect(firstError({ ...base, status: 'Historical', resolveDate })).toBe(
        msg.after('Resolve Date', 'Onset Date'),
      );
    }
    expect(diagnosisFormSchema.safeParse({
      ...base,
      status: 'Historical',
      resolveDate: '2025-10-11',
    }).success).toBe(true);
  });
});
