import { describe, expect, it } from 'vitest';
import { formatDate } from '../../../lib/formatters';
import type { Payment } from '../../../sdk/schemas';
import { creditLedger, paymentVisits, refundEntries } from './use-patient-billing';

type Alloc = { invoice_number: string; amount: string; from_credit?: boolean; released_at?: string; created_at: string };
const payment = (status: string, receipt: string, amount: string, received_at: string, allocations: Alloc[]) =>
  ({
    uuid: receipt, status, receipt_number: receipt, amount, received_at,
    allocations: allocations.map((a) => ({ released_at: null, from_credit: false, ...a })),
  }) as unknown as Payment;

describe('creditLedger', () => {
  const summary = (payments: Payment[], refunds?: Parameters<typeof creditLedger>[1]) =>
    creditLedger(payments, refunds).map((e) => [e.kind, e.invoiceNumber, e.amount, e.balance]);

  it('lists a copay held for its visit as credit, since the banner counts it', () => {
    const copay = { ...payment('succeeded', 'REC-30', '20.00', '2026-12-08T09:00:00Z', []), reason: 'copay',
      appointment: { uuid: 'a1', start_datetime: '2026-12-10T15:00:00Z' }, copay_released_at: null } as unknown as Payment;
    const [entry] = creditLedger([copay]);
    expect([entry.kind, entry.amount, entry.balance]).toEqual(['added', 20, 20]);
    expect(entry.description).toContain('held for');
  });

  it('credits what a payment left over, debits each invoice the wallet paid, credits a cancelled invoice back; newest first', () => {
    const rows = [
      // $125 paid ahead; $60 + $45 + $5 paid out of it; INV-9 cancelled gives its $5 back: $20 left.
      payment('succeeded', 'REC-26', '125.00', '2026-12-07T09:00:00Z', [
        { invoice_number: 'INV-18', amount: '60.00', from_credit: true, created_at: '2026-12-07T10:00:00Z' },
        { invoice_number: 'INV-9', amount: '5.00', from_credit: true, released_at: '2026-12-07T12:00:00Z', created_at: '2026-12-07T10:30:00Z' },
        { invoice_number: 'INV-19', amount: '45.00', from_credit: true, created_at: '2026-12-07T11:00:00Z' },
      ]),
      // Paid in full at the desk: never credit, so not in the history.
      payment('succeeded', 'REC-25', '1125.00', '2026-12-07T08:00:00Z', [{ invoice_number: 'INV-17', amount: '1125.00', created_at: '2026-12-07T08:00:00Z' }]),
      payment('failed', 'REC-27', '50.00', '2026-12-07T13:00:00Z', []),
    ];
    expect(summary(rows)).toEqual([
      ['returned', 'INV-9', 5, 20],
      ['paid', 'INV-19', 45, 15],
      ['paid', 'INV-9', 5, 60],
      ['paid', 'INV-18', 60, 65],
      ['added', '', 125, 125],
    ]);
  });

  it('gives a receipt number only to a payment from the wallet', () => {
    const rows = [payment('succeeded', 'REC-26', '20.00', '2026-12-07T09:00:00Z', [
      { invoice_number: 'INV-18', amount: '10.00', from_credit: true, created_at: '2026-12-07T10:00:00Z' },
      { invoice_number: 'INV-9', amount: '5.00', from_credit: true, released_at: '2026-12-07T12:00:00Z', created_at: '2026-12-07T10:30:00Z' },
    ])];
    expect(creditLedger(rows).map((e) => [e.kind, e.receiptNumber])).toEqual([
      ['returned', null], ['paid', 'REC-26'], ['paid', 'REC-26'], ['added', null],
    ]);
  });

  it('credits only the part of a payment its invoices did not take at once', () => {
    const rows = [payment('succeeded', 'REC-40', '50.00', '2026-12-07T09:00:00Z', [
      { invoice_number: 'INV-20', amount: '30.00', created_at: '2026-12-07T09:00:00Z' },
    ])];
    expect(summary(rows)).toEqual([['added', '', 20, 20]]);
  });

  it('debits each refund on its own line when the refund rows are given, else one line per payment', () => {
    const paid = { ...payment('succeeded', 'REC-30', '40.00', '2026-12-07T09:00:00Z', []), refunded_amount: '30.00', refunded_at: '2026-12-09T09:00:00Z' } as Payment;
    expect(summary([paid])).toEqual([['refund', '', 30, 10], ['added', '', 40, 40]]);
    const refunds = [
      { uuid: 'r1', amount: '10.00', refunded_at: '2026-12-08T09:00:00Z', payment: paid },
      { uuid: 'r2', amount: '20.00', refunded_at: '2026-12-09T09:00:00Z', payment: paid },
    ];
    expect(summary([paid], refunds)).toEqual([['refund', '', 20, 10], ['refund', '', 10, 30], ['added', '', 40, 40]]);
    const one = refunds.map((r) => ({ ...r, refund_group: 'g1' }));  // one refund that came out of it in two rows
    expect(summary([paid], one)).toEqual([['refund', '', 30, 10], ['added', '', 40, 40]]);
    expect(creditLedger([paid], refunds).filter((e) => e.kind === 'refund').map((e) => e.receiptNumber)).toEqual([null, null]);
    expect(creditLedger([paid]).find((e) => e.kind === 'refund')?.receiptNumber).toBeNull();
  });
});

describe('refundEntries', () => {
  const paid = payment('succeeded', 'REC-1', '100.00', '2026-12-01T09:00:00Z', [
    { invoice_number: 'INV-1', amount: '40.00', created_at: '2026-12-01T09:00:00Z' },
    { invoice_number: 'INV-2', amount: '10.00', from_credit: true, created_at: '2026-12-02T09:00:00Z' },
    { invoice_number: 'INV-3', amount: '5.00', from_credit: true, released_at: '2026-12-04T09:00:00Z', created_at: '2026-12-02T09:00:00Z' },
  ]);
  const row = (uuid: string, amount: string, refunded_at: string, source: 'desk' | 'stripe' = 'desk') =>
    ({ uuid, amount, refunded_at, source, refunded_by: 'Adam Smith', payment: paid });

  it('keeps every refund of the same payment as its own line, in the order sent', () => {
    const entries = refundEntries([row('r2', '15.00', '2026-12-05T09:00:00Z'), row('r1', '10.00', '2026-12-03T09:00:00Z', 'stripe')]);
    expect(entries.map((e) => [e.key, e.amount, e.source, e.parts.map((p) => p.payment.receipt_number)])).toEqual([
      ['r2', 15, 'Desk', ['REC-1']],
      ['r1', 10, 'Stripe', ['REC-1']],
    ]);
  });

  it('makes one entry of one refund taken from several payments', () => {
    const other = payment('succeeded', 'REC-2', '25.00', '2026-12-02T09:00:00Z', []);
    const entries = refundEntries([
      { ...row('a', '25.00', '2026-12-06T09:00:00Z'), payment: other, refund_group: 'g1' },
      { ...row('b', '115.00', '2026-12-06T09:00:00Z'), refund_group: 'g1' },
    ]);
    expect(entries.map((e) => [e.key, e.amount, e.parts.map((p) => [p.payment.receipt_number, p.amount])])).toEqual([
      ['g1', 140, [['REC-2', 25], ['REC-1', 115]]],
    ]);
  });

  it('names each invoice the payment paid, from the wallet or given back', () => {
    expect(refundEntries([row('r1', '10.00', '2026-12-03T09:00:00Z')])[0].invoices).toEqual([
      'INV-1 · $40.00', 'INV-2 · $10.00 (wallet)', 'INV-3 · $5.00 (wallet) (cancelled)',
    ]);
  });
});

describe('paymentVisits', () => {
  const alloc = (invoice_number: string, appointment_type: string, service_date: string | null, released_at: string | null = null) =>
    ({ invoice_number, appointment_type, service_date, released_at });
  const of = (appointment: unknown, allocations: unknown[]) => ({ appointment, allocations }) as unknown as Payment;

  it('names the check-in appointment', () => {
    expect(paymentVisits(of({ start_datetime: '2026-12-10T15:00:00Z', appointment_type: 'Consult' }, []))).toBe(`${formatDate('2026-12-10T15:00:00Z')} · Consult`);
  });

  it('names the visit of the invoice a self-pay payment paid', () => {
    expect(paymentVisits(of(null, [alloc('INV-1', 'Colonoscopy', '2026-12-01'), alloc('INV-1', 'Colonoscopy', '2026-12-01')])))
      .toBe(`${formatDate('2026-12-01')} · Colonoscopy`);
  });

  it('skips released allocations and hand-made invoices', () => {
    expect(paymentVisits(of(null, [alloc('INV-1', 'Consult', '2026-11-01', '2026-11-02'), alloc('INV-2', '', '2026-12-01')]))).toBe('');
  });

  it('falls back to released allocations when nothing is live', () => {
    expect(paymentVisits(of(null, [alloc('INV-1', 'Consult', '2026-11-01', '2026-11-02')]))).toBe(`${formatDate('2026-11-01')} · Consult`);
  });
});
