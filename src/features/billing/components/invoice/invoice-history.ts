/** Which receipt an invoice's transaction opens: one payment's, or the Collect Payment receipt of wallet + payment. */
export interface HistoryReceipt { kind: 'payment' | 'collection'; uuid: string }

/** One payment line on the invoice, before lines paid on the same Collect Payment are put together. */
export interface PaidPart {
  at: string;
  /** "Wallet", "Cash", "Card", "Check". */
  source: string;
  amount: number;
  /** The rest of the line: how it was paid, the receipt the wallet money came from. */
  detail: string;
  receipt: HistoryReceipt;
  /** The Collect Payment receipt it was paid on (TODO(sdk:gen): `PaymentAllocation.collection_receipt`); null outside Collect Payment. */
  collection: string | null;
}

export interface PaidEvent {
  at: string;
  title: string;
  detail: string;
  amount: number;
  receipt: HistoryReceipt;
}

const usd = (value: number) => `$${value.toFixed(2)}`;
const cents = (value: number) => Math.round(value * 100) / 100;

/**
 * The invoice's payment lines, with every part paid on one Collect Payment (the wallet and the cash / card / check
 * taken with it) as one line: "Payment received · Wallet + Cash", their sum, and its combined receipt. A part paid
 * outside Collect Payment stays its own line, opening its payment's receipt.
 */
export function paidEvents(parts: PaidPart[]): PaidEvent[] {
  const groups = new Map<string, PaidPart[]>();
  const events: PaidEvent[] = [];
  parts.forEach((part) => {
    if (!part.collection) {
      const title = part.source === 'Wallet' ? 'Paid from wallet' : `Payment received · ${part.source}`;
      events.push({ at: part.at, title, detail: part.detail, amount: part.amount, receipt: part.receipt });
      return;
    }
    groups.set(part.collection, [...(groups.get(part.collection) ?? []), part]);
  });
  groups.forEach((group, uuid) => {
    // The wallet first, as the receipt lists it.
    const sorted = [...group].sort((a, b) => Number(b.source === 'Wallet') - Number(a.source === 'Wallet'));
    const sources = [...new Set(sorted.map((p) => p.source))];
    events.push({
      at: sorted.map((p) => p.at).sort().at(-1)!,
      title: sources.length === 1 && sources[0] === 'Wallet' ? 'Paid from wallet' : `Payment received · ${sources.join(' + ')}`,
      detail: sorted.map((p) => (group.length > 1 ? `${p.source} ${usd(p.amount)} (${p.detail})` : p.detail)).join(' · '),
      amount: cents(group.reduce((sum, p) => sum + p.amount, 0)),
      receipt: { kind: 'collection', uuid },
    });
  });
  return events;
}
