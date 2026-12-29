import { describe, expect, it } from 'vitest';
import { SAMPLE_IMPORT, SAMPLE_RULES } from '../data/estimate-rules';
import { cashPriceOf, HAS_ESTIMATE_RULES, importProblems, rulesLock } from './use-estimate-rules';

describe('estimate rules design', () => {
  it('is not there without the dummy data, and then a visit keeps its own price', () => {
    expect(HAS_ESTIMATE_RULES).toBe(false);
    expect(cashPriceOf('Nutrition counseling', 60)).toBe(60);
  });

  it('wants the codes of every kind of visit, so a booked visit can be priced before staff code it', () => {
    expect(rulesLock(SAMPLE_RULES)).toBe('');
    expect(rulesLock({ ...SAMPLE_RULES, codes: { ...SAMPLE_RULES.codes, EGD: '' } })).toContain('EGD');
    expect(rulesLock({ ...SAMPLE_RULES, codes: { ...SAMPLE_RULES.codes, Colonoscopy: '45378, 4538' } })).toContain('Colonoscopy');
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

  it('marks every row of an imported price list that cannot be used as read', () => {
    expect(importProblems(SAMPLE_IMPORT.rows)).toEqual({ 2: 'The price is not a number', 4: 'The code is not 5 digits, or a letter and 4 digits' });
    // A drug code is read, and a price of 0 is never confirmed.
    expect(importProblems([{ id: '7', code: 'J1745', price: '912.40' }, { id: '8', code: '99213', price: '0.00' }])).toEqual({ 8: 'The price is 0' });
    const fixed = SAMPLE_IMPORT.rows.map((row) => ({ ...row, price: row.price.replace('O', '0'), code: row.code.replace('?', '9') }));
    expect(importProblems(fixed)).toEqual({});
    expect(importProblems([...fixed, { id: '6', code: '45378', price: '10' }])).toEqual({ 6: 'The code is listed twice' });
  });
});
