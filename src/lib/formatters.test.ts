import { describe, it, expect } from 'vitest';
import {
  digitsOnly,
  formatBytes,
  formatDate,
  formatDateTime,
  formatTime,
  formatPhone,
  formatPhoneNumber,
  formatSSN,
  formatZipCode,
  maskSSN,
} from './formatters';

describe('formatDate', () => {
  it('formats an ISO date as MM-DD-YYYY', () => {
    expect(formatDate('2019-12-31')).toBe('12-31-2019');
  });

  it('keeps the calendar day for date-only strings in every timezone', () => {
    // Regression: `new Date('2019-12-31')` parses as UTC midnight and rendered
    // as 12/30/2019 in US timezones. dayjs parses date-only strings as local.
    expect(formatDate('2019-12-31')).toBe('12-31-2019');
    expect(formatDate('2020-01-01')).toBe('01-01-2020');
  });

  it('formats full ISO datetimes', () => {
    // Month first: this is the case that tells MM-DD from DD-MM, since both
    // parts are valid either way round.
    expect(formatDate('2020-07-01T10:30:00')).toBe('07-01-2020');
  });

  it('returns an em dash for empty input', () => {
    expect(formatDate(null)).toBe('—');
    expect(formatDate(undefined)).toBe('—');
    expect(formatDate('')).toBe('—');
  });

  it('returns an em dash for unparseable input', () => {
    expect(formatDate('not-a-date')).toBe('—');
  });
});

describe('formatDateTime', () => {
  it('renders the date in the portal format, with a 12-hour time', () => {
    expect(formatDateTime('2025-12-20T14:25:00')).toBe('12-20-2025 02:25 PM');
  });

  it('pads the hour and uses AM before noon', () => {
    expect(formatDateTime('2026-01-06T09:07:00')).toBe('01-06-2026 09:07 AM');
  });

  it('returns an em dash for empty or unparseable input', () => {
    expect(formatDateTime('')).toBe('—');
    expect(formatDateTime(null)).toBe('—');
    expect(formatDateTime('not-a-date')).toBe('—');
  });
});

describe('formatTime', () => {
  it('renders a wire HH:mm and a full ISO datetime as hh:mm A', () => {
    expect(formatTime('23:59')).toBe('11:59 PM');
    expect(formatTime('06:30')).toBe('06:30 AM');
    expect(formatTime('2025-12-20T14:25:00')).toBe('02:25 PM');
    expect(formatTime('')).toBe('—');
  });
});

describe('masks', () => {
  it('digitsOnly strips non-digits and caps length', () => {
    expect(digitsOnly('abcXYZ123')).toBe('123');
    expect(digitsOnly('(555) 123-4567', 10)).toBe('5551234567');
    expect(digitsOnly('12345678901234', 10)).toBe('1234567890');
  });

  it('formatPhoneNumber masks progressively and drops letters', () => {
    expect(formatPhoneNumber('')).toBe('');
    expect(formatPhoneNumber('55')).toBe('(55');
    expect(formatPhoneNumber('5551')).toBe('(555) 1');
    expect(formatPhoneNumber('5551234567')).toBe('(555) 123-4567');
    expect(formatPhoneNumber('abcXYZ123')).toBe('(123'); // letters removed
  });

  it('formatPhoneNumber is idempotent (safe to re-format on render)', () => {
    expect(formatPhoneNumber(formatPhoneNumber('5551234567'))).toBe('(555) 123-4567');
  });

  it('formatSSN masks as XXX-XX-XXXX', () => {
    expect(formatSSN('123456789')).toBe('123-45-6789');
    expect(formatSSN(formatSSN('123456789'))).toBe('123-45-6789');
  });

  it('formatZipCode masks 5 or 9 digits and rejects letters', () => {
    expect(formatZipCode('12345')).toBe('12345');
    expect(formatZipCode('123456789')).toBe('12345-6789');
    expect(formatZipCode('ABCDE')).toBe('');
    expect(formatZipCode(formatZipCode('123456789'))).toBe('12345-6789');
  });

  it('formatPhone renders an em dash rather than an empty cell', () => {
    expect(formatPhone('5551234567')).toBe('(555) 123-4567');
    expect(formatPhone('')).toBe('—');
    expect(formatPhone(null)).toBe('—');
    expect(formatPhone(undefined)).toBe('—');
  });

  it('maskSSN reveals only the last four digits', () => {
    expect(maskSSN('123456789')).toBe('•••-••-6789');
    expect(maskSSN('123-45-6789')).toBe('•••-••-6789');
    expect(maskSSN('')).toBe('');
    // Too short to have a meaningful last-4 — shown as typed, not masked.
    expect(maskSSN('1234')).toBe('123-4');
  });
});

describe('formatBytes', () => {
  it('scales to the unit a person would use', () => {
    expect(formatBytes(512)).toBe('512 B');
    expect(formatBytes(421888)).toBe('412 KB');
    expect(formatBytes(1258291)).toBe('1.2 MB');
    expect(formatBytes(3 * 1024 ** 3)).toBe('3 GB');
  });

  it('dashes nothing at all', () => {
    expect(formatBytes(0)).toBe('—');
    expect(formatBytes(null)).toBe('—');
    expect(formatBytes(undefined)).toBe('—');
  });
});
