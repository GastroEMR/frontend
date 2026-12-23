import dayjs, { type Dayjs } from '../../../lib/dayjs';
import { isForbidden } from '../../../api/error-message';
import { detectTimezone } from '../../../lib/timezones';
import { useSchedulingProvidersSlotsRetrieve } from '../../../sdk/scheduling-slots';

/**
 * KAN-1926: free times change under the desk — another user's booking, a
 * cancel, a settings rota/block edit — so never serve them from the app-wide
 * 30s cache: refetch every time a picker mounts and when the tab regains focus.
 */
export const LIVE_SLOTS = { staleTime: 0, refetchOnWindowFocus: true } as const;

interface UseSlotsInput {
  provider: string;
  /** One type for an activity, several for a procedure — the server sums their durations. */
  appointmentTypes: string[];
  date: Dayjs | null;
  /** An appointment being moved — its own time is offered back. */
  exclude?: string;
  /** The zone the day and HH:MM labels read in; the browser's when not picked. */
  timezone?: string;
  enabled?: boolean;
}

/**
 * A provider's bookable times on a day, already cut to the combined length of
 * the picked appointment type(s) with booked, blocked and elapsed times
 * marked — the same computation the server re-runs on booking, so the grid
 * and the POST cannot disagree.
 *
 * `instant()` reads the server's ISO datetime — the clicked date + HH:MM can
 * be a day off for a far-zone provider.
 */
export function useSlots({ provider, appointmentTypes, date, exclude, timezone = detectTimezone(), enabled = true }: UseSlotsInput) {
  const ready = enabled && Boolean(provider && appointmentTypes.length && date);
  const query = useSchedulingProvidersSlotsRetrieve(
    provider,
    {
      date: date ? date.format('YYYY-MM-DD') : '',
      timezone,
      appointment_type: appointmentTypes,
      ...(exclude ? { exclude } : {}),
    },
    { query: { enabled: ready, ...LIVE_SLOTS } },
  );
  const data = query.data?.data;
  const slots = data?.slots ?? [];
  return {
    slots,
    timezone: data?.timezone,
    durationMinutes: data?.duration_minutes,
    isPending: ready && query.isPending,
    /** The role may not read free times: say so, rather than "no hours". */
    denied: isForbidden(query.error),
    refetch: query.refetch,
    /** The real instant behind a picked start, or null when it is not on offer. */
    instant: (startTime: string): Dayjs | null => {
      const slot = slots.find((s) => s.start_time === startTime);
      return slot ? dayjs(slot.start_datetime) : null;
    },
  };
}
