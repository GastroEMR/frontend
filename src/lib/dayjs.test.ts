import { describe, expect, it } from 'vitest';
import customParseFormat from 'dayjs/plugin/customParseFormat';
import { dayjsLocalizer } from 'react-big-calendar';
import dayjs, { rawDayjs, zonedDayjs } from './dayjs';
import { configuredTimezone } from './timezones';

dayjs.extend(customParseFormat);
const chicago = zonedDayjs('America/Chicago');

describe('configuredTimezone', () => {
  it('reads CST as Chicago, passes IANA names through, and ignores blanks and junk', () => {
    expect(configuredTimezone('CST')).toBe('America/Chicago');
    expect(configuredTimezone(' Asia/Kolkata ')).toBe('Asia/Kolkata');
    expect(configuredTimezone('')).toBeUndefined();
    expect(configuredTimezone(undefined)).toBeUndefined();
    expect(configuredTimezone('Mars/Base')).toBeUndefined();
  });
});

describe('zonedDayjs', () => {
  it('converts instants to the zone — CST in winter, CDT in summer', () => {
    expect(chicago('2025-01-15T12:00:00Z').format('YYYY-MM-DD HH:mm')).toBe('2025-01-15 06:00');
    expect(chicago('2025-07-01T12:00:00+00:00').format('HH:mm')).toBe('07:00');
    expect(chicago(new Date('2025-01-15T03:00:00Z')).format('YYYY-MM-DD')).toBe('2025-01-14');
  });

  it("reads wall-clock strings as the zone's own", () => {
    expect(chicago('2025-01-15').toISOString()).toBe('2025-01-15T06:00:00.000Z');
    expect(chicago('2025-01-15T09:30').toISOString()).toBe('2025-01-15T15:30:00.000Z');
    expect(chicago('01-15-2025 09:30', 'MM-DD-YYYY HH:mm').toISOString()).toBe('2025-01-15T15:30:00.000Z');
  });

  it('keeps strict parsing and bad input invalid', () => {
    expect(chicago('02-30-2025', 'MM-DD-YYYY', true).isValid()).toBe(false);
    expect(chicago(null).isValid()).toBe(false);
  });

  it('keeps daylight saving right through arithmetic across the March and November switches', () => {
    // Sat 03-08 is CST; Mon 03-10 is CDT. Midnight + 2 days is midnight, not 01:00.
    expect(chicago('2025-03-08').add(2, 'day').toISOString()).toBe('2025-03-10T05:00:00.000Z');
    expect(chicago('2025-03-08T09:00').add(1, 'week').format('YYYY-MM-DD HH:mm Z')).toBe('2025-03-15 09:00 -05:00');
    expect(chicago('2025-03-10').subtract(2, 'day').toISOString()).toBe('2025-03-08T06:00:00.000Z');
    expect(chicago('2025-11-01T09:00').add(2, 'day').toISOString()).toBe('2025-11-03T15:00:00.000Z');
    // Clock steps are elapsed time: 01:30 CST on the switch night + 1 hour is 03:30 CDT (02:30 never happens).
    expect(chicago('2025-03-09T01:30').add(1, 'hour').format('HH:mm Z')).toBe('03:30 -05:00');
  });

  it("does day math on the zone's calendar, and now is on its clock", () => {
    expect(chicago('2025-01-15T03:00:00Z').startOf('day').toISOString()).toBe('2025-01-14T06:00:00.000Z');
    expect([-360, -300]).toContain(chicago().utcOffset());
  });
});

describe('rawDayjs', () => {
  // KAN-2102: `dayjsLocalizer` extends whatever it's handed with plugins (minMax, localeData, …).
  // dayjs's `extend()` installs those as statics on the ORIGINAL module object regardless of `this`,
  // so handing it the `zoned` wrapper (a one-time Object.assign snapshot) left `.max`/`.localeData`
  // undefined forever and crashed the Calendar view. `rawDayjs` is that original object.
  it('keeps the statics dayjsLocalizer adds, instead of a frozen Object.assign copy', () => {
    const localizer = dayjsLocalizer(rawDayjs);
    const range = localizer.range(new Date('2025-03-08'), new Date('2025-03-10'), 'day');
    expect(range.length).toBe(3);
    expect(() => localizer.max(new Date('2025-01-01'), new Date('2025-01-02'))).not.toThrow();
  });
});
