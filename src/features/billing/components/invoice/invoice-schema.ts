import dayjs from '../../../../lib/dayjs';
import { z } from 'zod';
import { msg, optionalShape, required, requiredDate, requiredSelect, requiredShape, text } from '../../../../lib/field-schemas';
import { formatMoney } from '../../../../lib/formatters';
import type { CancelledAppointment, InvoiceCreate, InvoiceDetail, InvoiceTypeEnum, PatchedInvoiceUpdate, VisitInvoiceDrafts, VisitSelfPayLine } from '../../../../sdk/schemas';
import { npiOk } from '../../../../lib/billing-formats';
import { isMoney } from '../billing-format';
import { hasProviderRoles, linesPaidFor } from './invoice-data';

const MAX_QUANTITY = 99999;

/** Whole cents, so 0.1 + 0.2 never shows as 0.30000000000000004. */
const cents = (value: string | number) => Math.round((Number(value) || 0) * 100);

const lineSchema = z
  .object({
    /** A CPT / HCPCS from the code master; blank on a free "Fee" line. */
    procedure: z.string(),
    /** What the item picker shows before any search ("45378 - Colonoscopy"). */
    procedureLabel: z.string(),
    isFee: z.boolean(),
    /** Already paid for on the visit's invoice (KAN-2606): shown, never changed or removed. */
    locked: z.boolean().optional(),
    /** The entity that bills the line on a visit's invoice (Clinic / ASC practice uuid); blank elsewhere. */
    practice: z.string(),
    description: required('Description').max(255, msg.maxLength('Description', 255)),
    quantity: requiredShape((value) => /^\d+$/.test(value), 'Quantity')
      .refine((value) => Number(value) >= 1, msg.min('Quantity', 1))
      .refine((value) => Number(value) <= MAX_QUANTITY, msg.max('Quantity', MAX_QUANTITY)),
    // A bill line for nothing is not a line: at least a cent.
    unitPrice: requiredShape(isMoney, 'Price').refine((value) => Number(value) > 0, msg.min('Price', formatMoney(0.01, { symbol: true }))),
  })
  .refine((line) => line.isFee || line.procedure !== '', { path: ['procedure'], message: msg.select('Item') });

export type InvoiceLineValues = z.infer<typeof lineSchema>;

/** Subtotal, insurance (never above the subtotal) and what is left on the patient — the foot of the document. */
export function invoiceTotals(lines: Pick<InvoiceLineValues, 'quantity' | 'unitPrice'>[], insurance: string) {
  const subtotal = lines.reduce((sum, line) => sum + Math.round((Number(line.quantity) || 0) * cents(line.unitPrice)), 0);
  const covered = Math.min(Math.max(0, cents(insurance)), subtotal);
  return { subtotal: subtotal / 100, insurance: covered / 100, total: (subtotal - covered) / 100 };
}

const headSchema = z.object({
  patient: requiredSelect('Patient'),
  invoiceType: requiredSelect('Invoice Type'),
  /** The visit the invoice is for: the missed one on a Cancellation Fee, an optional encounter on the other types. */
  appointment: z.string(),
  /** Rendering provider. */
  provider: z.string(),
  billingProvider: z.string(),
  orderingProvider: z.string(),
  /** Free text: the referrer is usually outside the practice. */
  referringName: text('Referring Provider Name', 120),
  referringNpi: z.string(),
  dueDate: requiredDate('Due Date'),
  /** Filled from the encounter when one is picked (still editable on Add Invoice); typed in on an invoice for no visit. */
  serviceDate: requiredDate('Date of Service'),
  note: text('Invoice Note', 2000),
});

/** The Referring Provider NPI is checked only where it shows: on a Self Pay invoice. */
const checkReferringNpi = (values: { invoiceType: string; referringNpi: string }, ctx: z.RefinementCtx) => {
  const npi = values.referringNpi.trim();
  if (hasProviderRoles(values.invoiceType) && npi && !npiOk(npi)) {
    ctx.addIssue({ code: 'custom', path: ['referringNpi'], message: msg.invalid('Referring Provider NPI') });
  }
};

export const invoiceSchema = headSchema
  .extend({
    insurance: optionalShape(isMoney, 'Insurance'),
    lines: z.array(lineSchema),
  })
  .superRefine((values, ctx) => {
    // A Cancellation Fee on a missed visit may leave the items empty: the API bills that visit's fee.
    const feeFromVisit = values.invoiceType === 'cancellation_fee' && values.appointment !== '';
    if (!values.lines.length && !feeFromVisit) {
      ctx.addIssue({ code: 'custom', path: ['lines'], message: msg.required('Item') });
    }
    // A CPT / HCPCS is one item: more of it is its quantity (KAN-2505). The repeat is flagged, not the first.
    const seen = new Set<string>();
    values.lines.forEach((line, index) => {
      if (line.isFee || !line.procedure) return;
      if (seen.has(line.procedure)) {
        const code = (line.procedureLabel || line.description).split(' - ')[0];
        ctx.addIssue({ code: 'custom', path: ['lines', index, 'procedure'], message: `${code} is already an item. Change its quantity instead.` });
      }
      seen.add(line.procedure);
    });
    const subtotal = invoiceTotals(values.lines, '0').subtotal;
    if (cents(values.insurance) > Math.round(subtotal * 100)) {
      ctx.addIssue({ code: 'custom', path: ['insurance'], message: msg.max('Insurance', formatMoney(subtotal, { symbol: true })) });
    }
    checkReferringNpi(values, ctx);
  });

/** Add Invoice: the provider and the encounter it bills are required too (KAN-2513). */
export const newInvoiceSchema = invoiceSchema.superRefine((values, ctx) => {
  const providerLabel = hasProviderRoles(values.invoiceType) ? 'Rendering Provider' : 'Provider Name';
  if (!values.provider) ctx.addIssue({ code: 'custom', path: ['provider'], message: msg.select(providerLabel) });
  if (!values.appointment) ctx.addIssue({ code: 'custom', path: ['appointment'], message: msg.select('Encounter') });
});

/**
 * An invoice built from a superbill or a claim: its lines and insurance follow
 * that source (a patient-share invoice's lines are the shares, its subtotal the
 * full charge), so only the head is checked — and only the head is sent.
 */
export const invoiceHeadSchema = headSchema.extend({
  insurance: z.string(),
  lines: z.array(z.custom<InvoiceLineValues>()),
}).superRefine(checkReferringNpi);

export type InvoiceFormValues = z.infer<typeof invoiceSchema>;

export const emptyLine = (isFee = false): InvoiceLineValues => ({
  procedure: '',
  procedureLabel: '',
  isFee,
  practice: '',
  description: isFee ? 'Fee' : '',
  quantity: '1',
  unitPrice: '',
});

/** A new invoice: due in 30 days, one empty item, no note. */
export const newInvoice = (): InvoiceFormValues => ({
  patient: '',
  invoiceType: 'self_pay',
  appointment: '',
  provider: '',
  billingProvider: '',
  orderingProvider: '',
  referringName: '',
  referringNpi: '',
  dueDate: dayjs().add(30, 'day').format('YYYY-MM-DD'),
  serviceDate: '',
  insurance: '',
  note: '',
  lines: [emptyLine()],
});

export const fromInvoice = (invoice: InvoiceDetail): InvoiceFormValues => ({
  patient: invoice.patient.uuid,
  invoiceType: invoice.invoice_type,
  appointment: invoice.appointment ?? '',
  provider: invoice.provider?.uuid ?? '',
  billingProvider: invoice.billing_provider?.uuid ?? '',
  orderingProvider: invoice.ordering_provider?.uuid ?? '',
  referringName: invoice.referring_provider_name,
  referringNpi: invoice.referring_provider_npi,
  dueDate: invoice.due_date,
  serviceDate: invoice.service_date ?? '',
  insurance: Number(invoice.insurance_amount) ? invoice.insurance_amount : '',
  note: invoice.note,
  lines: invoice.lines.map((line) => ({
    procedure: line.procedure ?? '',
    procedureLabel: line.code ? `${line.code} - ${line.description}` : '',
    isFee: !line.procedure,
    locked: linesPaidFor(invoice),  // KAN-2606: a paid-for line stays as it is
    practice: '',
    description: line.description,
    quantity: String(Math.round(Number(line.quantity))),
    unitPrice: line.unit_price,
  })),
});

/**
 * Cancelled Appointments → Generate Invoice: a Cancellation Fee for the missed visit, one fee line with no
 * procedure code, priced from the cancellation policy. A percent policy has no amount, so the price starts empty.
 */
export const fromCancelled = (visit: CancelledAppointment): InvoiceFormValues => ({
  ...newInvoice(),
  patient: visit.patient.uuid,
  invoiceType: 'cancellation_fee',
  appointment: visit.appointment,
  serviceDate: dayjs(visit.start_datetime).format('YYYY-MM-DD'),
  provider: visit.provider.uuid,
  lines: [{ ...emptyLine(true), description: 'Missed appointment fee', unitPrice: visit.fee_amount ?? '' }],
});

/** Generate Invoice's review: the visit's charges, every line editable, before anything is billed. */
export const fromVisitDraft = (visit: VisitInvoiceDrafts): InvoiceFormValues => {
  const values: InvoiceFormValues = {
    ...newInvoice(),
    patient: visit.patient,
    // Out of Network when the payer answered so for the visit; the server decides and saves the same type.
    invoiceType: visit.invoice_type,
    appointment: visit.appointment,
    serviceDate: visit.service_date,
    provider: visit.provider ?? '',
    lines: visit.drafts.flatMap((draft) => draft.lines.map((line) => ({
      procedure: line.procedure ?? '',
      procedureLabel: line.code ? `${line.code} - ${line.description}` : '',
      isFee: !line.procedure,
      practice: draft.billing_practice ?? '',
      description: line.description,
      quantity: String(Math.round(Number(line.quantity))),
      unitPrice: line.unit_price,
    }))),
  };
  // No CPT on the encounter yet: start with one empty item to pick the code in.
  return values.lines.length ? values : { ...values, lines: [emptyLine()] };
};

/** An encounter's own codes (Add Invoice → Encounter) as the form's items; one empty item when it has none yet. */
export const fromVisitBilling = (rows: readonly VisitSelfPayLine[]): InvoiceLineValues[] => (rows.length ? rows.map((row) => ({
  procedure: row.procedure ?? '',
  procedureLabel: row.code ? `${row.code} - ${row.description}` : '',
  isFee: !row.procedure,
  locked: 'locked' in row && !!row.locked,
  practice: '',
  description: row.description,
  quantity: String(Math.max(1, Math.round(Number(row.quantity)))),
  unitPrice: row.unit_price,
})) : [emptyLine()]);

export const toInvoiceLines = (lines: InvoiceLineValues[]) => lines.map((line) => ({
  procedure: line.isFee ? null : line.procedure,
  description: line.description,
  quantity: line.quantity,
  unit_price: line.unitPrice,
}));

/** The billing / ordering / referring providers as the API takes them (rendering travels as `provider`). */
const toProviderFields = (values: InvoiceFormValues) => {
  const roles = hasProviderRoles(values.invoiceType); // other types keep only the one provider: clear the rest
  return {
    billing_provider: roles ? values.billingProvider || null : null,
    ordering_provider: roles ? values.orderingProvider || null : null,
    referring_provider_name: roles ? values.referringName.trim() : '',
    referring_provider_npi: roles ? values.referringNpi.trim() : '',
  };
};

/** The manual-invoice body (§8.1 E). */
export const toInvoiceCreate = (values: InvoiceFormValues): InvoiceCreate => ({
  patient: values.patient,
  invoice_type: values.invoiceType as InvoiceTypeEnum,
  appointment: values.appointment || null,
  provider: values.provider || null,
  ...toProviderFields(values),
  due_date: values.dueDate,
  service_date: values.serviceDate,
  insurance_amount: values.insurance || '0',
  note: values.note,
  lines: toInvoiceLines(values.lines),
});

/**
 * The reviewed visit invoice: lines back to their entity's invoice (Clinic / ASC);
 * a line added in review joins the first entity's.
 */
export const toVisitInvoiceCreate = (values: InvoiceFormValues, visit: VisitInvoiceDrafts): InvoiceCreate => {
  const first = visit.drafts[0]?.billing_practice ?? '';
  const practices = [...new Set([first, ...visit.drafts.map((d) => d.billing_practice ?? '')])];
  return {
    appointment: visit.appointment,
    drafts: practices
      .map((practice) => ({
        billing_practice: practice || null,
        provider: values.provider || null,
        ...toProviderFields(values),
        due_date: values.dueDate,
        note: values.note,
        lines: toInvoiceLines(values.lines.filter((line) => (line.practice || first) === practice)),
      }))
      .filter((draft) => draft.lines.length > 0),
  };
};

/**
 * An edit. An invoice made from a claim (a patient share or transfer) follows
 * it: only its header can change there (the API answers 409 otherwise), so its
 * lines and insurance are not sent.
 */
export const toInvoiceUpdate = (values: InvoiceFormValues, headerOnly: boolean): PatchedInvoiceUpdate => ({
  provider: values.provider || null,
  ...toProviderFields(values),
  due_date: values.dueDate,
  // Any invoice's date of service can be corrected, an encounter's included.
  service_date: values.serviceDate,
  note: values.note,
  ...(headerOnly ? {} : { insurance_amount: values.insurance || '0', lines: toInvoiceLines(values.lines) }),
});
