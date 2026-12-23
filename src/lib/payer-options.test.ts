import { describe, expect, it } from 'vitest';
import { allPayerTypes, payerOptions } from './payer-options';

describe('allPayerTypes', () => {
  it('lists every Claim.MD type plus a stored one, sorted, each once', () => {
    const types = allPayerTypes('Medicare', 'Tricare', '', null);
    expect(types).toContain("Workers' Compensation");
    expect(types).toContain('Tricare');
    expect(types).toEqual([...new Set(types)].sort());
  });
});

describe('payerOptions', () => {
  it('puts favorites first, starred, and lists each payer once', () => {
    const options = payerOptions([
      { uuid: 'a', name: 'Aetna' },
      { uuid: 'm', name: 'Medica', is_favorite: true },
      { uuid: 'b', name: 'BCBS ND' },
      { uuid: 'm', name: 'Medica', is_favorite: true },
    ]);
    expect(options.map((o) => o.value)).toEqual(['Medica', 'Aetna', 'BCBS ND']);
    expect(options[0]).toEqual({ key: 'm', value: 'Medica', favorite: true });
  });
});
