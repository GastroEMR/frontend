import { describe, expect, it } from 'vitest';
import {
  POLL_LIMIT_MS, TEST_PAYMENT_STATUS, DEFAULT_CHECKOUT, buildTestPaymentSchema, currencySymbol, formatMinorUnits, keepPolling, toMinorUnits,
} from './test-payment-data';

describe('test payment', () => {
  it('polls only while the API still says pending, and not forever', () => {
    expect(keepPolling('pending', 0, 1000)).toBe(true);
    expect(keepPolling('pending', 0, POLL_LIMIT_MS)).toBe(false);
    expect(keepPolling('paid', 0, 1000)).toBe(false);
    expect(keepPolling(undefined, 0, 1000)).toBe(false);
  });

  it('labels a payment as paid only when the API says paid', () => {
    expect(TEST_PAYMENT_STATUS.pending.label).not.toMatch(/paid/i);
    expect(TEST_PAYMENT_STATUS.paid.label).toBe('Paid (test)');
  });

  it('formats minor units with the currency’s own decimals', () => {
    expect(formatMinorUnits(1000, 'usd')).toBe('$10.00');
    expect(formatMinorUnits(1000, 'inr')).toBe('₹10.00');
    expect(formatMinorUnits(1000, 'jpy')).toBe('¥1,000');
  });
});

describe('test payment amount', () => {
  const valid = (amount: string) => buildTestPaymentSchema(DEFAULT_CHECKOUT).safeParse({ amount, patient: '', card: 'new' }).success;

  it('accepts dollars from Stripe’s $0.50 floor to $10,000, at most two decimals', () => {
    expect(['0.50', '10', '19.99', '10000'].every(valid)).toBe(true);
    expect(['', '0.49', '10000.01', '1.234', 'abc', '-5'].some(valid)).toBe(false);
  });

  it('sends whole cents, rounded', () => {
    expect(toMinorUnits('19.99')).toBe(1999);
    expect(toMinorUnits('0.5')).toBe(50);
    expect(toMinorUnits('10000')).toBe(1_000_000);
  });
});

describe('test payment currency', () => {
  it('words the range and prefix in the server currency', () => {
    const inr = buildTestPaymentSchema({ currency: 'inr', min_amount: 50, max_amount: 1_000_000 });
    expect(inr.safeParse({ amount: '0.1', patient: '', card: 'new' }).error?.issues[0].message).toBe('Amount must be between ₹0.50 and ₹10,000.00.');
    expect(currencySymbol('usd')).toBe('$');
    expect(currencySymbol('inr')).toBe('₹');
  });
});
