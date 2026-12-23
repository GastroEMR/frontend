import { describe, expect, it } from 'vitest';
import { msg } from '../../../../lib/field-schemas';
import { formatMoney } from '../../../../lib/formatters';
import {
  emptyLine, fromCancelled, invoiceHeadSchema, invoiceSchema, invoiceTotals, newInvoice, newInvoiceSchema, toInvoiceCreate, toInvoiceUpdate, type InvoiceFormValues, fromVisitDraft, toVisitInvoiceCreate, fromVisitBilling
} from './invoice-schema';

const line = { ...emptyLine(), procedure: 'cpt-uuid', procedureLabel: '45378 - Colonoscopy', description: 'Colonoscopy', unitPrice: '100.00' };
const valid = (patch: Partial<InvoiceFormValues> = {}): InvoiceFormValues => ({ ...newInvoice(), patient: 'patient-uuid', serviceDate: '2026-11-20', lines: [line], ...patch });

const messages = (values: InvoiceFormValues) => {
  const result = invoiceSchema.safeParse(values);
  return result.success ? [] : result.error.issues.map((issue) => issue.message);
};

describe('invoiceSchema', () => {
  it('accepts a complete invoice', () => {
    expect(messages(valid())).toEqual([]);
  });

  it('needs a Date of Service, which a new invoice starts without', () => {
    expect(newInvoice().serviceDate).toBe('');
    expect(messages(valid({ serviceDate: '' }))).toEqual([msg.required('Date of Service')]);
  });

  it('needs at least one item', () => {
    expect(messages(valid({ lines: [] }))).toContain(msg.required('Item'));
  });

  it('lets a Cancellation Fee on a missed visit go without items', () => {
    expect(messages(valid({ lines: [], invoiceType: 'cancellation_fee', appointment: 'appt-uuid' }))).toEqual([]);
    expect(messages(valid({ lines: [], invoiceType: 'cancellation_fee' }))).toContain(msg.required('Item'));
  });

  it('needs a quantity of at least 1, as a whole number', () => {
    expect(messages(valid({ lines: [{ ...line, quantity: '0' }] }))).toContain(msg.min('Quantity', 1));
    expect(messages(valid({ lines: [{ ...line, quantity: '1.5' }] }))).toContain(msg.invalid('Quantity'));
  });

  it('needs a CPT on an item line but not on a fee line', () => {
    expect(messages(valid({ lines: [{ ...line, procedure: '' }] }))).toContain(msg.select('Item'));
    expect(messages(valid({ lines: [{ ...emptyLine(true), unitPrice: '25' }] }))).toEqual([]);
  });

  it('refuses the same CPT twice on the repeat line, but lets fee lines repeat (KAN-2505)', () => {
    const result = invoiceSchema.safeParse(valid({ lines: [line, { ...line, unitPrice: '50.00' }] }));
    expect(result.success ? [] : result.error.issues.map((i) => [i.path.join('.'), i.message]))
      .toEqual([['lines.1.procedure', '45378 is already an item. Change its quantity instead.']]);
    const fee = { ...emptyLine(true), unitPrice: '25' };
    expect(messages(valid({ lines: [line, fee, fee] }))).toEqual([]);
  });

  it('caps insurance at the subtotal', () => {
    expect(messages(valid({ insurance: '100.00' }))).toEqual([]);
    expect(messages(valid({ insurance: '100.01' }))).toContain(msg.max('Insurance', formatMoney(100, { symbol: true })));
  });

  it('needs a patient and a due date', () => {
    const errors = messages(valid({ patient: '', dueDate: '' }));
    expect(errors).toContain(msg.select('Patient'));
    expect(errors).toContain(msg.required('Due Date'));
  });
});

describe('newInvoiceSchema (Add Invoice)', () => {
  const issues = (values: InvoiceFormValues) => {
    const result = newInvoiceSchema.safeParse(values);
    return result.success ? [] : result.error.issues.map((issue) => issue.message);
  };

  it('needs the provider and the encounter (KAN-2513)', () => {
    expect(issues(valid())).toEqual([msg.select('Rendering Provider'), msg.select('Encounter')]);
    expect(issues(valid({ invoiceType: 'other' as InvoiceFormValues['invoiceType'] }))).toContain(msg.select('Provider Name'));
    expect(issues(valid({ provider: 'provider-uuid', appointment: 'appt-uuid' }))).toEqual([]);
  });
});

describe('invoiceHeadSchema', () => {
  it('checks only the head of a superbill / claim invoice, whose lines are the shares', () => {
    expect(invoiceHeadSchema.safeParse(valid({ insurance: '900.00' })).success).toBe(true);
    expect(invoiceHeadSchema.safeParse(valid({ dueDate: '' })).success).toBe(false);
  });
});

describe('invoiceTotals', () => {
  it('adds lines in cents and never lets insurance pass the subtotal', () => {
    expect(invoiceTotals([{ quantity: '3', unitPrice: '0.10' }, { quantity: '1', unitPrice: '0.20' }], '0.15'))
      .toEqual({ subtotal: 0.5, insurance: 0.15, total: 0.35 });
    expect(invoiceTotals([{ quantity: '1', unitPrice: '50' }], '80')).toEqual({ subtotal: 50, insurance: 50, total: 0 });
  });
});

describe('payloads', () => {
  it('sends a fee line without a procedure and a blank insurance as 0', () => {
    const body = toInvoiceCreate(valid({ lines: [line, { ...emptyLine(true), unitPrice: '25' }] }));
    expect(body.insurance_amount).toBe('0');
    expect(body.appointment).toBeNull();
    expect(body.lines).toEqual([
      { procedure: 'cpt-uuid', description: 'Colonoscopy', quantity: '1', unit_price: '100.00' },
      { procedure: null, description: 'Fee', quantity: '1', unit_price: '25' },
    ]);
  });

  it('leaves lines and insurance out of a header-only edit', () => {
    expect(toInvoiceUpdate(valid(), true)).not.toHaveProperty('lines');
    expect(toInvoiceUpdate(valid(), true)).not.toHaveProperty('insurance_amount');
    expect(toInvoiceUpdate(valid(), false).lines).toHaveLength(1);
    // Every edit sends the date of service.
    expect(toInvoiceUpdate(valid(), false).service_date).toBe('2026-11-20');
    // An encounter's invoice takes a corrected date of service too.
    expect(toInvoiceUpdate({ ...valid({ appointment: 'appt-uuid' }), serviceDate: '2026-11-18' }, false).service_date).toBe('2026-11-18');
    expect(toInvoiceUpdate(valid(), true).service_date).toBe('2026-11-20');
    expect(toInvoiceCreate(valid()).service_date).toBe('2026-11-20');
  });
});

describe('visit invoice review', () => {
  const visit = {
    appointment: 'a1', patient: 'p1', patient_name: 'Priya Raman', patient_mrn: '100', provider: 'd1', provider_name: 'Dr',
    service_date: '2026-06-15', invoice_type: 'self_pay' as const,
    drafts: [
      { billing_practice: 'clinic', billing_practice_name: 'Clinic', lines: [{ procedure: 'c1', code: '45378', description: 'Colonoscopy', quantity: '1.00', unit_price: '500.00', amount: '500.00' }] },
      { billing_practice: 'asc', billing_practice_name: 'ASC', lines: [{ procedure: 'c1', code: '45378', description: 'Colonoscopy (facility fee)', quantity: '1.00', unit_price: '900.00', amount: '900.00' }] },
    ],
  };

  it('opens on every charge of the visit, each line remembering its entity', () => {
    const values = fromVisitDraft(visit);
    expect(values.lines.map((l) => [l.practice, l.unitPrice])).toEqual([['clinic', '500.00'], ['asc', '900.00']]);
    expect([values.patient, values.invoiceType]).toEqual(['p1', 'self_pay']);
    // The visit's payer answered out of network: the review opens as that type, the one the server will save.
    expect(fromVisitDraft({ ...visit, invoice_type: 'out_of_network' }).invoiceType).toBe('out_of_network');
  });

  it("sends each entity its own lines; one added in review joins the first entity's", () => {
    const values = fromVisitDraft(visit);
    values.lines[0].unitPrice = '450.00';
    values.lines.push({ ...emptyLine(true), description: 'Records fee', unitPrice: '25.00' });
    const body = toVisitInvoiceCreate(values, visit);
    expect(body.drafts?.map((d) => [d.billing_practice, d.lines.map((l) => l.unit_price)])).toEqual([
      ['clinic', ['450.00', '25.00']],
      ['asc', ['900.00']],
    ]);
  });

  it('drops an entity whose lines were all removed', () => {
    const values = fromVisitDraft(visit);
    values.lines = values.lines.filter((l) => l.practice !== 'asc');
    expect(toVisitInvoiceCreate(values, visit).drafts?.map((d) => d.billing_practice)).toEqual(['clinic']);
  });
});

describe('a bill line for nothing', () => {
  it('refuses a price of 0', () => {
    const values = { ...newInvoice(), patient: 'p1', lines: [{ ...line, unitPrice: '0' }] };
    const result = invoiceSchema.safeParse(values);
    expect(result.success ? [] : result.error.issues.map((i) => i.message)).toContain(msg.min('Price', formatMoney(0.01, { symbol: true })));
  });
});

describe('a visit with no codes yet', () => {
  it('opens its review on one empty item', () => {
    const values = fromVisitDraft({
      appointment: 'a1', patient: 'p1', patient_name: 'P', patient_mrn: '1', provider: null, provider_name: '',
      service_date: '2026-06-15', drafts: [],
    });
    expect(values.lines).toEqual([emptyLine()]);
  });
});

describe('Add Invoice → Encounter', () => {
  it("loads the encounter's own codes as items, or one empty item when it has none", () => {
    expect(fromVisitBilling([{ procedure: 'c1', code: '45378', description: 'Colonoscopy', quantity: '1.00', unit_price: '500.00' }]))
      .toEqual([{ procedure: 'c1', procedureLabel: '45378 - Colonoscopy', isFee: false, locked: false, practice: '', description: 'Colonoscopy', quantity: '1', unitPrice: '500.00' }]);
    expect(fromVisitBilling([])).toEqual([emptyLine()]);
    // KAN-2606: a code already paid for comes back locked.
    expect(fromVisitBilling([{ procedure: 'c1', description: 'Colonoscopy', quantity: '1.00', unit_price: '500.00', locked: true } as never])[0].locked).toBe(true);
  });
});

describe('fromCancelled', () => {
  const visit = {
    appointment: 'appt-uuid', patient: { uuid: 'patient-uuid' }, provider: { uuid: 'provider-uuid' }, fee_amount: '50.00',
  } as Parameters<typeof fromCancelled>[0];

  it('starts a Cancellation Fee with one code-less fee line priced from the policy', () => {
    const values = fromCancelled(visit);
    expect(values).toMatchObject({ patient: 'patient-uuid', invoiceType: 'cancellation_fee', appointment: 'appt-uuid', provider: 'provider-uuid' });
    expect(values.lines).toEqual([expect.objectContaining({ isFee: true, procedure: '', description: 'Missed appointment fee', unitPrice: '50.00' })]);
    expect(messages(values)).toEqual([]);
  });

  it('leaves the price for the biller when the policy is a percent', () => {
    const values = fromCancelled({ ...visit, fee_amount: null });
    expect(values.lines[0].unitPrice).toBe('');
    expect(messages(values)).not.toEqual([]);
  });
});

describe('invoice providers', () => {
  it('rejects a referring NPI that fails the check digit, and sends all four providers', () => {
    expect(messages(valid({ referringNpi: '1234567890' }))).toContain(msg.invalid('Referring Provider NPI'));
    expect(messages(valid({ referringNpi: '' }))).toEqual([]);
    const body = toInvoiceCreate(valid({ billingProvider: 'b1', provider: 'r1', orderingProvider: '', referringName: ' Dr Outside ', referringNpi: '1234567893' }));
    expect(body).toMatchObject({
      billing_provider: 'b1', provider: 'r1', ordering_provider: null, referring_provider_name: 'Dr Outside', referring_provider_npi: '1234567893',
    });
  });

  it('keeps only the one provider on any type but Self Pay', () => {
    const other = valid({ invoiceType: 'add_on', billingProvider: 'b1', provider: 'r1', orderingProvider: 'o1', referringName: 'Dr Outside', referringNpi: '123' });
    expect(messages(other)).toEqual([]); // the hidden NPI is not checked
    expect(toInvoiceCreate(other)).toMatchObject({
      provider: 'r1', billing_provider: null, ordering_provider: null, referring_provider_name: '', referring_provider_npi: '',
    });
  });
});
