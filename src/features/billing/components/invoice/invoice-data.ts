import type { InvoiceDetail, InvoiceList, InvoiceStatusEnum, InvoiceTypeEnum } from '../../../../sdk/schemas';
import type { ChipTone } from '../../../settings/components/settings-tone-chip';
import { palette } from '../../../../theme/palette';
import { money } from '../billing-format';

export const INVOICE_STATUS_LABEL: Record<InvoiceStatusEnum, string> = {
  pending: 'Unpaid',
  partially_paid: 'Partially Paid',
  paid: 'Paid',
  // KAN-2497: a written-off invoice reads as settled; the amount shows in its own Written Off column.
  written_off: 'Paid',
  cancelled: 'Cancelled',
};

export const INVOICE_STATUS_TONE: Record<string, ChipTone> = {
  Unpaid: 'caution',
  'Partially Paid': 'info',
  Paid: 'success',
  Cancelled: 'neutral',
};

export const INVOICE_TYPE_LABEL: Record<InvoiceTypeEnum, string> = {
  self_pay: 'Self Pay',
  out_of_network: 'Out of Network',
  outstanding_balance: 'Outstanding Balance',
  patient_responsibility: 'Patient Responsibility',
  non_covered: 'Non-Covered Service',
  add_on: 'Add-on Service',
  cancellation_fee: 'Cancellation Fee',
};

/** Invoice type → its dot colour (a dot, not a pill, so Status keeps the pill). */
export const INVOICE_TYPE_COLOR: Record<string, string> = {
  'Self Pay': palette.neutral['40'],
  'Out of Network': palette.warning['50'],
  'Outstanding Balance': palette.warning['50'],
  'Patient Responsibility': palette.warning['50'],
  'Non-Covered Service': palette.informative['50'],
  'Add-on Service': palette.informative['50'],
  'Cancellation Fee': palette.negative.main,
};

/**
 * Types staff raise by hand in Add Invoice — Patient Responsibility only ever comes from a posted remit or a transfer of
 * a processed claim, Outstanding Balance is no longer raised (old rows keep it), and a Cancellation Fee from the Cancelled Appointments tab, where the policy supplies the fee.
 */
export const MANUAL_INVOICE_TYPES = (Object.keys(INVOICE_TYPE_LABEL) as InvoiceTypeEnum[])
  .filter((type) => type !== 'outstanding_balance' && type !== 'patient_responsibility' && type !== 'cancellation_fee');

/** Nothing more can be collected on it. */
export const isClosed = (invoice: Pick<InvoiceList, 'status'>) => invoice.status === 'cancelled' || invoice.status === 'written_off';

/** Money can still be taken: open and something owed. */
export const canCollect = (invoice: Pick<InvoiceList, 'status' | 'balance'>) => !isClosed(invoice) && Number(invoice.balance) > 0;

/** The API's own edit rule (`editable`): pending or partially paid — a paid-for invoice's lines are locked, new ones may be added (KAN-2606). */
export const isEditable = (invoice: Pick<InvoiceList, 'status'>) => invoice.status === 'pending' || invoice.status === 'partially_paid';

/** Money is on it: its lines and insurance stand as paid for (KAN-2606). */
export const linesPaidFor = (invoice: Pick<InvoiceList, 'status' | 'paid_amount'>) => invoice.status !== 'pending' || Number(invoice.paid_amount) > 0;

/** The payment behind the newest allocation still standing (else the newest at all) — what View Receipt opens. */
export function latestPayment(invoice: Pick<InvoiceDetail, 'allocations'>): string | null {
  const live = invoice.allocations.filter((a) => !a.released_at);
  const pool = live.length ? live : invoice.allocations;
  const newest = [...pool].sort((a, b) => b.payment.received_at.localeCompare(a.payment.received_at))[0];
  return newest?.payment.uuid ?? null;
}

/** A split visit's invoice before its EOB is posted: it cannot settle yet. */
export const AWAITING_EOB = 'Awaiting EOB';
export const AWAITING_EOB_TONE: Record<string, ChipTone> = { [AWAITING_EOB]: 'warning' };

/** A visit's own bill (Self Pay, or Out of Network) lists all four providers; every other type keeps the one Provider. */
export const hasProviderRoles = (invoiceType: string) => invoiceType === 'self_pay' || invoiceType === 'out_of_network';

/** The four provider roles an invoice lists, in claim order; each is "Name (NPI …)", or null when unknown. */
export const providerRows = (providers: InvoiceDetail['providers']): [string, string | null][] =>
  (['billing', 'rendering', 'ordering', 'referring'] as const).map((role) => {
    const p = providers[role];
    return [`${role[0].toUpperCase()}${role.slice(1)} Provider`, p ? `${p.name} (NPI ${p.npi || '—'})` : null];
  });

type MoneyInvoice = Pick<InvoiceDetail, 'invoice_type' | 'subtotal' | 'insurance_amount' | 'total' | 'paid_amount' | 'written_off_amount' | 'awaiting_eob' | 'claim'>;

/** What the payer left to adjust away on an invoice made from a claim: what insurance covered, less what it paid. */
export const insuranceAdjustments = (invoice: Pick<InvoiceDetail, 'insurance_amount' | 'claim'>): number =>
  invoice.claim ? Number(invoice.insurance_amount) - Number(invoice.claim.insurance_paid) : 0;

/** Only a Patient Responsibility invoice (made from the remittance) shows what insurance paid and adjusted; every other invoice shows its normal entries. */
export const showsInsuranceBreakdown = (invoice: Pick<InvoiceDetail, 'invoice_type' | 'claim' | 'awaiting_eob'>) =>
  invoice.invoice_type === 'patient_responsibility' && !!invoice.claim && !invoice.awaiting_eob;

/**
 * The invoice's money for the screen's totals panel. A Patient Responsibility invoice reads charges → insurance paid →
 * adjustments → what the patient owes, so every line explains the next (charges − insurance paid − adjustments = patient
 * responsibility, and that − paid = the balance); any other invoice keeps its usual rows.
 */
export function invoiceMoneyRows(invoice: MoneyInvoice, chargesLabel = 'Subtotal'): { label: string; value: string }[] {
  const usd = (value: string | number) => money(Number(value).toFixed(2), { symbol: true });
  const less = (value: string | number) => `-${usd(Math.abs(Number(value)))}`;
  const owed = Number(invoice.written_off_amount) > 0;
  if (showsInsuranceBreakdown(invoice)) {
    const adjusted = insuranceAdjustments(invoice);
    return [
      { label: chargesLabel, value: usd(invoice.subtotal) },
      { label: `Insurance Paid (${invoice.claim!.claim_number})`, value: less(invoice.claim!.insurance_paid) },
      ...(Math.abs(adjusted) >= 0.005 ? [{ label: 'Insurance Adjustments', value: adjusted > 0 ? less(adjusted) : usd(-adjusted) }] : []),
      { label: 'Patient Responsibility', value: usd(invoice.total) },
      ...(Number(invoice.paid_amount) > 0 ? [{ label: 'Paid by Patient', value: less(invoice.paid_amount) }] : []),
      ...(owed ? [{ label: 'Written Off', value: less(invoice.written_off_amount) }] : []),
    ];
  }
  return [
    { label: chargesLabel, value: usd(invoice.subtotal) },
    { label: 'Billed to Insurance', value: usd(invoice.insurance_amount) },
    { label: 'Patient Total', value: usd(invoice.total) },
    { label: 'Paid', value: usd(invoice.paid_amount) },
    ...(owed ? [{ label: 'Written Off', value: usd(invoice.written_off_amount) }] : []),
  ];
}
