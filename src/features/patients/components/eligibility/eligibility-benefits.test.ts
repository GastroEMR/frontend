import { describe, expect, it } from 'vitest';
import { ApiError } from '../../../../api/client';
import type { EligibilityBenefit } from '../../../../sdk/schemas';
import { codeLabel, eligibilityErrorMessage, groupBenefits, moneyOrNA, type BenefitRow } from './eligibility-benefits';
import { formatMoney } from '../../../../lib/formatters';

/** One stored benefit, as `GET eligibility-check/` returns it. */
const b = (
  service_code: string, service_label: string, kind: string, network: string, level: string, period: string,
  extra: Partial<Pick<EligibilityBenefit, 'amount' | 'percent' | 'quantity' | 'notes'>> = {},
): EligibilityBenefit => ({
  service_code, service_label, kind, kind_label: '', network, level, period,
  amount: null, percent: null, quantity: null, insurance_type: '', notes: '', ...extra,
});

const PLAN = 'Health Benefit Plan Coverage';
const OFFICE = 'Professional (Physician) Visit - Office';

/** Rows of Claim.MD's sample reply (`backend/third_party_integration/claimmd/fixtures/eligdata.json`), in its order. */
const SAMPLE: EligibilityBenefit[] = [
  b('30', PLAN, '1', '', '', '', { notes: 'FUNDING TYPE = FULLY INSURED' }),
  b('30', PLAN, 'C', 'W', 'FAM', '24', { amount: '0.00' }),
  b('30', PLAN, 'C', 'W', 'IND', '24', { amount: '0.00' }),
  b('30', PLAN, 'C', 'Y', 'IND', '29', { amount: '0.00' }),
  b('30', PLAN, 'C', 'N', 'IND', '29', { amount: '1500.00' }),
  b('30', PLAN, 'G', 'Y', 'FAM', '29', { amount: '99999.00' }),
  b('30', PLAN, 'G', 'Y', 'IND', '29', { amount: '99999.00' }),
  b('30', PLAN, 'G', 'N', 'IND', '23', { amount: '4500.00' }),
  b('30', PLAN, 'C', 'N', 'IND', '23', { amount: '1500.00' }),
  b('30', PLAN, 'C', 'N', 'FAM', '29', { amount: '3000.00' }),
  b('30', PLAN, 'G', 'N', 'IND', '29', { amount: '4500.00' }),
  b('98', OFFICE, '1', 'W', '', ''),
  b('98', OFFICE, 'A', 'Y', 'IND', '27', { percent: '0.00' }),
  b('98', OFFICE, 'A', 'N', 'IND', '27', { percent: '50.00' }),
  b('UC', 'Urgent Care', 'B', 'Y', 'IND', '27', { amount: '35.00' }),
  b('98', OFFICE, 'B', 'N', 'IND', '27', { amount: '0.00' }),
  b('98', OFFICE, 'B', 'Y', 'IND', '27', { amount: '15.00' }),
  b('33', 'Chiropractic', 'F', 'W', 'IND', '23', { amount: '999999.99', quantity: '30.00' }),
  b('88', 'Pharmacy', 'U', '', '', ''),
];

const pick = (rows: BenefitRow[], code: string, period: string) =>
  rows.filter((row) => row.service.endsWith(`(${code})`) && row.period === period).map((row) => row.value);

describe('groupBenefits', () => {
  it('reads the in-network individual copay for an office visit', () => {
    const { copay } = groupBenefits(SAMPLE, { network: 'in', level: 'IND' });
    expect(pick(copay, '98', 'Per visit')).toEqual(['$15.00']);
    expect(copay.map((row) => row.service)).toEqual([`${OFFICE} (98)`, 'Urgent Care (UC)']);
  });

  it('reads the out-of-network deductible left, with the rows for both networks, and no family rows', () => {
    const { deductible } = groupBenefits(SAMPLE, { network: 'out', level: 'IND' });
    expect(pick(deductible, '30', 'Remaining')).toEqual(['$1,500.00']);
    // Sorted total → met → left; the `W` year-to-date row counts for the out side too.
    expect(deductible.map((row) => [row.period, row.network, row.level])).toEqual([
      ['Calendar year', 'Out', 'Individual'],
      ['Year to date', 'In & Out', 'Individual'],
      ['Remaining', 'Out', 'Individual'],
    ]);
  });

  it('shows the in-network 99999 out-of-pocket as no limit, the out-of-network one as dollars', () => {
    expect(pick(groupBenefits(SAMPLE, { network: 'in', level: 'IND' }).oop, '30', 'Remaining')).toEqual(['No limit']);
    expect(pick(groupBenefits(SAMPLE, { network: 'out', level: 'IND' }).oop, '30', 'Remaining')).toEqual(['$4,500.00']);
    expect(pick(groupBenefits(SAMPLE, { network: 'in', level: 'FAM' }).oop, '30', 'Remaining')).toEqual(['No limit']);
  });

  it('shows coinsurance as a percent per side', () => {
    expect(pick(groupBenefits(SAMPLE, { network: 'out', level: 'IND' }).coinsurance, '98', 'Per visit')).toEqual(['50%']);
    expect(pick(groupBenefits(SAMPLE, { network: 'in', level: 'IND' }).coinsurance, '98', 'Per visit')).toEqual(['0%']);
  });

  it('keeps the family level apart and puts coverage, limitation and contact rows in other', () => {
    const family = groupBenefits(SAMPLE, { network: 'out', level: 'FAM' });
    expect(family.deductible.map((row) => [row.period, row.value])).toEqual([['Year to date', '$0.00'], ['Remaining', '$3,000.00']]);
    expect(family.copay).toEqual([]);
    const all = groupBenefits(SAMPLE);
    expect(Object.values(all).flat()).toHaveLength(SAMPLE.length);
    expect(all.other.map((row) => row.service)).toEqual([
      'Chiropractic (33)', `${PLAN} (30)`, 'Pharmacy (88)', `${OFFICE} (98)`,
    ]);
  });
});

describe('eligibilityErrorMessage', () => {
  it('says what the desk can do about each refusal', () => {
    expect(eligibilityErrorMessage(new ApiError(504, { code: 'PAYER_TIMEOUT', detail: 'x' }))).toBe(
      'The payer did not answer in time. Try again.',
    );
    expect(eligibilityErrorMessage(new ApiError(504, '<html>'))).toBe('The payer did not answer in time. Try again.');
    const noPayer = 'Pick the insurance from the payer list (not Other) before checking eligibility.';
    expect(eligibilityErrorMessage(new ApiError(400, { code: 'NO_PAYER', detail: noPayer }))).toBe(noPayer);
    expect(eligibilityErrorMessage(new ApiError(400, { code: 'PRACTICE_NOT_READY', detail: 'Add the Clinic tax ID.' }))).toBe(
      'Add the Clinic tax ID.',
    );
    expect(eligibilityErrorMessage(new ApiError(400, { provider: ['The provider has no valid NPI.'] }))).toBe(
      'The provider has no valid NPI.',
    );
    expect(eligibilityErrorMessage(new ApiError(503, { code: 'CLAIMMD_NOT_CONFIGURED', detail: 'Claim.MD is not set up.' }))).toBe(
      'Claim.MD is not set up.',
    );
  });
});

describe('report labels', () => {
  it('title-cases a code and keeps blank blank', () => {
    expect(codeLabel('PRIMARY')).toBe('Primary');
    expect(codeLabel('')).toBe('');
  });

  it('reads a missing figure as N/A', () => {
    expect(moneyOrNA(null)).toBe('N/A');
    expect(moneyOrNA('1500.00')).toBe(formatMoney(1500, { symbol: true }));
  });
});
