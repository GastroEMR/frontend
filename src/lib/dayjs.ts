/**
 * App-wide dayjs. Import `dayjs` from here, never from 'dayjs' (eslint enforces it), so every date in
 * the app runs on one clock: `APP_TIMEZONE` — `VITE_APP_TIMEZONE` when it is set, else Central
 * (America/Chicago), never the browser's. Imported once in `main.tsx` BEFORE anything that does week math, so every consumer
 * (calendar grids, date labels, mock event builders) sees the same locale instead of depending on
 * which module happened to be imported first.
 */
import dayjs, { type ConfigType, type Dayjs } from 'dayjs';
import updateLocale from 'dayjs/plugin/updateLocale';
import utc from 'dayjs/plugin/utc';
import timezone from 'dayjs/plugin/timezone';
import relativeTime from 'dayjs/plugin/relativeTime';
import { APP_TIMEZONE } from './timezones';

export type { Dayjs } from 'dayjs';

dayjs.extend(updateLocale);
// utc + timezone: the app's clock below, and a booking instant built from a wall-clock slot in the
// clinic/provider's zone (returned by the slots endpoint).
dayjs.extend(utc);
dayjs.extend(timezone);
// "3 weeks" — how long a wait-list request has been waiting.
dayjs.extend(relativeTime);

// Week starts Monday across the app (Figma: "Mon 13 … Sun 19").
dayjs.updateLocale('en', { weekStart: 1 });

/** dayjs's unit spelling ('h', 'Hours', 'minute' …) as one name; 'M' (month) stays apart from 'm'. */
const unitName = (unit: unknown) =>
  ({ h: 'hour', m: 'minute', s: 'second', ms: 'millisecond' } as Record<string, string>)[String(unit)] ??
  String(unit ?? 'millisecond').toLowerCase().replace(/s$/, '');
const CLOCK_UNITS = new Set(['hour', 'minute', 'second', 'millisecond']);

// Daylight saving: a zoned value keeps the offset it was made with, so `.add(2, 'day')` from
// Saturday before the March switch landed on 01:00 CDT, not midnight (an hour off once sent to
// the API). Calendar steps keep the wall clock; clock steps keep the elapsed time, re-zoned.
dayjs.extend((_option, Dayjs) => {
  const add = Dayjs.prototype.add;
  Dayjs.prototype.add = function (this: Dayjs, value: number, unit?: dayjs.ManipulateType) {
    const zone = (this as Dayjs & { $x?: { $timezone?: string } }).$x?.$timezone;
    // Clock steps from the bare instant: re-zoning a zoned result double-counted the switch hour
    // when the computer's own zone was the app's (01:30 + 1h on the March night read 04:30).
    if (zone && CLOCK_UNITS.has(unitName(unit))) return add.call(dayjs(this.valueOf()), value, unit).tz(zone);
    const result = add.call(this, value, unit);
    if (!zone) return result;
    return dayjs.tz(result.format('YYYY-MM-DDTHH:mm:ss.SSS'), zone);
  };
});

/** An ISO string carrying its own offset ("…Z", "…+05:30") names an instant, not a wall-clock time. */
const NAMES_INSTANT = /T.*(Z|[+-]\d{2}:?\d{2})$/i;

/**
 * `dayjs` with every value on `zone`'s clock: an instant (Date, epoch, ISO with an offset) is converted
 * to it, a wall-clock string (a bare date, "2025-01-15T09:30", "01-15-2025" with a format) keeps its
 * digits and is read as `zone`'s. No zone: plain `dayjs`, the browser's clock.
 *
 * ponytail: setters (`.date(10).hour(9)`) keep the offset they start from, so moving onto the DST
 * switch Sunday itself is an hour off; react-big-calendar's slot math relies on that, so `$set` is
 * left alone — re-zone with `.tz(zone, true)` if a screen ever builds a time that way.
 */
export function zonedDayjs(zone: string | undefined): typeof dayjs {
  if (!zone) return dayjs;
  const zoned = (date?: ConfigType, ...rest: unknown[]): Dayjs => {
    if (dayjs.isDayjs(date)) return date.clone();
    const parsed = (dayjs as (...args: unknown[]) => Dayjs)(date, ...rest);
    if (!parsed.isValid()) return parsed;
    return parsed.tz(zone, typeof date === 'string' && !NAMES_INSTANT.test(date));
  };
  return Object.assign(zoned, dayjs) as typeof dayjs;
}

// react-big-calendar's localizer and the MUI pickers read dayjs's default zone, not the wrapper.
if (APP_TIMEZONE) dayjs.tz.setDefault(APP_TIMEZONE);

/**
 * The real dayjs module object, for libraries (react-big-calendar's `dayjsLocalizer`) that call
 * `.extend()` on whatever you hand them: dayjs's `extend()` always installs plugin statics (`.max`,
 * `.min`, `.localeData`, …) onto the ORIGINAL module object, never onto `this`. Handing those
 * libraries the `zoned` wrapper below — a one-time `Object.assign` snapshot taken before such plugins
 * ever load — leaves the statics stuck on a copy nothing reads, so e.g. `.max` stays undefined forever
 * and crashes (KAN-2102). This object already carries `tz.setDefault` above, so it's zone-correct too.
 */
export const rawDayjs = dayjs;

export default zonedDayjs(APP_TIMEZONE);
