import { useMemo } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import dayjs from '../../../lib/dayjs';
import {
  getTimeclockShiftsListQueryKey,
  useTimeclockShiftsBreakEndCreate,
  useTimeclockShiftsBreakStartCreate,
  useTimeclockShiftsClockInCreate,
  useTimeclockShiftsClockOutCreate,
  useTimeclockShiftsList,
  useTimeclockShiftsPartialUpdate,
} from '../../../sdk/timeclock';
import type { Shift as ApiShift } from '../../../sdk/schemas';
import { useSnackbar } from '../../../hooks/use-snackbar';
import { describeApiError } from '../../../lib/api-error';
import type { ClockStatus, Shift } from '../components/navbar/time-clock-math';

/** API shift to the navbar's shape; the Time Report reuses it. */
export const fromApi = (row: ApiShift): Shift => ({
  uuid: row.uuid,
  start: new Date(row.clock_in),
  end: row.clock_out ? new Date(row.clock_out) : null,
  notes: row.notes ?? '',
  breaks: row.breaks.map((entry) => ({
    uuid: entry.uuid,
    start: new Date(entry.start),
    end: entry.end ? new Date(entry.end) : null,
  })),
});

/**
 * Today's shifts for the signed-in user, and the four punches.
 *
 * "Today" is the browser's local day: the server is on UTC, so the client
 * sends its own midnight. Every punch answers with the full shift, so the list
 * is simply invalidated rather than patched.
 */
export function useTimeClock() {
  const queryClient = useQueryClient();
  const { showError, snackbar } = useSnackbar();
  const since = dayjs().startOf('day').toISOString();

  const query = useTimeclockShiftsList({ since });

  const mutation = (fallback: string) => ({
    mutation: {
      onSuccess: () => {
        void queryClient.invalidateQueries({ queryKey: getTimeclockShiftsListQueryKey({ since }) });
      },
      onError: (error: unknown) => showError(describeApiError(error, fallback)),
    },
  });

  const clockIn = useTimeclockShiftsClockInCreate(mutation('Could not clock in.'));
  const clockOut = useTimeclockShiftsClockOutCreate(mutation('Could not clock out.'));
  const startBreak = useTimeclockShiftsBreakStartCreate(mutation('Could not start the break.'));
  const endBreak = useTimeclockShiftsBreakEndCreate(mutation('Could not end the break.'));
  const patch = useTimeclockShiftsPartialUpdate(mutation('Could not save the notes.'));

  const shifts = useMemo(() => (query.data?.data ?? []).map(fromApi), [query.data]);
  const openShift = shifts.find((shift) => shift.end === null) ?? null;
  const openBreak = openShift?.breaks.find((entry) => entry.end === null) ?? null;
  const status: ClockStatus = openShift ? (openBreak ? 'on-break' : 'in') : 'out';

  return {
    shifts,
    openShift,
    openBreak,
    status,
    isLoading: query.isLoading,
    isPending:
      clockIn.isPending || clockOut.isPending || startBreak.isPending || endBreak.isPending,
    clockIn: (notes: string) => clockIn.mutate({ data: { notes } }),
    clockOut: () => clockOut.mutate(),
    startBreak: () => startBreak.mutate(),
    endBreak: () => endBreak.mutate(),
    saveNotes: (uuid: string, notes: string) => patch.mutate({ uuid, data: { notes } }),
    snackbar,
  };
}
