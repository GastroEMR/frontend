import dayjs from '../../../../lib/dayjs';
import type { InvoiceDetail, InvoiceStatusEnum, PaymentStatusEnum, PortalPayment } from '../../../../sdk/schemas';
import { INVOICE_TYPE_LABEL } from '../../../billing/components/invoice/invoice-data';
import { PAYMENT_METHOD_LABEL } from '../../../billing/components/payments/payment-schema';
import type { PortalTagTone } from '../../components/portal-tag';

export interface InvoiceStatementEntry { date: string; description: string; reference: string; charge: number; credit: number; balance: number }

/**
 * One invoice's statement (KAN-2552): its charge, then the payments still on it and any write-off by date, then a
 * cancellation, with the running balance. A cancelled invoice's payments went back to credit, so it takes off what is left.
 */
export function invoiceStatementEntries(
  invoice: Pick<InvoiceDetail, 'invoice_number' | 'invoice_date' | 'invoice_type' | 'total' | 'allocations' | 'written_off_amount' | 'written_off_at' | 'write_off_reason' | 'status' | 'cancelled_at' | 'cancel_reason'>,
): InvoiceStatementEntry[] {
  const reference = invoice.invoice_number ?? '';
  const credits = invoice.allocations.filter((a) => !a.released_at).map((a) => ({
    date: a.payment.received_at, description: `Payment (${PAYMENT_METHOD_LABEL[a.payment.method] ?? a.payment.method})`,
    reference: a.payment.receipt_number || reference, credit: Number(a.amount),
  }));
  if (invoice.written_off_at && Number(invoice.written_off_amount)) {
    credits.push({
      date: invoice.written_off_at, description: `Write-off: ${invoice.write_off_reason}`.replace(/: $/, ''),
      reference, credit: Number(invoice.written_off_amount),
    });
  }
  credits.sort((a, b) => dayjs(a.date).valueOf() - dayjs(b.date).valueOf());
  let balance = Number(invoice.total);
  const entries: InvoiceStatementEntry[] = [
    { date: invoice.invoice_date, description: INVOICE_TYPE_LABEL[invoice.invoice_type] ?? 'Charge', reference, charge: balance, credit: 0, balance },
    ...credits.map((c) => ({ ...c, charge: 0, balance: (balance = round(balance - c.credit)) })),
  ];
  if (invoice.status === 'cancelled' && invoice.cancelled_at && balance > 0) {
    entries.push({
      date: invoice.cancelled_at, description: `Cancelled: ${invoice.cancel_reason}`.replace(/: $/, ''), reference, charge: 0, credit: balance, balance: 0,
    });
  }
  return entries;
}

const round = (value: number) => Math.round(value * 100) / 100;

/** A statement's status as the patient reads it (the practice's own words, `INVOICE_STATUS_LABEL`), and its tone. */
export const STATEMENT_TONE: Record<InvoiceStatusEnum, PortalTagTone> = {
  pending: 'warning',
  partially_paid: 'info',
  paid: 'positive',
  written_off: 'neutral',
  cancelled: 'neutral',
};

/** A payment's status: Stripe's pending and failed exist; a desk payment is always Paid. */
export const PAYMENT_STATUS: Record<PaymentStatusEnum, { label: string; tone: PortalTagTone }> = {
  succeeded: { label: 'Paid', tone: 'positive' },
  pending: { label: 'Processing', tone: 'warning' },
  failed: { label: 'Failed', tone: 'negative' },
  refunded: { label: 'Refunded', tone: 'neutral' },
};

/** The Note column: only what the practice wrote to the patient. A payment with none shows nothing, never a made-up line. */
export const paymentNote = (payment: Pick<PortalPayment, 'patient_note'>): string => payment.patient_note.trim();

/**
 * What a payment went to, for the Date of Service, Appointment Type and Invoice / Claim columns: one entry per invoice it
 * still pays (a cancelled invoice's share went back to credit), each value once, in the order the payment applied them.
 */
export function paymentApplied(payment: Pick<PortalPayment, 'allocations' | 'appointment'>) {
  const live = payment.allocations.filter((a) => !a.released_at);
  const once = (values: (string | null | undefined)[]) => [...new Set(values.filter((v): v is string => !!v))];
  const types = once(live.map((a) => a.appointment_type));
  const dates = once(live.map((a) => a.service_date));
  const visit = payment.appointment;
  return {
    // The payment's own visit, when no invoice named one.
    serviceDates: dates.length ? dates : once([visit && dayjs(visit.start_datetime).format('YYYY-MM-DD')]),
    appointmentTypes: types.length ? types : once([visit?.appointment_type]),
    invoices: once(live.map((a) => a.invoice_number)),
    claims: once(live.map((a) => a.claim_number)),
  };
}

/** A saved card Make Payment may offer: only an Active one (an inactive card stays under Profile → Card Details). */
export const isPayableCard = (card: { status: string }) => card.status.toUpperCase() === 'ACTIVE';