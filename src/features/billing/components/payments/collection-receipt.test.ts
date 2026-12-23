import { describe, expect, it } from 'vitest';
import type { CollectionReceipt } from '../../hooks/use-collect-receipt';
import { addedToWallet, receiptInvoices } from './collection-receipt';

const line = (invoice: string, amount: string, extra: Record<string, unknown> = {}) => ({
  invoice, invoice_number: invoice.toUpperCase(), billed_by: 'Clinic', service_date: '2026-12-01', invoice_date: '2026-12-01',
  invoice_total: '100.00', invoice_balance: '0.00', appointment_type: '', claim_number: '', amount, released_at: null,
  from_credit: false, created_at: '2026-12-01T09:00:00Z', source_receipt: 'REC-1', source_method: 'Cash', source_date: '', ...extra,
});

const receipt = (wallet: ReturnType<typeof line>[], payment: { amount: string; allocations: ReturnType<typeof line>[] } | null) =>
  ({ wallet_lines: wallet, payment }) as unknown as CollectionReceipt;

describe('receiptInvoices', () => {
  it('puts the wallet and the payment for the same invoice on one row', () => {
    const rows = receiptInvoices(receipt(
      [line('inv-1', '30.00', { from_credit: true })],
      { amount: '90.00', allocations: [line('inv-1', '70.00'), line('inv-2', '20.00')] },
    ));
    expect(rows.map((r) => [r.invoiceNumber, r.wallet, r.payment])).toEqual([['INV-1', 30, 70], ['INV-2', 0, 20]]);
  });

  it('lists a wallet-only collection', () => {
    expect(receiptInvoices(receipt([line('inv-3', '25.00', { from_credit: true })], null))
      .map((r) => [r.invoiceNumber, r.wallet, r.payment])).toEqual([['INV-3', 25, 0]]);
  });
});

describe('addedToWallet', () => {
  it('is what the money taken now left over after its invoices', () => {
    expect(addedToWallet(receipt([], { amount: '50.00', allocations: [line('inv-1', '20.00')] }))).toBe(30);
    expect(addedToWallet(receipt([], { amount: '20.00', allocations: [line('inv-1', '20.00')] }))).toBe(0);
    expect(addedToWallet(receipt([line('inv-1', '10.00')], null))).toBe(0);
  });
});
