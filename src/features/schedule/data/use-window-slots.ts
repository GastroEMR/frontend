import { useQueries } from '@tanstack/react-query';
import dayjs from '../../../lib/dayjs';
import { detectTimezone } from '../../../lib/timezones';
import { getSchedulingProvidersSlotsRetrieveQueryOptions } from '../../../sdk/scheduling-slots';
import type { Slot } from '../../../sdk/schemas';
import { LIVE_SLOTS } from './use-slots';

/** Days asked for at once — the slots API answers one day per request. */
const MAX_DAYS = 14;

interface WindowSlotsInput {
  /** One provider, or several to ask "is any of them free" (a request naming none, KAN-1866). */
  providers: string[];
  /** One type for an activity, several for a procedure — the server sums their durations. */
  appointmentTypes: string[];
  /** Only slots at this location; blank = any (a new wait-list entry may name none). */
  location: string;
  /** ISO dates, inclusive. */
  from: string;
  to: string;
  /** HH:MM, optional — the patient's earliest / latest. */
  earliest?: string;
  latest?: string;
}

/**
 * The providers' free times across a wait-list entry's window: the first
 * {@link MAX_DAYS} days from today or the window's start, whichever is later,
 * cut to the location and the patient's earliest / latest time, days with
 * nothing left dropped. `first` is the earliest of them and whose it is.
 *
 * ponytail: one request per provider per day, capped at 14 days — a range /
 * any-provider slots endpoint if the provider list grows or the desk needs the whole window.
 */
export function useWindowSlots({ providers, appointmentTypes, location, from, to, earliest, latest }: WindowSlotsInput) {
  const timezone = detectTimezone();
  const today = dayjs().startOf('day');
  const start = dayjs(from).isAfter(today) ? dayjs(from) : today;
  const last = dayjs(to);
  const span = last.diff(start, 'day') + 1;
  const dates = appointmentTypes.length && start.isValid() && last.isValid()
    ? Array.from({ length: Math.max(0, Math.min(MAX_DAYS, span)) }, (_, i) => start.add(i, 'day').format('YYYY-MM-DD'))
    : [];
  const asks = providers.filter(Boolean).flatMap((provider) => dates.map((date) => ({ provider, date })));

  const results = useQueries({
    queries: asks.map(({ provider, date }) => getSchedulingProvidersSlotsRetrieveQueryOptions(provider, { date, timezone, appointment_type: appointmentTypes }, { query: LIVE_SLOTS })),
  });

  const fits = (slot: Slot) =>
    slot.is_available &&
    (!location || slot.location === location) &&
    (!earliest || slot.start_time >= earliest) &&
    (!latest || slot.end_time <= latest);
  const open = asks.flatMap(({ provider, date }, i) =>
    (results[i]?.data?.data.slots ?? []).filter(fits).map((slot) => ({ provider, date, slot })));
  const byDay = dates
    .map((date) => ({ date, slots: open.filter((o) => o.date === date).map((o) => o.slot) }))
    .filter((day) => day.slots.length > 0);

  return {
    days: byDay,
    free: open.length,
    first: open.reduce<(typeof open)[number] | undefined>(
      (best, o) => (!best || o.slot.start_datetime < best.slot.start_datetime ? o : best), undefined),
    durationMinutes: results.find((r) => r.data)?.data?.data.duration_minutes,
    /** The window runs past what was asked for. */
    truncated: span > MAX_DAYS,
    isPending: results.some((r) => r.isPending),
    timezone,
  };
}
