import { describe, expect, it } from 'vitest';
import type { InvoiceAllocation, InvoiceDetail, PaymentAllocation, PortalPayment } from '../../../../sdk/schemas';
import { invoiceStatementEntries, isPayableCard, paymentApplied, paymentNote } from './billing-labels';

describe('invoiceStatementEntries', () => {
  const paid = (amount: string, received_at: string, released_at: string | null = null) => ({
    amount, released_at, payment: { receipt_number: `REC-${amount}`, method: 'cash', received_at },
  }) as unknown as InvoiceAllocation;
  const invoice = (over: Partial<InvoiceDetail>) => ({
    invoice_number: 'INV-24', invoice_date: '2026-11-19', invoice_type: 'self_pay', total: '100.00', allocations: [],
    written_off_amount: '0.00', written_off_at: null, write_off_reason: '', status: 'pending', cancelled_at: null, cancel_reason: '', ...over,
  }) as InvoiceDetail;
  const balances = (inv: InvoiceDetail) => invoiceStatementEntries(inv).map((e) => [e.reference, e.charge, e.credit, e.balance]);

  it('is only this invoice: its charge, then its payments and write-off oldest first, with the running balance', () => {
    expect(balances(invoice({
      allocations: [paid('30.00', '2026-11-25T10:00:00Z'), paid('20.00', '2026-11-20T10:00:00Z')],
      written_off_amount: '10.00', written_off_at: '2026-11-28T10:00:00Z',
    }))).toEqual([['INV-24', 100, 0, 100], ['REC-20.00', 0, 20, 80], ['REC-30.00', 0, 30, 50], ['INV-24', 0, 10, 40]]);
  });

  it('a cancelled invoice drops its released payments and takes what is left off', () => {
    expect(balances(invoice({ status: 'cancelled', cancelled_at: '2026-11-29T10:00:00Z', allocations: [paid('30.00', '2026-11-20T10:00:00Z', '2026-11-29T10:00:00Z')] })))
      .toEqual([['INV-24', 100, 0, 100], ['INV-24', 0, 100, 0]]);
  });
});

describe('paymentNote', () => {
  it('is only what the practice wrote: never a made-up "Payment for INV-…" line', () => {
    expect(paymentNote({ patient_note: 'Thank you' })).toBe('Thank you');
    expect(paymentNote({ patient_note: '  Paid at the desk  ' })).toBe('Paid at the desk');
    expect(paymentNote({ patient_note: '' })).toBe('');
  });
});

describe('paymentApplied', () => {
  const applied = (over: Partial<PaymentAllocation>) => ({
    invoice_number: 'INV-1', released_at: null, service_date: '2026-11-02', appointment_type: 'Colonoscopy', claim_number: '', ...over,
  }) as PaymentAllocation;

  it('lists each invoice, visit date, type and claim once, and skips what went back to credit', () => {
    const result = paymentApplied({
      appointment: null,
      allocations: [
        applied({}),
        applied({ invoice_number: 'INV-2', claim_number: 'CLM-9' }),
        applied({ invoice_number: 'INV-3', service_date: '2026-10-01', appointment_type: 'Consult', released_at: '2026-11-03T00:00:00Z' }),
      ],
    });
    expect(result).toEqual({ serviceDates: ['2026-11-02'], appointmentTypes: ['Colonoscopy'], invoices: ['INV-1', 'INV-2'], claims: ['CLM-9'] });
  });

  it('falls back to the payment\'s own visit when no invoice names one', () => {
    const visit = { start_datetime: '2026-11-05T15:00:00Z', appointment_type: 'Follow-up' } as PortalPayment['appointment'];
    const result = paymentApplied({ appointment: visit, allocations: [applied({ service_date: null, appointment_type: '' })] });
    expect(result.serviceDates).toEqual(['2026-11-05']);
    expect(result.appointmentTypes).toEqual(['Follow-up']);
    expect(paymentApplied({ appointment: null, allocations: [] })).toEqual({ serviceDates: [], appointmentTypes: [], invoices: [], claims: [] });
  });
});

describe('isPayableCard', () => {
  it('offers only Active cards for payment, whatever the case the API sends', () => {
    expect([isPayableCard({ status: 'ACTIVE' }), isPayableCard({ status: 'Active' }), isPayableCard({ status: 'INACTIVE' }), isPayableCard({ status: 'Inactive' })])
      .toEqual([true, true, false, false]);
  });
});
