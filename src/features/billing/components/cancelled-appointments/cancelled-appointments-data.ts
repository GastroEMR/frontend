import type { CancelledAppointment } from '../../../../sdk/schemas';
import { INVOICE_STATUS_LABEL } from '../invoice/invoice-data';

type Row = Pick<CancelledAppointment, 'invoice'>;

/** Where the fee stands: not invoiced yet, or the status of its Cancellation Fee invoice (Unpaid, Paid, Written Off…). */
export const cancelledStatus = (row: Row): string =>
  (!row.invoice ? 'Not Invoiced'
    : row.invoice.status === 'written_off' ? 'Written Off' // a waived fee, unlike the Invoice tab's Paid (KAN-2497)
    : INVOICE_STATUS_LABEL[row.invoice.status as keyof typeof INVOICE_STATUS_LABEL] ?? row.invoice.status);

/** A fee can be invoiced only until it has an invoice. */
export const canInvoice = (row: Row): boolean => !row.invoice;

/** A fee can be written off until it is paid or already written off — with or without an invoice. */
export const canWriteOff = (row: Row): boolean => !row.invoice || row.invoice.status === 'pending' || row.invoice.status === 'partially_paid';
