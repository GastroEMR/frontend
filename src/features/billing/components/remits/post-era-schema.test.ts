import { describe, expect, it } from 'vitest';
import { msg } from '../../../../lib/field-schemas';
import type { ClaimPatientPolicy, RemitClaim } from '../../../../sdk/schemas';
import { emptyPostEra, hasPatientShare, postEraSchema, postEraTotals, secondaryGap, toRemitClaimPost, WRITE_OFF_REASON } from './post-era-schema';

const rc = {
  lines: [{
    charge: '500.00', allowed: '60.00', paid: '45.00',
    adjustments: [{ group: 'CO', code: '45', amount: '440.00' }, { group: 'PR', code: '2', amount: '15.00' }],
  }],
  claim_adjustments: [],
} as unknown as RemitClaim;

describe('hasPatientShare', () => {
  const claimOf = (paid: string, adjustments: { group: string; code?: string; amount: string }[]) =>
    ({ lines: [{ charge: '1500.00', allowed: '1500.00', paid, adjustments }], claim_adjustments: [] }) as unknown as RemitClaim;

  it('is false when the payer paid it all, or only wrote the rest off, so nothing is left to settle', () => {
    expect(hasPatientShare(claimOf('1500.00', []))).toBe(false);
    expect(hasPatientShare(claimOf('1200.00', [{ group: 'CO', amount: '300.00' }]))).toBe(false);
  });

  it('is true when the ERA leaves a patient share', () => {
    expect(hasPatientShare(claimOf('1000.00', [{ group: 'PR', amount: '500.00' }]))).toBe(true);
  });

  it('counts a CO-197 (no authorization) only when it can go on to a secondary', () => {
    const noAuth = claimOf('0.00', [{ group: 'CO', code: '197', amount: '1500.00' }]);
    expect(hasPatientShare(noAuth)).toBe(false);
    expect(hasPatientShare(noAuth, true)).toBe(true);
  });
});

describe('postEraTotals', () => {
  it('bills PR to the patient and leaves nothing on the claim', () => {
    expect(postEraTotals(rc, 'bill')).toEqual({ charge: 500, allowed: 60, paid: 45, writeOff: 440, patientResponsibility: 15, toSecondary: 15, balance: 0 });
  });

  it('sends PR and a CO-197 denial to the secondary, keeping the contractual write-off', () => {
    const denied = { ...rc, lines: [{ ...rc.lines[0], adjustments: [...rc.lines[0].adjustments, { group: 'CO', code: '197', amount: '40.00' }] }] } as RemitClaim;
    expect(postEraTotals(denied, 'secondary')).toMatchObject({ writeOff: 440, toSecondary: 55 });
    expect(postEraTotals(denied, 'bill')).toMatchObject({ writeOff: 480, patientResponsibility: 15 });
  });

  it('moves PR into the write-off when written off', () => {
    expect(postEraTotals(rc, 'write_off')).toMatchObject({ writeOff: 455, patientResponsibility: 0, balance: 0 });
  });
});

describe('postEraSchema', () => {
  it('asks why the patient responsibility is written off', () => {
    const result = postEraSchema.safeParse({ patientResponsibility: 'write_off', note: ' ' });
    expect(result.success ? [] : result.error.issues.map((issue) => issue.message)).toEqual([msg.required(WRITE_OFF_REASON)]);
  });

  it('needs no reason to bill the patient', () => {
    expect(postEraSchema.safeParse({ patientResponsibility: 'bill', note: '' }).success).toBe(true);
  });
});

describe('emptyPostEra', () => {
  it('sends the balance to a secondary on file by default, else bills the patient', () => {
    expect(emptyPostEra(true).patientResponsibility).toBe('secondary');
    expect(emptyPostEra().patientResponsibility).toBe('bill');
    expect(postEraSchema.safeParse(emptyPostEra(true)).success).toBe(true);
  });
});

describe('secondaryGap', () => {
  const policy = (over: Partial<ClaimPatientPolicy>) => ({
    coverage_order: 'SECONDARY', payer_name: 'Aetna', effective_start: null, effective_end: null, ...over,
  }) as ClaimPatientPolicy;
  const dos = '2026-11-28';

  it('is clear when a secondary with a payer is in force on the DOS', () => {
    expect(secondaryGap([policy({})], dos)).toBeUndefined();
    expect(secondaryGap([policy({ effective_start: '2026-11-28', effective_end: '2026-11-28' })], dos)).toBeUndefined();
  });

  it('says why otherwise: none on file, no payer, starts after or ended before the DOS', () => {
    expect(secondaryGap([policy({ coverage_order: 'PRIMARY' })], dos)).toMatch(/^No secondary insurance on file/);
    expect(secondaryGap([policy({ payer_name: '' })], dos)).toMatch(/no payer selected/);
    expect(secondaryGap([policy({ effective_start: '2026-12-01' })], dos)).toMatch(/starts 12-01-2026, after the service date 11-28-2026/);
    expect(secondaryGap([policy({ effective_end: '2026-11-01' })], dos)).toMatch(/ended 11-01-2026, before the service date 11-28-2026/);
  });
});

describe('toRemitClaimPost', () => {
  const bill = { patientResponsibility: 'bill', note: '' } as const;

  it('leaves use_credit out when the biller was not asked, so the visit copay pays the share', () => {
    expect(toRemitClaimPost(bill)).not.toHaveProperty('use_credit');
  });

  it("sends the credit prompt's answer, yes or no", () => {
    expect(toRemitClaimPost(bill, true)).toMatchObject({ use_credit: true });
    expect(toRemitClaimPost(bill, false)).toMatchObject({ use_credit: false });
  });

  it('never sends use_credit unless the patient is billed', () => {
    expect(toRemitClaimPost({ patientResponsibility: 'write_off', note: 'Hardship' }, true)).not.toHaveProperty('use_credit');
  });
});
