/**
 * What a shift is worth, in milliseconds. Pure so the popover can recompute it
 * every second and a test can pin the arithmetic without a clock.
 */

/** A span with a start and, once it is over, an end. Open means running now. */
export interface Span {
  uuid: string;
  start: Date;
  end: Date | null;
}

export interface Shift extends Span {
  notes: string;
  breaks: Span[];
}

export type ClockStatus = 'out' | 'in' | 'on-break';

export const spanMs = (span: Span, now: Date) =>
  Math.max(0, (span.end ?? now).getTime() - span.start.getTime());

const MINUTE = 60000;
/**
 * Per-shift figures are whole minutes, floored once here, so every total,
 * print and CSV sums the very numbers the rows show (2h 39m + 0h 1m is 2h 40m, not 2h 41m).
 */
const wholeMinutes = (ms: number) => Math.floor(ms / MINUTE) * MINUTE;

export const breakMs = (shift: Shift, now: Date) =>
  wholeMinutes(shift.breaks.reduce((total, entry) => total + spanMs(entry, now), 0));

/** Time actually worked: the shift less whatever was taken as break. */
export const workedMs = (shift: Shift, now: Date) =>
  wholeMinutes(Math.max(0, spanMs(shift, now) - shift.breaks.reduce((total, entry) => total + spanMs(entry, now), 0)));

/** Only the break that is running — the trigger counts this one, not the day's. */
export const runningBreakMs = (shift: Shift, now: Date) => {
  const open = shift.breaks.find((entry) => entry.end === null);
  return open ? spanMs(open, now) : 0;
};

/** `4h 13m` — hours and minutes, because nobody reads a shift in seconds. */
export const duration = (milliseconds: number) => {
  const minutes = Math.max(0, Math.floor(milliseconds / 60000));
  return `${Math.floor(minutes / 60)}h ${minutes % 60}m`;
};
