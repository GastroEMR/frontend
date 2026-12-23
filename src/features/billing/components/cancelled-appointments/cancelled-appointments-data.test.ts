import { describe, expect, it } from 'vitest';
import { canInvoice, canWriteOff, cancelledStatus } from './cancelled-appointments-data';

const withInvoice = (status: string) => ({ invoice: { uuid: 'i', invoice_number: 'INV-1', status } });

describe('cancelled appointment status', () => {
  it('reads Not Invoiced until an invoice exists, then the invoice status', () => {
    expect(cancelledStatus({ invoice: null })).toBe('Not Invoiced');
    expect(cancelledStatus(withInvoice('pending'))).toBe('Unpaid');
    expect(cancelledStatus(withInvoice('written_off'))).toBe('Written Off');
  });

  it('invoices only a fee with no invoice', () => {
    expect(canInvoice({ invoice: null })).toBe(true);
    expect(canInvoice(withInvoice('pending'))).toBe(false);
  });

  it('writes off an open or uninvoiced fee, never a paid or already written-off one', () => {
    expect(canWriteOff({ invoice: null })).toBe(true);
    expect(canWriteOff(withInvoice('pending'))).toBe(true);
    expect(canWriteOff(withInvoice('partially_paid'))).toBe(true);
    expect(canWriteOff(withInvoice('paid'))).toBe(false);
    expect(canWriteOff(withInvoice('written_off'))).toBe(false);
  });
});
