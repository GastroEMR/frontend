import { describe, expect, it } from 'vitest';
import { applyView, balanceLabel, usableItems, viewFromParams } from './billing-format';

describe('a billing list view in the URL', () => {
  it('writes search, funnel answers, page and size next to the tab and status, and reads them back', () => {
    const view = { search: 'carter', filters: { payer: ['u1', 'u2'], practice: ['ASC'] }, page: 2, size: 25 };
    const url = applyView(new URLSearchParams('tab=claims&status=ready_to_submit'), view);
    expect(url.toString()).toBe('tab=claims&status=ready_to_submit&q=carter&f_payer=u1&f_payer=u2&f_practice=ASC&page=3&size=25');
    expect(viewFromParams(url)).toEqual(view);
  });

  it('leaves out what is at its default, and clears an older view when it is rewritten', () => {
    const older = new URLSearchParams('tab=claims&q=old&page=4&f_payer=u1');
    const url = applyView(older, { search: '', filters: {}, page: 0, size: 10 });
    expect(url.toString()).toBe('tab=claims');
    expect(viewFromParams(new URLSearchParams('page=0&size=abc'))).toEqual({ search: '', filters: {}, page: 0, size: 10 });
  });
});

describe('usableItems', () => {
  it('leaves out what cannot be used now, in the order given', () => {
    const items = [{ label: 'View' }, { label: 'Submit', disabled: true }, { label: 'Correct', disabled: false }];
    expect(usableItems(items).map((item) => item.label)).toEqual(['View', 'Correct']);
    expect(usableItems([{ label: 'Submit', disabled: true }])).toEqual([]);
  });
});

describe('balanceLabel', () => {
  it('reads a negative ledger balance as Credit (held for the patient) and a positive one as Debit (owed)', () => {
    expect(balanceLabel('-15.00')).toBe('Credit 15.00');
    expect(balanceLabel('-10.00', { symbol: true })).toBe('Credit $10.00');
    expect(balanceLabel('70.00')).toBe('Debit 70.00');
    expect(balanceLabel('0.00')).toBe('0.00');
    expect(balanceLabel(null)).toBe('—');
  });
});
