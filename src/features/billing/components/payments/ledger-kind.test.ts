import { describe, expect, it } from 'vitest';
import { ledgerKindOf } from './ledger-kind';

describe('ledgerKindOf', () => {
  it('names the wallet rows, and a memo row as Credited', () => {
    expect(ledgerKindOf({ kind: 'wallet', description: 'Copay added to wallet' } as never)).toBe('Wallet Added');
    expect(ledgerKindOf({ kind: 'wallet_payment', description: 'Paid from wallet · INV-0001' } as never)).toBe('Wallet Payment');
    expect(ledgerKindOf({ kind: 'wallet_return', description: 'Returned to wallet · INV-0001 cancelled' } as never)).toBe('Wallet Return');
    expect(ledgerKindOf({ kind: 'wallet', description: 'Copay credited to wallet', memo: true } as never)).toBe('Credited');
  });
  it('keeps a real refund as Refund', () => {
    expect(ledgerKindOf({ kind: 'refund', description: 'Refund' })).toBe('Refund');
  });
  it('labels other kinds', () => {
    expect(ledgerKindOf({ kind: 'insurance_adjustment', description: '' })).toBe('ERA Write-off');
  });
});
