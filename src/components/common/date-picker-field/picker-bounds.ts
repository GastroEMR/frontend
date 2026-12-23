/**
 * How far a picker's year grid runs when nothing else bounds it.
 *
 * Its own file because `DatePickerField` and `DateTimeField` both need it and
 * a component file may not export anything else (react-refresh).
 */
import dayjs, { type Dayjs } from '../../../lib/dayjs';

/**
 * MUI's fallback range is 1900–2099 — two hundred rows in a 280px scroller. A
 * date of birth needs the depth backwards; no field here needs the 2090s.
 */
const YEARS_BACK = 120;
const YEARS_AHEAD = 10;

/**
 * The bounds a picker actually offers, given what the caller asked for.
 *
 * `disableFuture` / `disablePast` only grey the out-of-range years out — the
 * grid still renders every one between 1900 and 2099, so a date of birth
 * scrolled past seventy dead future years. Turning the flags into real bounds
 * is what trims the list to the years the field can take.
 */
export function pickerBounds(options: {
  minDate?: Dayjs;
  maxDate?: Dayjs;
  disablePast?: boolean;
  disableFuture?: boolean;
}) {
  const today = dayjs();
  return {
    min: options.minDate ?? (options.disablePast ? today : today.subtract(YEARS_BACK, 'year')),
    max: options.maxDate ?? (options.disableFuture ? today : today.add(YEARS_AHEAD, 'year')),
  };
}
