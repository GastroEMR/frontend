import { describe, expect, it } from 'vitest';
import { dateTextError, isMaskableFormat, maskDate } from './date-mask';

describe('maskDate', () => {
  it('inserts separators as digits are typed', () => {
    expect(maskDate('0', 'MM-DD-YYYY')).toBe('0');
    expect(maskDate('05', 'MM-DD-YYYY')).toBe('05-');
    expect(maskDate('051', 'MM-DD-YYYY')).toBe('05-1');
    expect(maskDate('05151990', 'MM-DD-YYYY')).toBe('05-15-1990');
    expect(maskDate('05/15/1990', 'MM-DD-YYYY')).toBe('05-15-1990');
    expect(maskDate('0515199012', 'MM-DD-YYYY')).toBe('05-15-1990');
    expect(maskDate('122030', 'MM/YYYY')).toBe('12/2030');
    expect(maskDate('', 'MM-DD-YYYY')).toBe('');
  });

  it('only takes numeric formats', () => {
    expect(isMaskableFormat('MM-DD-YYYY')).toBe(true);
    expect(isMaskableFormat('MM/YYYY')).toBe(true);
    expect(isMaskableFormat('MMM D, YYYY')).toBe(false);
  });
});

describe('dateTextError', () => {
  const f = 'MM-DD-YYYY';
  it('says "Invalid date." for anything not a complete, real date', () => {
    for (const t of ['13-', '00-', '05-32-', '05-00-', '04-31-', '11-31-2020', '02-29-2023', '05-1']) {
      expect(dateTextError(t, f)).toBe('Invalid date.');
    }
    expect(dateTextError('13/2030', 'MM/YYYY')).toBe('Invalid date.');
  });

  it('passes a real date', () => {
    expect(dateTextError('02-29-2024', f)).toBeNull();
    expect(dateTextError('05-15-1990', f)).toBeNull();
    expect(dateTextError('', f)).toBeNull();
  });
});
