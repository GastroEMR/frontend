import { describe, expect, it } from 'vitest';
import { copay, present } from './insurance-facts';

/**
 * The rule that decides what the insurance card HIDES.
 *
 * The screen used to print eleven labels and six em dashes; these cover the
 * split that fixed it — optional facts vanish, essential ones keep their place.
 */
describe('present', () => {
  it('keeps the pairs that have something to say', () => {
    expect(present([['Plan', 'Gold'], ['Type', '']])).toEqual([['Plan', 'Gold']]);
  });

  it('drops a value that is only whitespace', () => {
    // A serializer sending ' ' should not buy a row.
    expect(present([['Plan', '   ']])).toEqual([]);
  });

  it('drops everything when the practice holds nothing', () => {
    expect(present([['Plan', ''], ['Type', ''], ['Payer phone', '']])).toEqual([]);
  });

  it('leaves a full set alone', () => {
    const facts: [string, string][] = [['Plan', 'Gold'], ['Type', 'PPO']];
    expect(present(facts)).toEqual(facts);
  });
});

describe('copay', () => {
  it('joins the two figures the card prints', () => {
    expect(copay('25.00', '50.00')).toBe('$25.00 / $50.00');
  });

  it('prints whichever one it has', () => {
    expect(copay('25.00', null)).toBe('$25.00');
  });

  it('is blank when the policy carries neither', () => {
    expect(copay(null, null)).toBe('');
  });
});
