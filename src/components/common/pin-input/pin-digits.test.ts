import { describe, expect, it } from 'vitest';
import { pinBox, pinDigitsFrom, typedPinDigit, withPinDigit } from './pin-digits';

describe('pin digits', () => {
  it('keeps digits only, capped at the length', () => {
    expect(pinDigitsFrom(' 0 1-2a34', 4)).toBe('0123');
  });

  it('clears a box in place — the other digits keep their boxes', () => {
    expect(withPinDigit('0123', 1, '', 4)).toBe('0 23');
    expect(pinBox('0 23', 1)).toBe('');
    expect(pinBox('0 23', 2)).toBe('2');
    expect(withPinDigit('0 23', 1, '9', 4)).toBe('0923');
  });

  it('sets and overwrites a box', () => {
    expect(withPinDigit('', 0, '0', 4)).toBe('0');
    expect(withPinDigit('', 2, '5', 4)).toBe('  5');
    expect(withPinDigit('0123', 1, '9', 4)).toBe('0923');
  });

  it('is empty once every box is cleared', () => {
    expect(withPinDigit('0', 0, '', 4)).toBe('');
    expect(withPinDigit('   3', 3, '', 4)).toBe('');
  });

  it('takes the last digit typed into a box', () => {
    expect(typedPinDigit('37')).toBe('7');
    expect(typedPinDigit('x')).toBe('');
  });
});
