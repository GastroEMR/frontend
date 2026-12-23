import { describe, expect, it } from 'vitest';
import { InvoiceStatusEnum, InvoiceTypeEnum, type InvoiceDetail } from '../../../../sdk/schemas';
import {
  canCollect, INVOICE_STATUS_LABEL, invoiceMoneyRows, insuranceAdjustments, showsInsuranceBreakdown, INVOICE_STATUS_TONE, INVOICE_TYPE_COLOR, INVOICE_TYPE_LABEL, isEditable, latestPayment, linesPaidFor, MANUAL_INVOICE_TYPES, providerRows,
} from './invoice-data';

describe('invoice labels', () => {
  it.each(Object.values(InvoiceStatusEnum))('labels status %s with a tone', (status) => {
    expect(INVOICE_STATUS_TONE[INVOICE_STATUS_LABEL[status]]).toBeDefined();
  });

  it.each(Object.values(InvoiceTypeEnum))('labels type %s with a dot colour', (type) => {
    expect(INVOICE_TYPE_COLOR[INVOICE_TYPE_LABEL[type]]).toBeDefined();
  });

  it('names a share invoice Patient Responsibility (list, details, print and the Invoice Type filter) — not Outstanding Balance', () => {
    expect(INVOICE_TYPE_LABEL.patient_responsibility).toBe('Patient Responsibility');
    expect(INVOICE_TYPE_LABEL.outstanding_balance).toBe('Outstanding Balance');
    // The filter's options are every labelled type, so Patient Responsibility is one of them.
    expect(Object.values(INVOICE_TYPE_LABEL)).toContain('Patient Responsibility');
  });

  it('never offers Patient Responsibility or Outstanding Balance by hand — a posted remit or a transfer raises them', () => {
    expect(MANUAL_INVOICE_TYPES).not.toContain('outstanding_balance');
    expect(MANUAL_INVOICE_TYPES).not.toContain('patient_responsibility');
    // The Cancellation Fee is raised from the Cancelled Appointments tab, not by hand.
    expect(MANUAL_INVOICE_TYPES).not.toContain('cancellation_fee');
    expect(MANUAL_INVOICE_TYPES).toHaveLength(Object.values(InvoiceTypeEnum).length - 3);
  });
});

describe('invoice rules', () => {
  it('edits a pending or partially paid invoice, its paid-for lines locked', () => {
    expect(isEditable({ status: 'pending' })).toBe(true);
    expect(isEditable({ status: 'partially_paid' })).toBe(true);
    expect(isEditable({ status: 'paid' })).toBe(false);
    expect(linesPaidFor({ status: 'pending', paid_amount: '0.00' })).toBe(false);
    expect(linesPaidFor({ status: 'partially_paid', paid_amount: '5.00' })).toBe(true);
  });

  it('collects only on an open invoice with a balance', () => {
    expect(canCollect({ status: 'partially_paid', balance: '10.00' })).toBe(true);
    expect(canCollect({ status: 'paid', balance: '0.00' })).toBe(false);
    expect(canCollect({ status: 'cancelled', balance: '10.00' })).toBe(false);
    expect(canCollect({ status: 'written_off', balance: '10.00' })).toBe(false);
    expect(INVOICE_STATUS_LABEL.written_off).toBe('Paid'); // KAN-2497
  });
});

describe('latestPayment', () => {
  const allocation = (uuid: string, at: string, released: string | null = null) => ({
    uuid: `a-${uuid}`, amount: '1.00', released_at: released,
    payment: { uuid, receipt_number: `REC-${uuid}`, method: 'cash' as const, received_at: at },
  });

  it('opens the newest standing allocation', () => {
    const invoice = { allocations: [allocation('old', '2026-01-01T10:00:00Z'), allocation('new', '2026-02-01T10:00:00Z'), allocation('gone', '2026-03-01T10:00:00Z', '2026-03-02T10:00:00Z')] };
    expect(latestPayment(invoice as unknown as InvoiceDetail)).toBe('new');
  });

  it('falls back to a released one, and to none', () => {
    expect(latestPayment({ allocations: [allocation('gone', '2026-03-01T10:00:00Z', '2026-03-02T10:00:00Z')] } as unknown as InvoiceDetail)).toBe('gone');
    expect(latestPayment({ allocations: [] } as unknown as InvoiceDetail)).toBeNull();
  });
});

describe('providerRows', () => {
  it('lists all four roles with NPIs, null where unknown', () => {
    const doctor = { name: 'Dr Rao', npi: '1111111112' };
    expect(providerRows({ billing: { name: 'Dakota ASC', npi: '' }, rendering: doctor, ordering: doctor, referring: null })).toEqual([
      ['Billing Provider', 'Dakota ASC (NPI —)'],
      ['Rendering Provider', 'Dr Rao (NPI 1111111112)'],
      ['Ordering Provider', 'Dr Rao (NPI 1111111112)'],
      ['Referring Provider', null],
    ]);
  });
});

describe('invoiceMoneyRows', () => {
  // CLM-000027: $78.00 charged, insurance paid $47.40, the patient's $15.00 paid in cash and card.
  const fromRemit = {
    invoice_type: 'patient_responsibility', subtotal: '78.00', insurance_amount: '63.00', total: '15.00', paid_amount: '15.00',
    written_off_amount: '0.00', awaiting_eob: false,
    claim: { uuid: 'c', claim_number: 'CLM-000027', total_charge: '78.00', insurance_paid: '47.40', payer_name: 'AZ Blue Cross' },
  } as unknown as InvoiceDetail;

  it('explains a Patient Responsibility invoice line by line, so it adds up', () => {
    expect(showsInsuranceBreakdown(fromRemit)).toBe(true);
    expect(invoiceMoneyRows(fromRemit, 'Total Charges')).toEqual([
      { label: 'Total Charges', value: '$78.00' },
      { label: 'Insurance Paid (CLM-000027)', value: '-$47.40' },
      { label: 'Insurance Adjustments', value: '-$15.60' },
      { label: 'Patient Responsibility', value: '$15.00' },
      { label: 'Paid by Patient', value: '-$15.00' },
    ]);
    expect(insuranceAdjustments(fromRemit)).toBeCloseTo(15.6);
  });

  it('leaves out the adjustments when insurance paid everything it covered, and shows a write-off', () => {
    const exact = { ...fromRemit, insurance_amount: '47.40', total: '30.60', paid_amount: '0.00', written_off_amount: '5.00' } as unknown as InvoiceDetail;
    expect(invoiceMoneyRows(exact).map((row) => row.label)).toEqual(['Subtotal', 'Insurance Paid (CLM-000027)', 'Patient Responsibility', 'Written Off']);
  });

  it('keeps every other invoice on its normal entries, even one made from a claim', () => {
    for (const other of [
      { ...fromRemit, invoice_type: 'outstanding_balance' },
      { ...fromRemit, invoice_type: 'self_pay', claim: null },
      { ...fromRemit, awaiting_eob: true },
    ] as unknown as InvoiceDetail[]) {
      expect(showsInsuranceBreakdown(other)).toBe(false);
      expect(invoiceMoneyRows(other).map((row) => row.label)).toEqual(['Subtotal', 'Billed to Insurance', 'Patient Total', 'Paid']);
    }
  });
});
