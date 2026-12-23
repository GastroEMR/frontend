import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { mutator } from '../../../api/sdk-mutator';
import { formatDate } from '../../../lib/formatters';
import { PAYMENT_REASON_LABEL } from '../../billing/components/payments/payment-schema';
import { getPatientsRetrieveQueryKey } from '../../../sdk/patients';
import {
  useBillingPatientsBillingSummaryRetrieve,
  useBillingPatientsClaimsList,
  useBillingPatientsEncounterPaymentsList,
  useBillingPatientsEstimatesList,
  useBillingPatientsInvoicesList,
  useBillingPatientsLedgerRetrieve,
  useBillingPatientsLedgerVisitsList,
  useBillingPatientsPaymentsList,
} from '../../../sdk/billing-patient-chart';
import type { Payment, PaymentAllocation } from '../../../sdk/schemas';
import type { PageParams } from './use-chart-page';

/** The chart's Billing tab: the ledger (summary + entries) for one patient. */
export function usePatientLedger(patientUuid: string) {
  const query = useBillingPatientsLedgerRetrieve(patientUuid, { query: { enabled: !!patientUuid } });
  return {
    summary: query.data?.data.summary,
    entries: query.data?.data.entries ?? [],
    isLoading: query.isLoading,
    isError: query.isError,
  };
}

/** The same ledger by appointment: one per visit, newest first, the account's own rows (no visit) last. */
export function usePatientVisitLedgers(patientUuid: string, enabled: boolean) {
  const query = useBillingPatientsLedgerVisitsList(patientUuid, { query: { enabled: enabled && !!patientUuid } });
  return { ledgers: query.data?.data ?? [], isLoading: query.isLoading, isError: query.isError };
}

/** The totals above the Invoices, Claims and Patient Payment tabs — over all of the patient's, not the page shown. */
export function usePatientBillingSummary(patientUuid: string, enabled: boolean) {
  const query = useBillingPatientsBillingSummaryRetrieve(patientUuid, { query: { enabled: enabled && !!patientUuid } });
  return { totals: query.data?.data, isLoading: query.isLoading };
}

const page = <T,>(data: { results: T[]; count: number } | undefined, isLoading: boolean, isError: boolean) => ({
  rows: data?.results ?? [],
  count: data?.count ?? 0,
  isLoading,
  isError,
});

const OPTS = (patientUuid: string, enabled: boolean) => ({ query: { enabled: enabled && !!patientUuid, placeholderData: keepPreviousData } });

/** One page of the patient's invoices / claims / payments / saved estimates; only the open tab fetches. */
export function usePatientInvoices(patientUuid: string, params: PageParams, enabled: boolean) {
  const q = useBillingPatientsInvoicesList(patientUuid, params, OPTS(patientUuid, enabled));
  return page(q.data?.data, q.isLoading, q.isError);
}

export function usePatientClaims(patientUuid: string, params: PageParams, enabled: boolean) {
  const q = useBillingPatientsClaimsList(patientUuid, params, OPTS(patientUuid, enabled));
  return page(q.data?.data, q.isLoading, q.isError);
}

export function usePatientPayments(patientUuid: string, params: PageParams, enabled: boolean) {
  const q = useBillingPatientsPaymentsList(patientUuid, params, OPTS(patientUuid, enabled));
  return page(q.data?.data, q.isLoading, q.isError);
}

export function usePatientEstimates(patientUuid: string, params: PageParams, enabled: boolean) {
  const q = useBillingPatientsEstimatesList(patientUuid, params, OPTS(patientUuid, enabled));
  return page(q.data?.data, q.isLoading, q.isError);
}

// TODO(sdk:gen): the API now sends these fields and the refund endpoint; once the SDK is regenerated, drop the two
// types below and swap `refundCredit` for the generated `useBillingPatientsRefundCreditCreate`.
type Allocation = PaymentAllocation & { from_credit?: boolean; created_at?: string };
type CreditPayment = Payment & { refunded_amount?: string; refunded_at?: string | null; copay_released_at?: string | null };

const VISIT_DUE_REASONS: string[] = ['copay', 'coinsurance', 'deductible', 'patient_responsibility'];
/** Collected for a visit at check-in and still held for it (backend `invoices.is_visit_copay`): shown against the
 * appointment, not credit, until the visit is cancelled / a no-show or its last payer posts. */
export const isHeldVisitCopay = (p: Pick<CreditPayment, 'reason' | 'appointment' | 'copay_released_at'>) =>
  VISIT_DUE_REASONS.includes(p.reason) && !!p.appointment && !p.copay_released_at;

/** The visit(s) a payment was for, as "date · type". A check-in copay names its appointment; a payment taken on a
 * visit's invoice (self pay, Make Payment) has none of its own, so it names the visits of the invoices it paid. */
export const paymentVisits = (p: Pick<Payment, 'appointment' | 'allocations'>): string => {
  const label = (date: string | null | undefined, type: string | undefined) => [date ? formatDate(date) : '', type].filter(Boolean).join(' · ');
  if (p.appointment) return label(p.appointment.start_datetime, p.appointment.appointment_type);
  const all = p.allocations as Allocation[];
  const live = all.filter((a) => !a.released_at);
  // An invoice with no appointment type is a hand-made one, not a visit.
  const visits = (live.length ? live : all).filter((a) => a.appointment_type);
  return [...new Set(visits.map((a) => label(a.service_date, a.appointment_type)))].join(', ');
};

/** One line of the credit's history: money into the wallet (Credit) or out of it (Debit). */
export interface CreditEntry {
  key: string;
  date: string;
  /** `added`: what a payment did not pay at once; `returned`: a cancelled invoice gave its payment back;
   * `paid`: the wallet paid an invoice; `refund`: credit handed back to the patient. */
  kind: 'added' | 'returned' | 'paid' | 'refund';
  description: string;
  invoiceNumber: string;
  receiptNumber: string | null;
  amount: number;
  /** Credit on hand after this line. */
  balance: number;
}

export const isCreditIn = (entry: Pick<CreditEntry, 'kind'>) => entry.kind === 'added' || entry.kind === 'returned';

// On the same instant money comes in before it is spent or handed back.
const ORDER: Record<CreditEntry['kind'], number> = { added: 0, returned: 1, paid: 2, refund: 3 };
const cents = (value: number) => Math.round(value * 100) / 100;
/** The refund a row belongs to: its group, else (a row from before groups) the row itself. */
const refundKey = (r: Pick<PaymentRefundRow, 'uuid' | 'refund_group'>) => r.refund_group ?? r.uuid;
const refundedOf = (p: CreditPayment) => Number(p.refunded_amount ?? 0);

/**
 * The wallet's history, newest first, each line with what was left after it — the top line ends at the banner's
 * Credit (backend `patient_balance`: paid − refunded − applied, a copay held for its visit included). Per payment:
 * what it did not pay at once comes in, each invoice the wallet paid goes out, each cancelled invoice gives its part
 * back, and each refund goes out. `refunds` are the refund rows (one per refund); without them a payment's refunds
 * show as one line.
 */
export const creditLedger = (payments: CreditPayment[], refunds?: Pick<PaymentRefundRow, 'uuid' | 'refund_group' | 'amount' | 'refunded_at' | 'payment'>[]): CreditEntry[] => {
  const counted = payments.filter((p) => p.status === 'succeeded');
  const ids = new Set(counted.map((p) => p.uuid));
  const lines: Omit<CreditEntry, 'balance'>[] = counted.flatMap((p) => {
    const allocations = p.allocations as Allocation[];
    const direct = allocations.filter((a) => !a.from_credit).reduce((sum, a) => sum + Number(a.amount), 0);
    const added = cents(Number(p.amount) - direct);
    const reason = PAYMENT_REASON_LABEL[p.reason] ?? 'Payment';
    const held = isHeldVisitCopay(p) && p.appointment ? ` · held for ${formatDate(p.appointment.start_datetime)} visit` : '';
    // Money into the wallet and a refund have no receipt of their own; a wallet payment names the payment it came from.
    const base = { invoiceNumber: '', receiptNumber: null };
    return [
      ...(added > 0 ? [{ ...base, key: p.uuid, date: p.received_at, kind: 'added' as const, description: `${reason} added to wallet${held}`, amount: added }] : []),
      ...allocations.flatMap((a, i) => [
        ...(a.from_credit ? [{
          ...base, receiptNumber: p.receipt_number, key: `${p.uuid}-paid-${i}`, date: a.created_at ?? p.received_at, kind: 'paid' as const,
          description: `Paid ${a.invoice_number || 'invoice'} from wallet`, invoiceNumber: a.invoice_number, amount: Number(a.amount),
        }] : []),
        ...(a.released_at ? [{
          ...base, key: `${p.uuid}-returned-${i}`, date: a.released_at, kind: 'returned' as const,
          description: `Returned to wallet · ${a.invoice_number || 'invoice'} cancelled`, invoiceNumber: a.invoice_number, amount: Number(a.amount),
        }] : []),
      ]),
      ...(!refunds && refundedOf(p) > 0 ? [{
        ...base, key: `${p.uuid}-refund`, date: p.refunded_at ?? p.received_at, kind: 'refund' as const,
        description: 'Refunded to patient', amount: refundedOf(p),
      }] : []),
    ];
  });
  // One refund taken from several payments is one line: its rows share `refund_group`.
  const grouped = new Map<string, Omit<CreditEntry, 'balance'>>();
  (refunds ?? []).filter((r) => ids.has(r.payment.uuid)).forEach((r) => {
    const key = refundKey(r);
    const line = grouped.get(key) ?? {
      key: `refund-${key}`, date: r.refunded_at, kind: 'refund' as const, description: 'Refunded to patient',
      invoiceNumber: '', receiptNumber: null, amount: 0,
    };
    line.amount = cents(line.amount + Number(r.amount));
    grouped.set(key, line);
  });
  lines.push(...grouped.values());
  lines.sort((a, b) => a.date.localeCompare(b.date) || ORDER[a.kind] - ORDER[b.kind]);
  let balance = 0;
  return lines.map((line) => {
    balance = cents(balance + (isCreditIn(line) ? line.amount : -line.amount));
    return { ...line, balance };
  }).reverse();
};


/** The history behind the banner's Credit. */
export function usePatientCreditEntries(patientUuid: string) {
  // shortcut: one 200-row page (the API's max) — a patient with more payments than that is not real yet.
  const q = useBillingPatientsPaymentsList(patientUuid, { page: 1, page_size: 200 });
  const refunds = useRefundRows(patientUuid, true);
  // A refused or failed refunds read still lists the credit: each payment's refunds then show as one line.
  const rows = refunds.isSuccess ? refunds.rows : undefined;
  return {
    entries: creditLedger(q.data?.data.results ?? [], rows),
    isLoading: q.isLoading || refunds.isLoading,
    isError: q.isError,
  };
}

/**
 * One refund as `GET /api/billing/patients/<uuid>/refunds/` returns it: a payment refunded twice is two of these.
 * TODO(sdk:gen): typed here until the SDK has `PaymentRefund` and `useBillingPatientsRefundsList` — then swap.
 */
export interface PaymentRefundRow {
  uuid: string;
  /** One refund taken from several payments: its rows share this id (older API: absent, each row its own refund). */
  refund_group?: string;
  amount: string;
  refunded_at: string;
  source: 'desk' | 'stripe';
  refunded_by: string;
  payment: Payment;
}

/** One payment a refund came out of, and how much. */
export interface RefundPart {
  payment: Payment;
  amount: number;
}

/** One line of Refund Entries: one refund, however many payments it came out of, and every invoice they paid. */
export interface RefundEntry {
  key: string;
  refundedAt: string;
  amount: number;
  source: string;
  refundedBy: string;
  parts: RefundPart[];
  /** `INV-0001 · $40.00` per invoice the payments paid; `(wallet)` when its credit paid it, `(cancelled)` once given back. */
  invoices: string[];
}

const usd = (value: string | number) => `$${Number(value).toFixed(2)}`;

/** Each invoice a payment paid, as Refund Entries names it. */
export const invoicesPaid = (payment: Payment): string[] => (payment.allocations as Allocation[]).map((a) =>
  [`${a.invoice_number || 'Invoice'} · ${usd(a.amount)}`, a.from_credit ? '(wallet)' : '', a.released_at ? '(cancelled)' : '']
    .filter(Boolean).join(' '));

/** Every refund entry, newest first as the API sends them: the rows of one refund (taken from several payments) are
 * one entry with their sum, each payment it came from listed; two refunds of one payment stay two entries. */
export const refundEntries = (rows: PaymentRefundRow[]): RefundEntry[] => {
  const entries = new Map<string, RefundEntry>();
  rows.forEach((r) => {
    const key = refundKey(r);
    const entry = entries.get(key) ?? {
      key, refundedAt: r.refunded_at, amount: 0, source: r.source === 'stripe' ? 'Stripe' : 'Desk',
      refundedBy: r.refunded_by, parts: [], invoices: [],
    };
    entry.amount = cents(entry.amount + Number(r.amount));
    entry.parts.push({ payment: r.payment, amount: Number(r.amount) });
    entry.invoices.push(...invoicesPaid(r.payment));
    entries.set(key, entry);
  });
  return [...entries.values()];
};

const refundsUrl = (uuid: string) => `/api/billing/patients/${uuid}/refunds/`;

function useRefundRows(patientUuid: string, enabled: boolean) {
  // shortcut: one 200-row page (the API's max), as the credit's history does.
  const q = useQuery({
    queryKey: [refundsUrl(patientUuid), { page_size: 200 }],
    queryFn: ({ signal }) => mutator<{ data: { results: PaymentRefundRow[] } }>(`${refundsUrl(patientUuid)}?page_size=200`, { signal }),
    enabled: enabled && !!patientUuid,
  });
  return { rows: q.data?.data.results ?? [], isLoading: q.isLoading, isError: q.isError, isSuccess: q.isSuccess };
}

/** The Refunded tile's entries; fetched only while its dialog is open. A refund refreshes it (every `/api/billing/` read). */
export function usePatientRefunds(patientUuid: string, enabled: boolean) {
  const q = useRefundRows(patientUuid, enabled);
  return { entries: refundEntries(q.rows), isLoading: q.isLoading, isError: q.isError };
}

const refundCredit = ({ uuid, amount }: { uuid: string; amount: string }) =>
  mutator<{ data: { credit: string } }>(`/api/billing/patients/${uuid}/refund-credit/`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ amount }),
  });

/** Hand back part of the patient's credit; every billing read and the chart's banner refresh after. */
export function useRefundCredit(patientUuid: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (amount: string) => refundCredit({ uuid: patientUuid, amount }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ predicate: (query) => String(query.queryKey[0]).startsWith('/api/billing/') });
      void queryClient.invalidateQueries({ queryKey: getPatientsRetrieveQueryKey(patientUuid) });
    },
  });
}

/** The patient's visits, one row each with its total / paid / due and every payment (insurance and self pay); whole and unpaged, like the ledger. */
export function usePatientEncounterPayments(patientUuid: string, enabled: boolean) {
  const q = useBillingPatientsEncounterPaymentsList(patientUuid, { query: { enabled: enabled && !!patientUuid } });
  return { rows: q.data?.data ?? [], isLoading: q.isLoading, isError: q.isError };
}
