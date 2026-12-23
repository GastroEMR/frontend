import type { CollectionReceipt } from '../../hooks/use-collect-receipt';

const cents = (value: number) => Math.round(value * 100) / 100;

/** One invoice the collection paid: how much came from the wallet, how much from the money taken now. */
export interface ReceiptInvoiceRow {
  invoice: string;
  invoiceNumber: string;
  billedBy: string;
  serviceDate: string | null;
  invoiceTotal: number;
  wallet: number;
  payment: number;
  /** What the invoice still owes. */
  due: number;
}

/** Every invoice on the receipt, in the order paid, with its wallet and payment parts side by side. */
export function receiptInvoices(receipt: CollectionReceipt): ReceiptInvoiceRow[] {
  const rows = new Map<string, ReceiptInvoiceRow>();
  const row = (a: CollectionReceipt['wallet_lines'][number]) => {
    const found = rows.get(a.invoice) ?? {
      invoice: a.invoice, invoiceNumber: a.invoice_number, billedBy: a.billed_by, serviceDate: a.service_date ?? null,
      invoiceTotal: Number(a.invoice_total), wallet: 0, payment: 0, due: Number(a.invoice_balance),
    };
    rows.set(a.invoice, found);
    return found;
  };
  receipt.wallet_lines.forEach((a) => { row(a).wallet = cents(row(a).wallet + Number(a.amount)); });
  (receipt.payment?.allocations ?? []).filter((a) => !a.released_at).forEach((a) => {
    const r = row(a as CollectionReceipt['wallet_lines'][number]);
    r.payment = cents(r.payment + Number(a.amount));
  });
  return [...rows.values()];
}

/** The money taken now that no invoice took: it went into the wallet. */
export function addedToWallet(receipt: CollectionReceipt): number {
  if (!receipt.payment) return 0;
  const applied = receipt.payment.allocations.filter((a) => !a.released_at).reduce((sum, a) => sum + Number(a.amount), 0);
  return Math.max(0, cents(Number(receipt.payment.amount) - applied));
}
