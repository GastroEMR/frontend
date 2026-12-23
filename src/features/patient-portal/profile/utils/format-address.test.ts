import { describe, expect, it } from 'vitest';
import type { PortalAddress } from '../../../../sdk/schemas';
import { formatAddress } from './format-address';

const address = (parts: Partial<PortalAddress>): PortalAddress =>
  ({ line1: '', line2: '', city: '', state: '', zip: '', country: '', ...parts }) as PortalAddress;

describe('formatAddress', () => {
  it('composes the line the design prints', () => {
    expect(
      formatAddress(
        address({ line1: '8502 Preston Rd.', city: 'Inglewood', state: 'Maine', zip: '98380' }),
      ),
    ).toBe('8502 Preston Rd. Inglewood, Maine 98380');
  });

  it('includes line2 when there is one', () => {
    expect(
      formatAddress(address({ line1: '12 Main St', line2: 'Apt 4', city: 'Fargo', zip: '58102' })),
    ).toBe('12 Main St, Apt 4 Fargo 58102');
  });

  it('leaves no stray comma when line2 is blank', () => {
    // The bug this function exists to avoid: "12 Main St, , Fargo".
    expect(formatAddress(address({ line1: '12 Main St', city: 'Fargo' }))).toBe('12 Main St Fargo');
  });

  it('spells out a state stored as a code', () => {
    // Records written before the State dropdown existed hold "ND". Printing it
    // raw would make the address change the first time somebody saved an
    // unrelated field through the Edit Profile drawer.
    expect(
      formatAddress(address({ line1: '12 Main St', city: 'Fargo', state: 'ND', zip: '58102' })),
    ).toBe('12 Main St Fargo, North Dakota 58102');
  });

  it('leaves a full state name alone', () => {
    expect(formatAddress(address({ city: 'Fargo', state: 'North Dakota' }))).toBe(
      'Fargo, North Dakota',
    );
  });

  it('leaves no stray comma when the state is blank', () => {
    expect(formatAddress(address({ city: 'Fargo', zip: '58102' }))).toBe('Fargo 58102');
  });

  it('is empty for an empty address, not a string of separators', () => {
    expect(formatAddress(address({}))).toBe('');
  });

  it('is empty when the record has no address at all', () => {
    expect(formatAddress(undefined)).toBe('');
  });
});
