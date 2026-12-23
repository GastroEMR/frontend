import { describe, expect, it } from 'vitest';
import type { RemitClaim, RemitDetail } from '../../../../sdk/schemas';
import { claimTotals, inTab, maskAccount, remitSummary } from './remit-summary';

const claim = (over: Partial<RemitClaim> = {}): RemitClaim => ({
  uuid: 'rc', claim: { uuid: 'c', claim_number: 'CLM-1', patient_name: 'P', status: 'accepted' }, match_method: 'pcn',
  pcn: '', payer_icn: '', status_code: '1', patient_name: '', member_id: '', service_date: null,
  total_charge: '1200.00', total_paid: '945.00', remark_codes: [], posted_at: null, needs_review: false, review_reason: '',
  patient_responsibility: '15.00', claim_adjustments: [],
  lines: [{
    charge_id: 'x', proc_code: '45378', modifiers: [], units: '1', service_date: null, charge: '1200.00', allowed: '960.00',
    paid: '945.00', claim_line: 'l', adjustments: [
      { group: 'CO', code: '45', amount: '240.00' }, { group: 'PR', code: '2', amount: '10.00' }, { group: 'PR', code: '3', amount: '5.00' },
    ],
  }],
  ...over,
} as RemitClaim);

describe('remit summary', () => {
  it('splits a paid claim into write-off and patient share', () => {
    expect(claimTotals(claim())).toEqual({ charge: 1200, allowed: 960, paid: 945, adjusted: 240, patient: 15, denied: 0 });
  });

  it('keeps a denial apart from the write-off', () => {
    const denied = claim({ status_code: '4', total_paid: '0.00', lines: [{ ...claim().lines[0], paid: '0.00', adjustments: [{ group: 'CO', code: '50', amount: '842.00' }] }] });
    expect(claimTotals(denied)).toMatchObject({ adjusted: 0, denied: 842 });
    expect(inTab(denied, 'denied')).toBe(true);
  });

  it('balances the check against its claims', () => {
    const remit = { paid_amount: '1610.00', claims: [claim(), claim({ uuid: 'b', total_paid: '665.00', posted_at: '2026-10-30' })] } as unknown as RemitDetail;
    expect(remitSummary(remit)).toMatchObject({ paid: 1610, offBy: 0, posted: 1, count: 2 });
    expect(remitSummary({ ...remit, paid_amount: '1600.00' }).offBy).toBe(-10);
  });

  it('counts only flagged claims as needing review — an unmatched claim marked reviewed drops out', () => {
    const flagged = claim({ uuid: 'f', claim: null, needs_review: true, review_reason: 'No matching claim.' });
    const reviewed = claim({ uuid: 'r', claim: null, needs_review: false, posted_at: '2026-11-20' });
    const remit = { paid_amount: '0.00', claims: [claim({ posted_at: '2026-11-20' }), flagged] } as unknown as RemitDetail;
    expect(remitSummary(remit).review).toBe(1);
    expect(inTab(flagged, 'review')).toBe(true);
    expect(remitSummary({ ...remit, claims: [remit.claims[0], reviewed] }).review).toBe(0);
    expect(inTab(reviewed, 'review')).toBe(false);
  });

  it('masks an account number to its last four', () => {
    expect(maskAccount('700000000')).toBe('•••• 0000');
    expect(maskAccount('')).toBe('');
  });
});
