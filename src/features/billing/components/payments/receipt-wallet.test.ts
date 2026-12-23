import { describe, expect, it } from 'vitest';
import type { PaymentAllocation } from '../../../../sdk/schemas';
import { walletEntries, walletLeft } from './receipt-wallet';

const alloc = (amount: string, extra: Partial<PaymentAllocation> = {}): PaymentAllocation => ({
  invoice: 'i', invoice_number: 'INV-1', invoice_date: '2026-01-01', service_date: null, billed_by: '', invoice_total: '100.00',
  invoice_balance: '0.00', appointment_type: '', claim_number: '', amount, released_at: null, from_credit: false,
  created_at: '2026-01-01T10:00:00Z', ...extra,
});
const pay = (amount: string, allocations: PaymentAllocation[]) => ({ amount, received_at: '2026-01-01T09:00:00Z', allocations });

describe('walletEntries', () => {
  it('shows the leftover of a payment that paid an invoice in part as added to the wallet', () => {
    const entries = walletEntries(pay('150.00', [alloc('100.00')]));
    expect(entries).toEqual([expect.objectContaining({ label: 'Added to wallet', amount: 50 })]);
    expect(walletLeft(entries)).toBe(50);
  });

  it('a payment applied in full has no wallet lines', () => {
    expect(walletEntries(pay('100.00', [alloc('100.00')]))).toEqual([]);
  });

  it('lists what was later paid from the wallet, and what is left', () => {
    const entries = walletEntries(pay('200.00', [
      alloc('50.00'),
      alloc('30.00', { from_credit: true, invoice_number: 'INV-2', created_at: '2026-02-01T10:00:00Z' }),
    ]));
    expect(entries.map((e) => [e.label, e.invoiceNumber, e.amount])).toEqual([
      ['Added to wallet', null, 150],
      ['Paid from wallet', 'INV-2', -30],
    ]);
    expect(walletLeft(entries)).toBe(120);
  });

  it('a cancelled invoice gives its money back to the wallet', () => {
    const entries = walletEntries(pay('80.00', [alloc('80.00', { released_at: '2026-03-01T10:00:00Z' })]));
    expect(entries).toEqual([expect.objectContaining({ label: 'Returned to wallet, invoice cancelled', amount: 80 })]);
    expect(walletLeft(entries)).toBe(80);
  });

  it('a copay held for its visit is not wallet money', () => {
    expect(walletEntries(pay('40.00', []), true)).toEqual([]);
  });
});
