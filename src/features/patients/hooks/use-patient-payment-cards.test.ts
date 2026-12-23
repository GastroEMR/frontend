import { describe, expect, it } from 'vitest';
import dayjs from '../../../lib/dayjs';
import type { PatientPaymentCard } from '../../../sdk/schemas';
import { toPaymentCardRow } from './use-patient-payment-cards';

const TODAY = dayjs('2026-09-08');

const api = (over: Partial<PatientPaymentCard> = {}): PatientPaymentCard =>
  ({
    uuid: 'c-1',
    brand: 'Visa',
    last_four: '4242',
    expiry_month: 9,
    expiry_year: 2027,
    cardholder_name: 'Chart Test',
    billing_zip: '58102',
    nickname: '',
    status: 'Active',
    is_default: true,
    created_by_name: 'Amara',
    created_at: '2026-09-01T10:00:00Z',
    updated_at: '2026-09-01T10:00:00Z',
    ...over,
  }) as PatientPaymentCard;

describe('toPaymentCardRow', () => {
  it('masks the number and pads the expiry month', () => {
    const row = toPaymentCardRow(api(), TODAY);
    expect(row.maskedNumber).toBe('•••• •••• •••• 4242');
    expect(row.status).toBe('Active');
    expect(row.expiry).toBe('09-2027');
    expect(row.addedOn).toBe('09-01-2026');
    expect(row.addedBy).toBe('Amara');
    expect(row.isDefault).toBe(true);
    expect(row.isActive).toBe(true);
  });

  it('never carries anything but the last four', () => {
    const row = toPaymentCardRow(api(), TODAY);
    expect(JSON.stringify(row)).not.toContain('4242424242');
    expect(Object.keys(row)).not.toContain('cvv');
    expect(Object.keys(row)).not.toContain('number');
  });

  it('counts a card as live through the whole of its expiry month', () => {
    expect(toPaymentCardRow(api({ expiry_month: 9, expiry_year: 2026 }), TODAY).isExpired).toBe(false);
    expect(toPaymentCardRow(api({ expiry_month: 8, expiry_year: 2026 }), TODAY).isExpired).toBe(true);
    expect(toPaymentCardRow(api({ expiry_month: 12, expiry_year: 2025 }), TODAY).isExpired).toBe(true);
    expect(toPaymentCardRow(api({ expiry_month: 1, expiry_year: 2027 }), TODAY).isExpired).toBe(false);
  });

  it('dashes what was left blank', () => {
    const row = toPaymentCardRow(api({ billing_zip: '', created_by_name: '' }), TODAY);
    expect(row.billingZip).toBe('—');
    expect(row.addedBy).toBe('—');
  });
});
