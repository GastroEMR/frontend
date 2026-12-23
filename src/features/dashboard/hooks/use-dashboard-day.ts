import { useMemo, useState } from 'react';
import dayjs from '../../../lib/dayjs';
import { duration, workedMs } from '../../navbar/components/navbar/time-clock-math';
import { useTimeClock } from '../../navbar/hooks/use-time-clock';
import { useCan } from '../../auth/hooks/use-permissions';
import { useMyDirectoryRecord } from '../../settings/hooks/practice-hooks/practice-use-providers';
import type { DashboardAppointment, DashboardBusinessUnit, WorkWindow } from '../types';
import { useDashboardAppointments } from './use-dashboard-appointments';
import { useWorkDay } from './use-work-day';

export interface Span {
  start: number;
  end: number;
}

export interface LaidOutAppointment {
  appt: DashboardAppointment;
  lane: number;
  lanes: number;
}

/** 570 → "9:30 AM". */
export function clockLabel(minutes: number): string {
  const h24 = Math.floor(minutes / 60) % 24;
  const m = minutes % 60;
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${String(m).padStart(2, '0')} ${h24 < 12 ? 'AM' : 'PM'}`;
}

/** 190 → "3h 10m"; 60 → "1h"; 45 → "45m". */
const hoursAndMinutes = (minutes: number) =>
  [Math.floor(minutes / 60) && `${Math.floor(minutes / 60)}h`, minutes % 60 && `${minutes % 60}m`].filter(Boolean).join(' ') || '0m';

/**
 * The day's appointment time: the first live booking's start to the last one's
 * end, then the time actually booked — overlaps counted once, gaps not at all.
 * Null when nothing live is booked (cancelled / no-show don't count).
 */
export function appointmentSummary(rows: DashboardAppointment[]): string | null {
  const spans = rows.filter((a) => !a.status.isVoid).map((a) => ({ start: a.start, end: a.start + a.length })).sort((a, b) => a.start - b.start);
  if (!spans.length) return null;
  let booked = 0;
  let cursor = spans[0].start;
  for (const s of spans) {
    booked += Math.max(0, s.end - Math.max(s.start, cursor));
    cursor = Math.max(cursor, s.end);
  }
  return `${clockLabel(spans[0].start)} – ${clockLabel(cursor)} · ${hoursAndMinutes(booked)} booked`;
}

/** The drawn window: the whole day, midnight to midnight — the card scrolls to now / the first visit. */
export const FULL_DAY: Span = { start: 0, end: 24 * 60 };

/**
 * Lanes for overlapping blocks. The day is cut into clusters (runs of blocks
 * that touch, directly or through a chain) and the lane count is taken per
 * cluster, so a quiet afternoon draws full width even if the morning was deep.
 */
export function layoutLanes(appts: DashboardAppointment[]): LaidOutAppointment[] {
  // ponytail: O(n²) scan, fine for one provider-day
  const sorted: (LaidOutAppointment & Span)[] = appts
    .map((appt) => ({ appt, start: appt.start, end: appt.start + appt.length, lane: 0, lanes: 1 }))
    .sort((a, b) => a.start - b.start || a.end - b.end);

  const out: LaidOutAppointment[] = [];
  let cluster: typeof sorted = [];
  let clusterEnd = -1;

  const flush = () => {
    const laneEnds: number[] = [];
    for (const item of cluster) {
      let lane = laneEnds.findIndex((end) => end <= item.start);
      if (lane === -1) lane = laneEnds.length;
      laneEnds[lane] = item.end;
      item.lane = lane;
    }
    for (const item of cluster) item.lanes = laneEnds.length;
    out.push(...cluster);
    cluster = [];
    clusterEnd = -1;
  };

  for (const item of sorted) {
    if (item.start >= clusterEnd) flush();
    cluster.push(item);
    clusterEnd = Math.max(clusterEnd, item.end);
  }
  flush();
  return out;
}

/**
 * Hatched bands outside the working windows: before the first, between them,
 * after the last. A known rota with no window here hatches the whole grid; an
 * unknown one (staff) hatches nothing.
 */
export function offSpans(windows: WorkWindow[], bounds: Span, rotaKnown: boolean): Span[] {
  if (!rotaKnown) return [];
  if (!windows.length) return [bounds];
  const sorted = windows.slice().sort((a, b) => a.start - b.start);
  const gaps: Span[] = [];
  let cursor = bounds.start;
  for (const w of sorted) {
    gaps.push({ start: cursor, end: Math.min(w.start, bounds.end) });
    cursor = Math.max(cursor, w.end);
  }
  gaps.push({ start: cursor, end: bounds.end });
  return gaps.filter((g) => g.end > g.start);
}

/** `span` cut to the drawn grid; a zero-length result means "draw nothing". */
export const clampSpan = <T extends Span>(span: T, bounds: Span): T => ({
  ...span,
  start: Math.max(span.start, bounds.start),
  end: Math.max(Math.max(span.start, bounds.start), Math.min(span.end, bounds.end)),
});

const API_DATE = 'YYYY-MM-DD';
const shiftDay = (iso: string, days: number) => dayjs(iso).add(days, 'day').format(API_DATE);
/**
 * Rows at this unit's sites. A location can be saved with no unit set
 * (`Location.business_unit` is optional) — that booking would otherwise never
 * show on either tab, so it counts as both rather than neither.
 */
export const inUnit = (rows: DashboardAppointment[], unit: DashboardBusinessUnit) =>
  rows.filter((appointment) => appointment.businessUnit === unit || appointment.businessUnit === '');

/** Today's figures: work still on the books (cancelled / no-show left out) and the distinct patients in it. */
export function countsFor(rows: DashboardAppointment[]) {
  const live = rows.filter((a) => !a.status.isVoid);
  const patientUuids = [...new Set(live.map((a) => a.patientUuid))];
  return { appointments: live.length, patients: patientUuids.length, patientUuids };
}

/** KAN-1837: today's remaining work, soonest first — live bookings not yet over (one under way still counts). */
export const upcomingOf = (rows: DashboardAppointment[], nowMinute: number) =>
  rows.filter((a) => !a.status.isVoid && a.start + a.length > nowMinute).sort((a, b) => a.start - b.start);

/**
 * Day + business-unit state for the dashboard and everything derived from it.
 * `enabled` comes from the role: a widget it cannot see sends no request.
 */
export function useDashboardDay(
  businessUnit: DashboardBusinessUnit,
  enabled: { appointments: boolean; schedule: boolean },
) {
  const today = dayjs().format(API_DATE);
  const [day, setDay] = useState(today);

  // Cached by AppLayout; decides whether a rota exists to ask for, and whose appointments to show.
  const { record } = useMyDirectoryRecord();
  const isProvider = record?.type === 'provider';
  // A provider sees their own day; an admin (or any role allowed every appointment) sees the practice's.
  const seesAll = useCan('schedule.view_all_appointments');
  const mine = isProvider || !seesAll;
  // Same query key when `day === today`, so one request feeds tiles and grid.
  const dayQuery = useDashboardAppointments(day, enabled.schedule, mine);
  const todayQuery = useDashboardAppointments(today, enabled.appointments, mine);
  const { shifts, isLoading: hoursLoading } = useTimeClock();
  const rota = useWorkDay(day, enabled.schedule && isProvider);

  const derived = useMemo(() => {
    const appointments = inUnit(dayQuery.rows, businessUnit);
    // Same rule as inUnit: a block with no unit set shows under either tab.
    const windows = rota.windows.filter((w) => w.businessUnit === businessUnit || w.businessUnit === '');
    // A block day is the provider's, not a site's: it shows on both tabs.
    const blocked = rota.blocked;
    return { appointments, windows, bounds: FULL_DAY, blocked };
  }, [dayQuery.rows, rota, businessUnit]);

  const todayCounts = useMemo(() => countsFor(inUnit(todayQuery.rows, businessUnit)), [todayQuery.rows, businessUnit]);

  const now = new Date();
  const hoursToday = duration(shifts.reduce((total, shift) => total + workedMs(shift, now), 0));

  return {
    day,
    isToday: day === today,
    scheduleLoading: dayQuery.isLoading,
    countsLoading: todayQuery.isLoading,
    hoursLoading,
    isProvider,
    rotaKnown: isProvider,
    ...derived,
    todayCounts,
    hoursToday,
    prevDay: () => setDay((d) => shiftDay(d, -1)),
    nextDay: () => setDay((d) => shiftDay(d, 1)),
    goToday: () => setDay(today),
  };
}
