import { describe, it, expect } from 'vitest';
import { INPUT_MASKS } from './input-masks';

const { name, code, email } = INPUT_MASKS;

describe('name mask', () => {
  it('keeps the punctuation names actually use', () => {
    expect(name("O'Brien-Sainte Marie")).toBe("O'Brien-Sainte Marie");
  });

  it('keeps letters outside A–Z', () => {
    // A mask that ate the é in Renée would be worse than no mask.
    expect(name('Renée Nkemdirim Ødegård')).toBe('Renée Nkemdirim Ødegård');
  });

  it('drops digits and symbols as they are typed', () => {
    expect(name('Ada9 Love!ace@')).toBe('Ada Loveace');
  });

  it('collapses runs of spaces and refuses a leading one', () => {
    expect(name('  Ada   Lovelace')).toBe('Ada Lovelace');
  });
});

describe('code mask', () => {
  it('upper-cases, so one number is not stored two ways', () => {
    expect(code('bm4471903')).toBe('BM4471903');
  });

  it('keeps the hyphen state licences use', () => {
    expect(code('nd-4471')).toBe('ND-4471');
  });

  it('drops spaces and punctuation', () => {
    expect(code('207RG 0100X.')).toBe('207RG0100X');
  });
});

describe('email mask', () => {
  it('strips the spaces that arrive with a paste', () => {
    expect(email('  ada@example.com ')).toBe('ada@example.com');
  });

  it('leaves case alone — the local part is case-sensitive by the spec', () => {
    expect(email('Ada.Lovelace@Example.com')).toBe('Ada.Lovelace@Example.com');
  });
});

describe('ndc mask', () => {
  it('keeps the hyphens the person types, so a 10-digit label NDC stays as printed', () => {
    expect(INPUT_MASKS.ndc('57894-030-01')).toBe('57894-030-01');
    expect(INPUT_MASKS.ndc('0777-3105-02')).toBe('0777-3105-02');
  });

  it('never re-shapes or cuts digits, so a wrong NDC is rejected, not silently fixed (KAN-1734)', () => {
    expect(INPUT_MASKS.ndc('1234567890')).toBe('1234567890');
    expect(INPUT_MASKS.ndc('123-45678-90')).toBe('123-45678-90');
    expect(INPUT_MASKS.ndc('12345-6789-012')).toBe('12345-6789-012');
  });

  it('drops every non-digit', () => {
    expect(INPUT_MASKS.ndc('57894 0300 01x')).toBe('57894030001');
  });

  it('lets a hyphen be typed before the next group and ignores a doubled one', () => {
    expect(INPUT_MASKS.ndc('57894-')).toBe('57894-');
    expect(INPUT_MASKS.ndc('57894--0')).toBe('57894-0');
    expect(INPUT_MASKS.ndc('-')).toBe('');
  });
});

describe('cardNumber mask', () => {
  it('groups in fours and lets a 15- or 19-digit number through whole', () => {
    expect(INPUT_MASKS.cardNumber('4111111111111111')).toBe('4111 1111 1111 1111');
    expect(INPUT_MASKS.cardNumber('378282246310005')).toBe('3782 8224 6310 005');
    expect(INPUT_MASKS.cardNumber('4444333322221111000')).toBe('4444 3333 2222 1111 000');
  });

  it('drops the twentieth digit and every non-digit', () => {
    expect(INPUT_MASKS.cardNumber('4444-3333-2222-1111-0009')).toBe('4444 3333 2222 1111 000');
  });
});
