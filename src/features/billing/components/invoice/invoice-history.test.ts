import { describe, expect, it } from 'vitest';
import { paidEvents, type PaidPart } from './invoice-history';

const part = (over: Partial<PaidPart>): PaidPart => ({
  at: '2026-12-21T22:31:00Z', source: 'Cash', amount: 10, detail: 'Cash', receipt: { kind: 'payment', uuid: 'p1' }, collection: null, ...over,
});

describe('paidEvents', () => {
  it('puts the wallet and the cash of one Collect Payment on one line with the combined receipt', () => {
    const [event, ...rest] = paidEvents([
      part({ collection: 'c1', receipt: { kind: 'payment', uuid: 'p2' } }),
      part({ source: 'Wallet', detail: 'from receipt REC-53', at: '2026-12-21T22:30:00Z', collection: 'c1' }),
    ]);
    expect(rest).toEqual([]);
    expect(event).toEqual({
      at: '2026-12-21T22:31:00Z', title: 'Payment received · Wallet + Cash', amount: 20,
      detail: 'Wallet $10.00 (from receipt REC-53) · Cash $10.00 (Cash)', receipt: { kind: 'collection', uuid: 'c1' },
    });
  });

  it('opens the combined receipt for a wallet-only Collect Payment', () => {
    expect(paidEvents([part({ source: 'Wallet', collection: 'c2' })]).map((e) => [e.title, e.receipt])).toEqual([
      ['Paid from wallet', { kind: 'collection', uuid: 'c2' }],
    ]);
  });

  it('keeps a payment made outside Collect Payment as its own line with its own receipt', () => {
    expect(paidEvents([part({}), part({ source: 'Wallet', receipt: { kind: 'payment', uuid: 'p3' } })]).map((e) => [e.title, e.receipt.uuid])).toEqual([
      ['Payment received · Cash', 'p1'],
      ['Paid from wallet', 'p3'],
    ]);
  });
});
