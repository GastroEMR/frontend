import { describe, it, expect } from 'vitest';
import { digitsFrom, typedDigit, withDigit } from './otp-digits';

describe('digitsFrom', () => {
  it('strips whatever came along with a pasted code', () => {
    expect(digitsFrom('12 34-56')).toBe('123456');
  });

  it('caps a paste at the code length', () => {
    expect(digitsFrom('123456789')).toBe('123456');
  });

  it('gives nothing back for text with no digits', () => {
    expect(digitsFrom('code: ')).toBe('');
  });
});

describe('typedDigit', () => {
  it('keeps the last digit typed, so a filled box is overwritten', () => {
    expect(typedDigit('47')).toBe('7');
  });

  it('rejects a non-digit keystroke', () => {
    expect(typedDigit('a')).toBe('');
  });
});

describe('withDigit', () => {
  it('replaces one box', () => {
    expect(withDigit('123456', 0, '9')).toBe('923456');
    expect(withDigit('123456', 5, '9')).toBe('123459');
  });

  it('appends to a partial code', () => {
    expect(withDigit('12', 2, '3')).toBe('123');
  });

  it('closes the gap when a box is cleared', () => {
    expect(withDigit('123456', 2, '')).toBe('12456');
  });

  it('never grows past the code length', () => {
    expect(withDigit('123456', 3, '9')).toHaveLength(6);
  });
});
