import type { ArAccount, ArSummary, ArTotalRow } from '../../../../sdk/schemas';

/** Days per aging column — the backend accepts these three (`billing/services/ar.py` WIDTHS). */
export const BUCKET_WIDTHS = [15, 30, 60] as const;
export type BucketWidth = (typeof BUCKET_WIDTHS)[number];

export interface ArRow {
  id: string;
  accountId: string;
  name: string;
  /** One amount per aging column, in the API's order. */
  buckets: number[];
  total: number;
}

/** An API account row (money as decimal strings) as the table renders it. */
export function toArRow(account: ArAccount): ArRow {
  return {
    id: account.uuid, accountId: account.account_id, name: account.name,
    buckets: account.buckets.map(Number), total: Number(account.total),
  };
}

/** The whole-set totals the API sends with every page, pinned above the rows. */
export function totalsRow(totals: ArTotalRow | undefined, columns: number): ArRow {
  return {
    id: 'total', accountId: '', name: 'Total',
    buckets: totals ? totals.buckets.map(Number) : Array.from({ length: columns }, () => 0),
    total: totals ? Number(totals.total) : 0,
  };
}

/** The summary's two series as chart rows: what patients owe and what payers owe, per column. */
export function summaryRows(summary: ArSummary | undefined): { labels: string[]; patient: ArRow; insurance: ArRow } {
  const buckets = summary?.buckets ?? [];
  const series = (side: 'patient' | 'insurance'): ArRow => ({
    id: side, accountId: '', name: side === 'patient' ? 'Patient' : 'Insurance',
    buckets: buckets.map((b) => Number(b[side])), total: Number(summary?.totals[side] ?? 0),
  });
  return { labels: buckets.map((b) => b.label), patient: series('patient'), insurance: series('insurance') };
}
