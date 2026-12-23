import type { ChartLedgerEntry, ChartLedgerSummary } from '../../../../sdk/schemas';

/**
 * The wallet fields the API now sends on every ledger row and summary (`ledger._payment_rows`). Read through this
 * type until `npm run sdk:gen` adds them to the generated schemas.
 */
type WalletEntry = { kind: string; description: string; wallet?: string; wallet_balance?: string; memo?: boolean };

const KIND: Record<string, string> = {
  charge: 'Charge', payment: 'Payment', adjustment: 'Adjustment', refund: 'Refund',
  // Money into the wallet (the rest of a payment, a check-in copay), the wallet paying an invoice, and a cancelled
  // invoice giving its payment back to the wallet.
  wallet: 'Wallet Added', wallet_payment: 'Wallet Payment', wallet_return: 'Wallet Return',
  claim: 'Claim', insurance_payment: 'Insurance Payment', insurance_adjustment: 'ERA Write-off',
};

/** A ledger row's Type, on screen and in print. A visit's copay credited to the wallet (a memo row) reads "Credited". */
export const ledgerKindOf = (entry: Pick<ChartLedgerEntry, 'kind' | 'description'>): string =>
  (entry as WalletEntry).memo ? 'Credited' : KIND[entry.kind] ?? entry.kind;

/** What the row put in (+) or took out of (−) the wallet: 0 for most rows. A memo row shows its amount but moved nothing. */
export const walletOf = (entry: Pick<ChartLedgerEntry, 'kind'>): number => Number((entry as WalletEntry).wallet ?? 0);

/** A memo row: shown, but already counted (a visit's copay credited to the wallet). */
export const isMemo = (entry: Pick<ChartLedgerEntry, 'kind'>): boolean => Boolean((entry as WalletEntry).memo);

/** The running wallet after this row. */
export const walletBalanceOf = (entry: Pick<ChartLedgerEntry, 'kind'>): number => Number((entry as WalletEntry).wallet_balance ?? 0);

/** The ledger's wallet: money paid and not yet applied (on a visit's ledger, what its rows put in or took out). */
export const summaryWallet = (summary: Pick<ChartLedgerSummary, 'balance'> | undefined): number =>
  Number((summary as { wallet?: string } | undefined)?.wallet ?? 0);
