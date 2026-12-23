import { z } from 'zod';
import { msg, required, text } from '../../../../lib/field-schemas';
import { formatDate, formatMoney } from '../../../../lib/formatters';
import { PatientPaymentMethodEnum, type InvoiceTypeEnum, type PaymentCreate, type PaymentReasonEnum } from '../../../../sdk/schemas';
import { isMoney } from '../billing-format';

export const PAYMENT_METHOD_LABEL: Record<PatientPaymentMethodEnum, string> = {
  cash: 'Cash',
  card: 'Card',
  check: 'Cheque',
};

export const PAYMENT_REASON_LABEL: Record<PaymentReasonEnum, string> = {
  copay: 'Copay',
  coinsurance: 'Co-insurance',
  deductible: 'Deductible',
  outstanding_balance: 'Outstanding Balance',
  self_pay: 'Self Pay',
  cancellation_fee: 'Cancellation Fee',
  patient_responsibility: 'Patient Responsibility',
};

/** What a visit's check-in payment can be recorded as, in the order the desk is offered them (the API's `VISIT_DUE_REASONS`). */
export const VISIT_DUE_REASONS = ['patient_responsibility', 'copay', 'coinsurance', 'deductible'] as const satisfies readonly PaymentReasonEnum[];
export type VisitDueReason = (typeof VISIT_DUE_REASONS)[number];
export const DEFAULT_VISIT_REASON: VisitDueReason = 'patient_responsibility';

/** How the desk takes the money: the ledger's three, plus Stripe — a card charged online, recorded once Stripe confirms. */
export type CollectMethod = PatientPaymentMethodEnum | 'stripe';

/** How a payment was made, in a line: "Card (Stripe)", "Cheque #1042 · dated 11-05-2026", "Cash". */
export function paymentModeOf(payment: { method: PatientPaymentMethodEnum; processor?: string; reference: string; check_date?: string | null }) {
  if (payment.processor === 'stripe') return 'Card (Stripe)';
  if (payment.method === 'check') {
    return [`Cheque${payment.reference ? ` #${payment.reference}` : ''}`, payment.check_date && `dated ${formatDate(payment.check_date)}`].filter(Boolean).join(' · ');
  }
  return PAYMENT_METHOD_LABEL[payment.method];
}

/** An invoice's payment line in a history: "Wallet" when it was paid from the patient's wallet, else how the payment was made. */
export function allocationModeOf(allocation: { from_credit?: boolean; payment: Parameters<typeof paymentModeOf>[0] }) {
  return allocation.from_credit ? 'Wallet' : paymentModeOf(allocation.payment);
}

/** When an invoice's payment line happened: the day the wallet was applied, else the payment's own day. */
export const allocationAt = (allocation: { from_credit?: boolean; created_at?: string; payment: { received_at: string } }) =>
  allocation.from_credit && allocation.created_at ? allocation.created_at : allocation.payment.received_at;

/** What the reference box is called for each method; cash and Stripe have none (Stripe's id is recorded for us). */
export const REFERENCE_LABEL: Record<CollectMethod, string | null> = {
  cash: null,
  card: 'Terminal Auth Code',
  check: 'Cheque No.',
  stripe: null,
};

/** The per-invoice box in Patient Collection's Record Payment. */
const SPLIT_AMOUNT = 'Amount to Pay';
const WALLET_AMOUNT = 'Amount from Wallet';
/** The smallest payment the desk can record; anything at or below zero (a typed -5 included) is refused with it. */
const MIN_PAYMENT = formatMoney(0.01, { symbol: true });

/**
 * Collect Payment. `balance` is the invoice's balance when the payment is
 * taken against one — more than it is refused (overpayment is credit, a
 * different journey); without an invoice anything above zero is fine and the
 * rest stays as credit. `wallet` is the patient's wallet balance: paying from it (`useWallet`) takes at most that much.
 */
export const paymentSchema = (balance?: number, wallet = 0) => z
  .object({
    // Starts blank: the desk picks one. Checked in `superRefine` below, since the wallet alone needs none.
    method: z.enum(['', 'cash', 'card', 'check', 'stripe'] satisfies (CollectMethod | '')[]),
    // Checked in `superRefine` below, and only when it is typed as one figure: with invoices picked it is just their sum.
    amount: z.string().trim(),
    // Asked for every method; an invoice whose type fixes the reason has it filled in (`REASON_OF_INVOICE_TYPE`).
    reason: z.string(),
    card: z.string(),
    reference: text('Reference', 64),
    // The date written on a check (YYYY-MM-DD); checks only.
    checkDate: z.string(),
    internalNote: text('Internal Note', 2000),
    patientNote: text('Patient Payment Note', 2000),
    // Pay the picked invoices from the patient's wallet instead of cash / card / check: how much of it to use.
    useWallet: z.boolean(),
    walletAmount: z.string().trim(),
    // Patient Collection's Record Payment: the patient's open invoices, the ticked ones paid by the amount typed on each.
    // Empty everywhere else (and when the invoices could not be read): the amount is then typed as one figure.
    // Each row checks itself, so its message shows whatever the other fields are doing.
    splits: z.array(z.object({ invoice: z.string(), on: z.boolean(), amount: z.string().trim(), balance: z.string() }).superRefine((split, ctx) => {
      if (!split.on) return;
      const issue = !split.amount ? msg.required(SPLIT_AMOUNT)
        // A negative or zero amount is refused, not flipped positive; refunds are their own flow.
        // Any minus (-5, --5, 5-, a lone -) reads as a negative amount, so it gets the same message.
        : split.amount.includes('-') || Number(split.amount) <= 0 ? msg.greaterThan(SPLIT_AMOUNT, 0)
        : !isMoney(split.amount) ? msg.invalid(SPLIT_AMOUNT)
        : Number(split.amount) > Number(split.balance) ? msg.max(SPLIT_AMOUNT, formatMoney(Number(split.balance), { symbol: true }))
        : null;
      if (issue) ctx.addIssue({ code: 'custom', path: ['amount'], message: issue });
    })),
  })
  .superRefine((values, ctx) => {
    const picking = values.splits.length > 0;
    if (picking && !values.splits.some((split) => split.on)) {
      ctx.addIssue({ code: 'custom', path: ['splits'], message: msg.select('Invoice') });
    }
    // One invoice with the wallet ticked: Payment Amount is all that is paid now (at most the balance), the wallet
    // takes its part of it and cash / card / check the rest; nothing left, or no amount typed, is the wallet alone.
    // Picked invoices from the wallet take no other payment at all.
    const cap = balance;
    const walletOnly = values.useWallet && (picking || !values.amount || Number(methodAmount(values)) <= 0);
    if (!picking && !walletOnly) {
      const amountIssue = !values.amount ? msg.required('Amount')
        // A minus is a negative amount (KAN-2569): refused as below the minimum, never flipped positive.
        : values.amount.includes('-') || (isMoney(values.amount) && Number(values.amount) <= 0) ? msg.min('Amount', MIN_PAYMENT)
        : !isMoney(values.amount) ? msg.invalid('Amount')
        : cap !== undefined && Number(values.amount) > cap ? msg.max('Amount', formatMoney(cap, { symbol: true }))
        : null;
      if (amountIssue) ctx.addIssue({ code: 'custom', path: ['amount'], message: amountIssue });
    }
    if (values.useWallet) {
      const typed = values.walletAmount;
      // Never more than the wallet holds, nor more than the ticked invoices, the Payment Amount or the balance ask for.
      const owed = picking ? Number(splitTotal(values.splits) || 0)
        : isMoney(values.amount) && Number(values.amount) > 0 ? Number(values.amount) : balance ?? Infinity;
      const issue = !typed ? msg.required(WALLET_AMOUNT)
        : typed.includes('-') || (isMoney(typed) && Number(typed) <= 0) ? msg.greaterThan(WALLET_AMOUNT, 0)
        : !isMoney(typed) ? msg.invalid(WALLET_AMOUNT)
        : Number(typed) > wallet ? msg.max(WALLET_AMOUNT, formatMoney(wallet, { symbol: true }))
        : Number(typed) > owed ? msg.max(WALLET_AMOUNT, formatMoney(owed, { symbol: true }))
        : null;
      if (issue) ctx.addIssue({ code: 'custom', path: ['walletAmount'], message: issue });
      // The wallet alone: no method, reason, cheque or card to check.
      if (walletOnly) return;
    }
    if (!values.method) {
      ctx.addIssue({ code: 'custom', path: ['method'], message: msg.select('Payment Method') });
    }
    if (!values.reason) {
      ctx.addIssue({ code: 'custom', path: ['reason'], message: msg.select('Payment Reason') });
    }
    if (values.method === 'stripe' && Number(methodAmount(values)) > 0 && Number(methodAmount(values)) < 0.5) {
      ctx.addIssue({ code: 'custom', path: ['amount'], message: msg.min('Amount', formatMoney(0.5, { symbol: true })) });
    }
    if (values.method === 'check' && !values.reference) {
      ctx.addIssue({ code: 'custom', path: ['reference'], message: msg.required('Cheque No.') });
    }
    if (values.method === 'check' && !values.checkDate) {
      ctx.addIssue({ code: 'custom', path: ['checkDate'], message: msg.required('Cheque Date') });
    }
  });

export type PaymentFormValues = z.infer<ReturnType<typeof paymentSchema>>;
export type PaymentSplitValues = PaymentFormValues['splits'][number];

/** The ticked invoices' amounts added up, in cents so 0.10 + 0.20 is 0.30; blank when nothing valid is ticked. */
export function splitTotal(splits: readonly PaymentSplitValues[]): string {
  const cents = splits
    .filter((split) => split.on && isMoney(split.amount.trim()))
    .reduce((sum, split) => sum + Math.round(Number(split.amount) * 100), 0);
  return cents > 0 ? (cents / 100).toFixed(2) : '';
}

/** No card chosen yet — several saved cards and none the default, or none saved; nothing is guessed. */
export const NO_CARD = 'none';

/**
 * The card Collect Payment starts on: the default card if it can be used, else the only usable one. With
 * several usable cards and no default, or none at all, nothing is picked (`NO_CARD`).
 */
export function initialCard<C extends { uuid: string; is_default?: boolean }>(cards: readonly C[], usable: (card: C) => boolean): string {
  const usableCards = cards.filter(usable);
  const pick = usableCards.find((card) => card.is_default) ?? (usableCards.length === 1 ? usableCards[0] : undefined);
  return pick ? pick.uuid : NO_CARD;
}

/**
 * The reason a payment on an invoice is recorded under, by the invoice's type — the server sets it the same way
 * (`INVOICE_REASON`): a payment on a Patient Responsibility invoice is recorded (and printed) as Patient Responsibility, one on
 * an Outstanding Balance invoice as Outstanding Balance — never a "Copay".
 * A type with no entry (add-on, non-covered, out-of-network) leaves the reason to the desk.
 */
export const REASON_OF_INVOICE_TYPE: Partial<Record<InvoiceTypeEnum, PaymentReasonEnum>> = {
  self_pay: 'self_pay',
  cancellation_fee: 'cancellation_fee',
  outstanding_balance: 'outstanding_balance',
  patient_responsibility: 'patient_responsibility',
};

/**
 * The reason for a payment on several picked invoices: the one their types share. Nothing when none is ticked, when
 * the types say different things, or when one of them leaves the reason to the desk — the desk then selects it.
 */
export function sharedReason(types: readonly InvoiceTypeEnum[]): PaymentReasonEnum | undefined {
  const reasons = new Set(types.map((type) => REASON_OF_INVOICE_TYPE[type]));
  const [only] = reasons;
  return reasons.size === 1 ? only : undefined;
}

export const newPayment = (amount?: string): PaymentFormValues => ({
  method: '',
  amount: amount ?? '',
  reason: '',
  card: '',
  reference: '',
  checkDate: '',
  internalNote: '',
  patientNote: '',
  useWallet: false,
  walletAmount: '',
  splits: [],
});

/**
 * What a checked form pays, by source: from the wallet, and by cash / card / check. Picked invoices from the wallet, or
 * one invoice's wallet with no amount typed, take nothing by the method — the same rule `paymentSchema` applies.
 */
export function paymentParts(values: PaymentFormValues): { wallet: number; method: number } {
  const wallet = values.useWallet && isMoney(values.walletAmount) ? Number(values.walletAmount) : 0;
  const walletOnly = values.useWallet && values.splits.length > 0;
  return { wallet, method: walletOnly ? 0 : Number(methodAmount(values)) };
}

/**
 * What cash / card / check takes: the Payment Amount, less the wallet's part when one invoice is paid partly from the
 * wallet ($10 with $4 from the wallet is $6; with $10 from it, nothing). '' when no amount is typed.
 */
export function methodAmount(values: Pick<PaymentFormValues, 'amount' | 'useWallet' | 'walletAmount' | 'splits'>): string {
  if (!isMoney(values.amount)) return values.amount;
  const wallet = values.useWallet && !values.splits.length && isMoney(values.walletAmount) ? Number(values.walletAmount) : 0;
  return wallet ? Math.max(0, (Math.round(Number(values.amount) * 100) - Math.round(wallet * 100)) / 100).toFixed(2) : values.amount;
}

/**
 * The wallet amount spread over the ticked invoices in order, each up to what was typed on it: `{ invoice, amount }`
 * per invoice that gets some. In cents, so 0.10 + 0.20 is 0.30. Any of the wallet may pay any invoice.
 */
export function walletSplits(splits: readonly PaymentSplitValues[], walletAmount: string): { invoice: string; amount: string }[] {
  let left = Math.round(Number(walletAmount) * 100);
  return splits.filter((split) => split.on && isMoney(split.amount)).flatMap((split) => {
    const part = Math.min(left, Math.round(Number(split.amount) * 100));
    if (part <= 0) return [];
    left -= part;
    return [{ invoice: split.invoice, amount: (part / 100).toFixed(2) }];
  });
}

/** Stripe's body: the amount, and the saved card to charge now — none picked opens Stripe Checkout instead. */
export const toStripePayment = (values: PaymentFormValues) => ({
  amount: methodAmount(values),
  card: values.card && values.card !== NO_CARD ? values.card : null,
  reason: values.reason as PaymentReasonEnum,
});

export const toPaymentCreate = (values: PaymentFormValues, patient: string, invoice?: string, appointment?: string): PaymentCreate => ({
  patient,
  amount: methodAmount(values),
  method: values.method as PatientPaymentMethodEnum,
  reason: values.reason as PaymentReasonEnum,
  // Only the chosen method's own fields go: a card picked, then Cash chosen, is not a card payment.
  reference: values.method === 'cash' ? '' : values.reference,
  check_date: values.method === 'check' ? values.checkDate : null,
  card: values.method === 'card' && values.card && values.card !== NO_CARD ? values.card : null,
  internal_note: values.internalNote,
  patient_note: values.patientNote,
  ...(invoice ? { invoices: [invoice] } : {}),
  // The desk's own split: this much on each ticked invoice (they add up to `amount`).
  ...(!invoice && values.splits.some((split) => split.on)
    ? { allocations: values.splits.filter((split) => split.on).map((split) => ({ invoice: split.invoice, amount: split.amount })) }
    : {}),
  // A visit's copay taken at check-in: on the visit, so billing counts it as collected for it.
  ...(appointment ? { appointment } : {}),
});

/** Cancel / write off / send to agency: one required line of why (or to whom). */
export const reasonSchema = (label: string) => z.object({
  reason: required(label).max(255, msg.maxLength(label, 255)),
});

export type ReasonFormValues = z.infer<ReturnType<typeof reasonSchema>>;
