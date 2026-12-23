import { describe, expect, it } from 'vitest';
import { SAMPLE_COVERAGE } from '../data/coverage-run-data';
import { amountOf, coverageLock, coverageStatus, EMPTY_COVERAGE_STATE, HAS_COVERAGE_RUN, shareOf, type CoverageState } from './use-coverage-run';

const visit = (id: string) => SAMPLE_COVERAGE.find((row) => row.id === id)!;
const state = (part: Partial<CoverageState> = {}): CoverageState => ({ ...EMPTY_COVERAGE_STATE, ...part });
const typed = (deductible: string, coinsurance: string, copay: string) => state({ figures: { maya: { deductible, coinsurance, copay } } });

describe('insurance and estimate agent design', () => {
  it('is not there without the dummy data', () => {
    expect(HAS_COVERAGE_RUN).toBe(false);
  });

  // The figures the backend's estimate_breakdown() gave for the same payer answers (docs/ai-agents/05, section 8).
  it.each([
    [{ deductible: 0, coinsurance: 20, copay: 50, yearlyMax: 4200 }, 1800, 410],
    [{ deductible: 0, coinsurance: 20, copay: 50, yearlyMax: 250 }, 1800, 250],
    [{ deductible: 0, coinsurance: 20, copay: 50, yearlyMax: 0 }, 1800, 0],
    [{ deductible: 3000, coinsurance: 20, copay: 50, yearlyMax: 8000 }, 1800, 1800],
    [{ deductible: 0, coinsurance: 20, copay: 0, yearlyMax: null }, 2000, 400],
  ])('prices %o', (benefits, price, owes) => {
    expect(shareOf(price, benefits).owes).toBe(owes);
  });

  it('shows both amounts when the visit can be billed two ways, and adds the item paid directly', () => {
    expect(amountOf(visit('daniel'), state())).toBe('$414 to $432');
    expect(amountOf(visit('rosa'), state())).toBe('$85');
  });

  it('never shows an amount it does not know', () => {
    for (const id of ['maya', 'victor', 'clara', 'walter', 'samuel', 'sofia']) {
      expect(amountOf(visit(id), state())).toBe('');
      expect(coverageStatus(visit(id), state())).toBe(id === 'walter' ? 'waiting' : 'person');
    }
  });

  it('unlocks once every missing figure is typed in, and a typed 0 counts', () => {
    expect(coverageLock(visit('maya'), typed('0', '20', ''))).not.toBe('');
    expect(coverageLock(visit('maya'), typed('0', '120', '25'))).not.toBe('');
    expect(coverageLock(visit('maya'), typed('0', '20', '25'))).toBe('');
    expect(amountOf(visit('maya'), typed('0', '20', '25'))).toBe('$53');
    expect(coverageStatus(visit('maya'), typed('0', '20', '25'))).toBe('review');
  });

  it('cannot be unlocked by typing when the price itself is missing', () => {
    expect(coverageLock(visit('clara'), state())).toContain('price');
  });
});
