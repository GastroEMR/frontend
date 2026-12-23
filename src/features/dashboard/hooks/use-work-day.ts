import dayjs from '../../../lib/dayjs';
import { useMemo } from 'react';
import { useSchedulingWorkDayRetrieve } from '../../../sdk/scheduling-slots';
import type { WorkDay } from '../../../sdk/schemas';
import type { BlockedSpan, WorkWindow } from '../types';

const DAY_MINUTES = 24 * 60;

/**
 * Minutes from local midnight of `day`, clamped to the day. A rota entered in
 * another zone can cross midnight here; clamping keeps `end >= start`.
 */
const minutesInto = (day: string, iso: string) =>
  Math.min(DAY_MINUTES, Math.max(0, dayjs(iso).diff(dayjs(day).startOf('day'), 'minute')));

export function toWorkWindows(body: WorkDay | undefined, day: string): WorkWindow[] {
  return (body?.blocks ?? [])
    .map((b) => ({
      start: minutesInto(day, b.start),
      end: minutesInto(day, b.end),
      site: b.location?.name ?? '',
      businessUnit: b.location?.business_unit ?? '',
    }))
    .filter((w) => w.end > w.start);
}

export function toBlockedSpans(body: WorkDay | undefined, day: string): BlockedSpan[] {
  return (body?.blocked ?? [])
    .map((b) => ({ start: minutesInto(day, b.start), end: minutesInto(day, b.end), title: b.title }))
    .filter((b) => b.end > b.start);
}

/**
 * The signed-in provider's hours and block days on `day`. Staff hold no rota,
 * so they never ask. No `keepPreviousData`: the last day's instants measured
 * from this day's midnight would clamp into nonsense bands.
 */
export function useWorkDay(day: string, enabled: boolean) {
  const query = useSchedulingWorkDayRetrieve({ date: day }, { query: { enabled } });
  const body = query.data?.data;
  return useMemo(
    () => ({ windows: toWorkWindows(body, day), blocked: toBlockedSpans(body, day) }),
    [body, day],
  );
}
