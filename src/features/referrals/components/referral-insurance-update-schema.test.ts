import { describe, expect, it } from 'vitest';
import { msg } from '../../../lib/field-schemas';
import { insuranceUpdateSchema, updateRows, type InsuranceUpdateValues } from './referral-insurance-update-schema';

const fax = { insurer: 'Coverage', payerId: '', memberId: 'TEST-MEMBER- 10025', groupNumber: 'YEST-GROUP-5001' };
const values: InsuranceUpdateValues = {
  insurer: 'pay-1', insurerName: 'Centene', insurerPayerId: '68069', insurerPayerType: 'Medicaid',
  otherPayerId: '', otherPayerName: '', memberId: 'TEST-MEMBER-10025', groupNumber: 'yest-group-5001',
};

describe('update insurance', () => {
  it('sets what the fax said beside the update, and marks what changed', () => {
    expect(updateRows(fax, values)).toEqual([
      { label: 'Insurance Name', fax: 'Coverage', next: 'Centene', changes: true },
      { label: 'Insurance ID', fax: '', next: '68069', changes: true },
      { label: 'Member ID', fax: 'TEST-MEMBER- 10025', next: 'TEST-MEMBER-10025', changes: true },
      // Case alone is not a change.
      { label: 'Group Number', fax: 'YEST-GROUP-5001', next: 'yest-group-5001', changes: false },
    ]);
  });

  it('reads an "Other" payer from what was typed', () => {
    const other = { ...values, insurer: 'other', otherPayerName: 'Coverage', otherPayerId: '' };
    expect(updateRows(fax, other).slice(0, 2).map((row) => row.changes)).toEqual([false, false]);
  });

  it('needs a payer and a Member ID, as the Process form does', () => {
    const issues = (next: InsuranceUpdateValues) => {
      const result = insuranceUpdateSchema.safeParse(next);
      return result.success ? [] : result.error.issues.map((issue) => [issue.path[0], issue.message]);
    };
    expect(issues(values)).toEqual([]);
    expect(issues({ ...values, insurer: '', memberId: '' })).toEqual([
      ['insurer', msg.select('Insurance Name')],
      ['memberId', msg.required('Member ID')],
    ]);
    expect(issues({ ...values, insurer: 'other' })).toEqual([
      ['otherPayerId', msg.required('Insurance ID')],
      ['otherPayerName', msg.required('Other Insurance Name')],
    ]);
  });
});
