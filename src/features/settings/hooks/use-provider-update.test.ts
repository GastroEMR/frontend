import { describe, expect, it } from 'vitest';
import { DEFAULT_RADIUS, SAMPLE_DIRECTORY, SAMPLE_REFERRING_PROVIDERS } from '../data/provider-update';
import { changeState, changesOf, contactOf, inRadius, nextCheck, outcomeOf, specialtiesOf, valueLock } from './use-provider-update';

const provider = (id: string) => SAMPLE_REFERRING_PROVIDERS.find((row) => row.id === id)!;

describe('referring provider update design', () => {
  it('checks each provider again 6 months after the last check', () => {
    expect(nextCheck('2026-12-27')).toBe('2027-06-27');
    expect(nextCheck('2026-08-31')).toBe('2027-02-28');
  });

  it('prepares no change when both sources show what is on record', () => {
    expect(changesOf(provider('park'))).toEqual([]);
    // A source that does not show a field is not a change.
    expect(changesOf(provider('brandt'))).toEqual([]);
    expect(changesOf({ ...provider('park'), sources: { npi: { phone: '614.555.0142' } } })).toEqual([]);
  });

  it('prepares a change with the old value, the new value and where it was found', () => {
    const [fax] = changesOf(provider('ortega'));
    expect(fax).toMatchObject({ field: 'fax', old: '(614) 555-0156', proposed: '(614) 555-0198', from: ['npi', 'website'], agree: true });
    const [phone] = changesOf(provider('desai'));
    expect(phone).toMatchObject({ field: 'phone', proposed: '(614) 555-0177', from: ['npi'], agree: false });
    expect(phone.found).toEqual({ npi: '(614) 555-0177', website: '(614) 555-0190' });
    // Found on the website only: prepared, and never treated as agreed.
    expect(changesOf({ ...provider('park'), sources: { website: { fax: '(614) 555-0100' } } })[0]).toMatchObject({ proposed: '(614) 555-0100', from: ['website'], agree: false });
  });

  it('saves alone only when fully autonomous and the two sources agree', () => {
    const [agreed] = changesOf(provider('ortega'));
    const [split] = changesOf(provider('desai'));
    expect(changeState(agreed, 'staff', {})).toBe('waiting');
    expect(changeState(agreed, 'autonomous', {})).toBe('alone');
    expect(changeState(split, 'autonomous', {})).toBe('waiting');
    expect(changeState(agreed, 'off', {})).toBe('waiting');
    expect(changeState(agreed, 'autonomous', { [agreed.id]: { state: 'rejected', at: '' } })).toBe('rejected');
  });

  it('changes the record only after an approval, with the edited value, and never after a rejection', () => {
    const [split] = changesOf(provider('desai'));
    expect(contactOf(provider('desai'), 'staff', {}).phone).toBe('(614) 555-0161');
    expect(contactOf(provider('desai'), 'staff', { [split.id]: { state: 'approved', value: '(614) 555-0190', at: '' } }).phone).toBe('(614) 555-0190');
    expect(contactOf(provider('desai'), 'staff', { [split.id]: { state: 'rejected', at: '' } }).phone).toBe('(614) 555-0161');
    expect(contactOf(provider('ortega'), 'autonomous', {})).toMatchObject({ fax: '(614) 555-0198', phone: '(614) 555-0155' });
  });

  it('sends a provider who was not found or has retired to staff for a phone call', () => {
    expect(SAMPLE_REFERRING_PROVIDERS.map((row) => outcomeOf(row, 'staff', {}))).toEqual(['unchanged', 'review', 'review', 'call', 'call', 'unchanged']);
    expect(changesOf(provider('klein'))).toEqual([]);
    expect(outcomeOf(provider('klein'), 'autonomous', {}, { klein: 'inactive' })).toBe('inactive');
    expect(outcomeOf(provider('whitfield'), 'staff', {}, { whitfield: 'confirmed' })).toBe('confirmed');
    expect(outcomeOf(provider('ortega'), 'autonomous', {})).toBe('updated');
  });

  it('refuses an empty value and a number that is not 10 digits', () => {
    expect(valueLock('fax', '')).toBe('Enter the new value.');
    expect(valueLock('phone', '614555')).toBe('Enter a 10-digit number.');
    expect(valueLock('phone', '(614) 555-0190')).toBe('');
    expect(valueLock('address', '12 Main St')).toBe('');
  });

  it('offers the directory within the radius, nearest first, by specialty', () => {
    const near = inRadius(SAMPLE_DIRECTORY, DEFAULT_RADIUS);
    expect(near.length).toBeLessThan(SAMPLE_DIRECTORY.length);
    near.forEach(({ miles }) => expect(miles).toBeLessThanOrEqual(DEFAULT_RADIUS));
    expect(near.map(({ miles }) => miles)).toEqual([...near.map(({ miles }) => miles)].sort((a, b) => a - b));
    expect(inRadius(SAMPLE_DIRECTORY, 50)).toHaveLength(SAMPLE_DIRECTORY.length);
    expect(inRadius(SAMPLE_DIRECTORY, DEFAULT_RADIUS, 'Cardiology').map(({ name }) => name)).toEqual(['Owen Castillo, MD']);
    expect(specialtiesOf(SAMPLE_DIRECTORY)).toEqual(['Cardiology', 'Family Medicine', 'Internal Medicine', 'Oncology']);
  });
});
