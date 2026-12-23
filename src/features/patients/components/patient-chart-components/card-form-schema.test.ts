import { describe, expect, it } from 'vitest';
import dayjs from '../../../../lib/dayjs';
import {
  brandFromNumber,
  cardFormSchema,
  digitsOf,
  emptyCardValues,
  expiryParts,
  lastFourOf,
  luhnValid,
} from './card-form-schema';
import { msg } from '../../../../lib/field-schemas';

const nextYear = String((dayjs().year() + 2) % 100).padStart(2, '0');
const valid = {
  cardNumber: '4242 4242 4242 4242',
  cardholderName: 'Chart Test',
  expiry: `09/${nextYear}`,
};

const failed = (over: Record<string, unknown>, requireNumber = true) => {
  const result = cardFormSchema(requireNumber).safeParse({ ...emptyCardValues(valid), ...over });
  return result.success ? [] : result.error.issues.map((issue) => String(issue.path[0]));
};

/** `prefix` plus the check digit that makes it pass Luhn. */
const luhnNumber = (prefix: string) => {
  const check = [...Array(10).keys()].find((digit) => luhnValid(`${prefix}${digit}`));
  return `${prefix}${check}`;
};

const messageFor = (over: Record<string, unknown>) => {
  const result = cardFormSchema(true).safeParse({ ...emptyCardValues(valid), ...over });
  return result.success ? '' : result.error.issues[0].message;
};

describe('luhnValid', () => {
  it('accepts real numbers and rejects a transposed pair', () => {
    expect(luhnValid('4242424242424242')).toBe(true);
    expect(luhnValid('5555555555554444')).toBe(true);
    expect(luhnValid('378282246310005')).toBe(true);
    expect(luhnValid('4242424242424243')).toBe(false);
    expect(luhnValid('')).toBe(false);
  });
});

describe('brandFromNumber', () => {
  it('reads the network off the leading digits', () => {
    expect(brandFromNumber('4242424242424242')).toBe('Visa');
    expect(brandFromNumber('5555555555554444')).toBe('Mastercard');
    expect(brandFromNumber('2223003122003222')).toBe('Mastercard');
    expect(brandFromNumber('378282246310005')).toBe('Amex');
    expect(brandFromNumber('6011111111111117')).toBe('Discover');
    expect(brandFromNumber('9999999999999999')).toBe('Other');
  });
});

describe('digitsOf / lastFourOf / expiryParts', () => {
  it('strips the grouping and reads the parts', () => {
    expect(digitsOf('4242 4242 4242 4242')).toBe('4242424242424242');
    expect(lastFourOf('4242424242424242')).toBe('4242');
    expect(expiryParts('09/27')).toEqual({ month: 9, year: 2027 });
  });
});

describe('cardFormSchema', () => {
  it('accepts a complete card', () => {
    expect(failed({})).toEqual([]);
  });

  it('needs a cardholder', () => {
    expect(failed({ cardholderName: '  ' })).toContain('cardholderName');
  });

  it('takes every network\'s number, 13 to 19 digits, and checks them', () => {
    // The networks' own published test numbers — a form that refuses any of
    // these refuses a card somebody is holding (KAN-682 was Amex).
    for (const number of [
      '4222 2222 2222 2', // Visa, 13
      '4111 1111 1111 1111', // Visa, 16
      '4242 4242 4242 4242',
      '5555 5555 5555 4444', // Mastercard
      '2223 0031 2200 3222', // Mastercard, 2-series
      '3782 822463 10005', // Amex, 15
      '3714 496353 98431',
      '6011 1111 1111 1117', // Discover
      '3056 9309 0259 04', // Diners Club, 14
      '3530 1113 3330 0000', // JCB
      '6200 0000 0000 0005', // UnionPay
      luhnNumber('444433332222111100'), // 19, the ISO maximum
    ]) {
      expect(failed({ cardNumber: number }), number).toEqual([]);
    }
    expect(failed({ cardNumber: '4242' })).toContain('cardNumber');
    expect(failed({ cardNumber: luhnNumber('42424242424') }), '12 digits').toContain('cardNumber');
    expect(failed({ cardNumber: luhnNumber('4444333322221111000') }), '20 digits').toContain('cardNumber');
    // 16 digits with a transposed check digit.
    expect(failed({ cardNumber: '4242 4242 4242 4243' })).toContain('cardNumber');
    expect(failed({ cardNumber: '' })).toContain('cardNumber');
  });

  it('lets an edit through without the number, since it was never stored', () => {
    expect(failed({ cardNumber: '' }, false)).toEqual([]);
    // A number typed on an edit is still checked.
    expect(failed({ cardNumber: '4242 4242 4242 4243' }, false)).toContain('cardNumber');
  });

  it('reports a short or mistyped number the same way', () => {
    expect(messageFor({ cardNumber: '4242 4242' })).toBe(msg.invalid('Card Number'));
    expect(messageFor({ cardNumber: '6238 7598 7298 5782' })).toBe(msg.invalid('Card Number'));
  });

  it('wants MM/YY and refuses an expiry already past', () => {
    expect(failed({ expiry: '9/27' })).toContain('expiry');
    expect(failed({ expiry: '13/27' })).toContain('expiry');
    expect(failed({ expiry: '01/20' })).toContain('expiry');
    const now = dayjs();
    expect(
      failed({
        expiry: `${String(now.month() + 1).padStart(2, '0')}/${String(now.year() % 100)}`,
      }),
    ).toEqual([]);
  });

  it('offers no field for a CVV', () => {
    expect(Object.keys(emptyCardValues())).not.toContain('cvv');
    expect(Object.keys(emptyCardValues())).not.toContain('cvc');
  });
});
