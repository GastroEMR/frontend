import dayjs from '../../../../lib/dayjs';
import { formatTime } from '../../../../lib/formatters';
import type { AvailabilityDateRange, DayAvailability, Weekday } from '../../types';

/** The two screens inside a provider's availability preferences. */
export const AVAILABILITY_PREFERENCE_TAB_IDS = ['day-slots', 'block-days'] as const;

export type AvailabilityPreferenceTabId = (typeof AVAILABILITY_PREFERENCE_TAB_IDS)[number];

export const AVAILABILITY_PREFERENCE_TABS: { id: AvailabilityPreferenceTabId; label: string }[] = [
  { id: 'day-slots', label: 'Day Slots' },
  { id: 'block-days', label: 'Block Days' },
];

export const AVAILABILITY_PREFERENCE_TAB_DEFAULT: AvailabilityPreferenceTabId = 'day-slots';

/**
 * The week, Monday first.
 *
 * Monday rather than Sunday because this is a working rota: the five days that
 * are usually worked should read as a block, not be split by the weekend.
 */
export const WEEKDAYS: { id: Weekday; label: string; shortLabel: string }[] = [
  { id: 'monday', label: 'Monday', shortLabel: 'Mon' },
  { id: 'tuesday', label: 'Tuesday', shortLabel: 'Tue' },
  { id: 'wednesday', label: 'Wednesday', shortLabel: 'Wed' },
  { id: 'thursday', label: 'Thursday', shortLabel: 'Thu' },
  { id: 'friday', label: 'Friday', shortLabel: 'Fri' },
  { id: 'saturday', label: 'Saturday', shortLabel: 'Sat' },
  { id: 'sunday', label: 'Sunday', shortLabel: 'Sun' },
];

/**
 * "Mon, Tue, Wed, Thu, Fri · 10 blocks" — what a collapsed range is working.
 *
 * A collapsed card otherwise shows only two dates, which says when the pattern
 * applies but nothing about what it is. This is the line that makes three
 * collapsed ranges distinguishable without opening each one.
 */
export function summariseWorkingDays(days: DayAvailability[]): string {
  const working = days.filter((day) => day.enabled);
  if (working.length === 0) return 'No days set';

  const names = WEEKDAYS.filter((weekday) =>
    working.some((day) => day.day === weekday.id),
  ).map((weekday) => weekday.shortLabel);

  const slotCount = working.reduce((total, day) => total + day.slots.length, 0);

  return `${names.join(', ')} · ${slotCount} ${slotCount === 1 ? 'block' : 'blocks'}`;
}

/**
 * What a date-specific entry does to its date, in words (KAN-702).
 *
 * Date-specific hours replace the weekly pattern for that date (slot engine
 * precedence: block day > date-specific > weekly), so an entry on a weekday a
 * range already covers is an override, and one on any other date adds hours.
 * Neither is an error — the note just says which one it is.
 */
export function describeDateOverride(ranges: AvailabilityDateRange[], date: string): string {
  // `day()` is Sunday-first; WEEKDAYS is Monday-first.
  const weekday = WEEKDAYS[(dayjs(date).day() + 6) % 7];
  const covering = ranges
    .filter((range) => range.startDate && range.startDate <= date && (!range.endDate || date <= range.endDate))
    .flatMap((range) => range.days)
    .find((day) => day.day === weekday.id && day.enabled && day.slots.some((slot) => slot.startTime && slot.endTime));

  if (!covering) return 'No weekly hours on this date — these hours are added for this date only.';
  const hours = covering.slots
    .filter((slot) => slot.startTime && slot.endTime)
    .map((slot) => `${formatTime(slot.startTime)} – ${formatTime(slot.endTime)}`)
    .join(', ');
  return `Replaces the weekly hours for ${weekday.label} (${hours}) on this date.`;
}

/**
 * Where a provider can be booked.
 *

/** A whole-day block, as the Block Days form seeds it. */
export const WHOLE_DAY_START = '00:00';
export const WHOLE_DAY_END = '23:59';

export const BLOCK_DAY_TITLE_MAX_LENGTH = 80;
