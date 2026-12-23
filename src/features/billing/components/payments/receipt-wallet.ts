import type { PaymentAllocation } from '../../../../sdk/schemas';

type WalletPayment = { amount: string; received_at: string; allocations: readonly PaymentAllocation[] };

/** One line of a receipt's Wallet section: money this payment put in the patient's wallet (+) or that left it (−). */
export interface WalletEntry {
  key: string;
  date: string;
  label: string;
  invoiceNumber: string | null;
  /** Signed: added to the wallet is positive, applied from it is negative. */
  amount: number;
}

const cents = (value: number) => Math.round(value * 100) / 100;

/**
 * A payment's wallet history, oldest first: what was left over when it was taken, what came back from a cancelled
 * invoice, and what was later paid from it (`from_credit` allocations). The lines add up to what is still in the
 * wallet from this payment. `heldForVisit`: the leftover is a visit's copay, held for that visit — not wallet money.
 */
export function walletEntries(payment: WalletPayment, heldForVisit = false): WalletEntry[] {
  const direct = payment.allocations.filter((a) => !a.from_credit).reduce((sum, a) => sum + Number(a.amount), 0);
  const added = cents(Number(payment.amount) - direct);
  const entries: WalletEntry[] = [];
  if (added > 0 && !heldForVisit) {
    entries.push({ key: 'added', date: payment.received_at, label: 'Added to wallet', invoiceNumber: null, amount: added });
  }
  payment.allocations.forEach((a, i) => {
    if (a.from_credit) {
      entries.push({ key: `applied-${i}`, date: a.created_at, label: 'Paid from wallet', invoiceNumber: a.invoice_number, amount: -Number(a.amount) });
    }
    if (a.released_at) {
      entries.push({ key: `returned-${i}`, date: a.released_at, label: 'Returned to wallet, invoice cancelled', invoiceNumber: a.invoice_number, amount: Number(a.amount) });
    }
  });
  return entries.sort((a, b) => a.date.localeCompare(b.date));
}

/** What is still in the wallet from this payment: the sum of its wallet lines, never below zero. */
export const walletLeft = (entries: WalletEntry[]) => Math.max(0, cents(entries.reduce((sum, e) => sum + e.amount, 0)));
