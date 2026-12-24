import { describe, expect, it } from 'vitest';
import { SAMPLE_RULES } from '../data/estimate-rules';
import { cashPriceOf, HAS_ESTIMATE_RULES, rulesLock } from './use-estimate-rules';

describe('estimate rules design', () => {
  it('is not there without the dummy data, and then a visit keeps its own price', () => {
    expect(HAS_ESTIMATE_RULES).toBe(false);
    expect(cashPriceOf('Nutrition counseling', 60)).toBe(60);
  });

  it('saves the sample rules, and says what is wrong with others', () => {
    expect(rulesLock(SAMPLE_RULES)).toBe('');
    const [first] = SAMPLE_RULES.cash;
    expect(rulesLock({ ...SAMPLE_RULES, cash: [{ ...first, price: '' }] })).toContain('price in dollars');
    expect(rulesLock({ ...SAMPLE_RULES, cash: [{ ...first, name: ' ' }] })).toContain('name');
    expect(rulesLock({ ...SAMPLE_RULES, cash: [first, { ...first, id: 'x', name: 'nutrition counseling' }] })).toContain('same name');
    expect(rulesLock({ ...SAMPLE_RULES, pairs: [{ id: 'p', first: '4537', second: '45380' }] })).toContain('5 digits');
    expect(rulesLock({ ...SAMPLE_RULES, pairs: [{ id: 'p', first: '45380', second: '45380' }] })).toContain('two different codes');
  });
});
