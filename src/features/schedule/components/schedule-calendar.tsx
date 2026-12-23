import { useEffect, useMemo, useRef, useState } from 'react';
import { Box, Typography } from '@mui/material';
import { Calendar, dayjsLocalizer, type SlotInfo, type View } from 'react-big-calendar';
import dayjs, { rawDayjs } from '../../../lib/dayjs';
import 'react-big-calendar/lib/css/react-big-calendar.css';
import { LookupDeniedHint } from '../../../components/common';
import { palette } from '../../../theme/palette';
import { thinScrollbarSx } from '../../../theme/scrollbar';
import {
  ProviderDot,
  ScheduleColumnHeader,
  ScheduleEventBlock,
  ScheduleEventChip,
  ScheduleMonthDate,
  ScheduleResourceHeader,
  ScheduleWeekEventBlock,
} from './calendar-event';
import type { CalendarEvent, CalendarView } from './schedule-calendar-types';


// The real dayjs (`rawDayjs`), not the zoned wrapper: `dayjsLocalizer` extends whatever it's given
// with its own plugins (minMax, localeData, …), and only the real module object can hold onto those
// statics (see the comment on `rawDayjs` in `lib/dayjs.ts`) — KAN-2102.
// Monday-first weeks come from the app-wide locale setup in `lib/dayjs.ts`.
const localizer = dayjsLocalizer(rawDayjs);

// --- Timezone fix for react-big-calendar's dayjs localizer -----------------
// RBC builds the day grid's min/max/scroll times with `localizer.merge`, whose
// stock implementation reparses a "MM/DD/YYYY HH:mm:ss" STRING. With our `utc`
// + `timezone` dayjs plugins loaded, that ambiguous string parses as GMT, so in
// a +offset zone (e.g. IST, +5:30) midnight came back as the *previous* day
// 18:30 — which rotated the whole hour gutter (it started at 6:30 PM and the day
// appeared to "end" at 5:30 PM). Rebuild the merged date with arithmetic instead
// of string parsing so it stays in browser-local time and the grid runs a clean
// 12 AM → 11:59 PM. (Verified headlessly under Asia/Kolkata.)
localizer.merge = (date?: Date, time?: Date) => {
  if (!date && !time) return null;
  const t = dayjs(time);
  return dayjs(date).startOf('day').hour(t.hour()).minute(t.minute()).second(t.second()).toDate();
};

// Daylight saving: with the timezone plugin on, RBC's dayjs localizer measures DST with the
// BROWSER's offsets (its `!dayjs.tz` check is true for `dayjs.tz` itself), so on a switch Sunday
// with VITE_APP_TIMEZONE set every time sat an hour off. Measure on the app's clock instead.
localizer.getDstOffset = (start: Date, end: Date) => dayjs(end).utcOffset() - dayjs(start).utcOffset();
localizer.getMinutesFromMidnight = (date: Date) => dayjs(date).hour() * 60 + dayjs(date).minute();

// Day/Week views open scrolled to business hours (08:00) instead of RBC's
// default (the middle of the night) — or to the first appointment in view when
// it starts earlier, so an early case is never hidden above the fold (KAN-2030).
const BUSINESS_HOURS_MINUTES = 8 * 60;

// Full-day grid bounds: 12:00 AM → 11:59 PM on the app's clock. RBC's dayjs localizer
// measures the range as minutes-from-midnight in dayjs's zone (getMinutesFromMidnight
// uses dayjs(x).diff(startOf('day'))), so the bounds are built on that same clock —
// a browser-local `new Date(2000, 0, 1)` is not midnight once VITE_APP_TIMEZONE is set.
// (Date.UTC here would land at 5:30 AM → 5:29 AM in a +offset zone = an inverted
// range that collapses the whole grid.)
const GRID_DAY = '2000-01-01';
const DAY_MIN_TIME = dayjs(`${GRID_DAY}T00:00`).toDate();
const DAY_MAX_TIME = dayjs(`${GRID_DAY}T23:59`).toDate();

/**
 * A provider with appointments in view: a column in Day view (one column per provider with
 * appointments), an entry in the Week/Month legend (KAN-2085).
 */
export interface CalendarResource {
  id: string;
  title: string;
  /** The provider's dot colour, the same one their cards carry. */
  color?: string;
}

interface ScheduleCalendarProps {
  date: Date;
  view: CalendarView;
  events: CalendarEvent[];
  /**
   * The providers in view: Day view draws them as columns. Week/Month have one column per date,
   * so there they're a colour legend above the grid instead (KAN-2085).
   */
  resources?: CalendarResource[];
  /** The provider list was refused (403): the legend becomes a `LookupDeniedHint`. */
  providersDenied?: boolean;
  onNavigate: (date: Date) => void;
  onSelectEvent: (event: CalendarEvent) => void;
  /**
   * Clicking empty space in the grid — a day cell in Month, a time slot in
   * Day/Week — with the start of what was clicked. Optional: the grid is only
   * selectable for callers that have somewhere to take the click (e.g. the
   * Appointments page opens the Schedule modal on that date). Days before
   * today never fire it — nothing can be booked in the past.
   */
  onSelectSlot?: (start: Date) => void;
}

/**
 * Day/Week/Month scheduler built on react-big-calendar. The app's own toolbar
 * (e.g. AppointmentsHeader / TriageHeader) drives date + view, so RBC's built-in toolbar is
 * hidden and the calendar is fully controlled. Event blocks and chrome are
 * themed to the app via the status palette and Inter type.
 */
export default function ScheduleCalendar({
  date,
  view,
  events,
  resources,
  providersDenied = false,
  onNavigate,
  onSelectEvent,
  onSelectSlot,
}: ScheduleCalendarProps) {
  // Live "now" label mirroring RBC's current-time line (RBC has no slot for
  // it). We track the line's position and render our own time label in the
  // gutter, refreshed on scroll/resize and every 30s.
  const wrapperRef = useRef<HTMLDivElement>(null);
  const scrollMinutes = Math.min(BUSINESS_HOURS_MINUTES, ...events.map((e) => dayjs(e.start).hour() * 60 + dayjs(e.start).minute()));
  const [nowLabel, setNowLabel] = useState<{ top: number; text: string } | null>(null);

  useEffect(() => {
    const root = wrapperRef.current;
    if (!root) return undefined;

    const sync = () => {
      const content = root.querySelector('.rbc-time-content');
      const indicator = root.querySelector('.rbc-current-time-indicator');
      if (!content || !indicator) {
        setNowLabel(null);
        return;
      }
      const iRect = indicator.getBoundingClientRect();
      const cRect = content.getBoundingClientRect();
      const rootRect = root.getBoundingClientRect();
      // Hide when the line is scrolled out of the visible time area.
      if (iRect.top < cRect.top - 1 || iRect.top > cRect.bottom + 1) {
        setNowLabel(null);
        return;
      }
      setNowLabel({ top: iRect.top - rootRect.top, text: dayjs().format('h:mm A') });
    };

    // Coalesce rapid scroll/resize events into one sync per animation frame.
    let frame = 0;
    const onScrollOrResize = () => {
      if (frame) return;
      frame = window.requestAnimationFrame(() => {
        frame = 0;
        sync();
      });
    };

    sync();
    const interval = setInterval(sync, 30000);
    const content = root.querySelector('.rbc-time-content');
    content?.addEventListener('scroll', onScrollOrResize, { passive: true });
    window.addEventListener('resize', onScrollOrResize);
    return () => {
      clearInterval(interval);
      if (frame) window.cancelAnimationFrame(frame);
      content?.removeEventListener('scroll', onScrollOrResize);
      window.removeEventListener('resize', onScrollOrResize);
    };
    // date.getTime() (not the Date object) so a fresh `date.toDate()` each parent
    // render doesn't needlessly tear down and re-subscribe this effect.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, date.getTime(), events]);

  // Strip RBC's default event chrome — the custom event components own all
  // visuals (tinted block for day/week, chip for month).
  const eventPropGetter = useMemo(
    () => () => ({
      style: { backgroundColor: 'transparent', border: 'none', padding: 0, margin: 0 },
    }),
    [],
  );

  // Past days read as unavailable — the same muted fill as out-of-range month
  // days, and a cursor that says the cell can't be picked. Only meaningful when
  // the grid is selectable; otherwise every day looks the same as before.
  const dayPropGetter = useMemo(
    () => (day: Date) => {
      if (!onSelectSlot || !dayjs(day).isBefore(dayjs(), 'day')) return {};
      return {
        style: { backgroundColor: palette.neutral['05'], cursor: 'not-allowed' },
      };
    },
    [onSelectSlot],
  );

  // Day/Week use the block renderer + the "Mon 13" column header (Week's block also names the
  // provider, since every provider shares one day column there); Month uses the compact chip.
  const components = useMemo(
    () => ({
      event: ScheduleEventBlock,
      week: { header: ScheduleColumnHeader, event: ScheduleWeekEventBlock },
      day: { header: ScheduleColumnHeader },
      month: { event: ScheduleEventChip, dateHeader: ScheduleMonthDate },
      resourceHeader: ScheduleResourceHeader,
    }),
    [],
  );

  // Provider columns are a Day-view idea; handing RBC resources in Week would
  // multiply seven date columns by every provider.
  const dayResources = view === 'day' && resources && resources.length > 0 ? resources : undefined;

  return (
    <Box
      ref={wrapperRef}
      sx={{
        position: 'relative',
        // Flex column with min-height:0 so the calendar fills the bounded space
        // and its internal time grid (.rbc-time-content) becomes the scroll area,
        // instead of laying out the full 24h and clipping late-day appointments.
        flex: 1,
        minHeight: 0,
        display: 'flex',
        flexDirection: 'column',
        // Clip to the card so nothing can spill past the bottom — this forces the
        // time grid (.rbc-time-content) to be the ONLY scroll area, so every hour
        // (incl. late-day appointments) is reachable via its scrollbar.
        overflow: 'hidden',
        // On a phone seven day columns are unreadable, so the grid keeps a readable width and scrolls sideways.
        overflowX: { xs: 'auto', sm: 'hidden' },
        backgroundColor: palette.solid.white,
        border: `1px solid ${palette.neutral['10']}`,
        borderRadius: '6px',
        p: 1.5,
        // Theme react-big-calendar to the app (Inter, palette tokens, Figma feel).
        '& .rbc-calendar': { fontFamily: '"Inter", sans-serif', flex: 1, minHeight: 0, minWidth: { xs: 720, sm: 0 } },
        // The time grid owns vertical scrolling (with the app's thin scrollbar),
        // and a little bottom room so the last appointment isn't flush to the edge.
        '& .rbc-time-content': { overflowY: 'auto', paddingBottom: '8px', ...thinScrollbarSx },
        '& .rbc-header': {
          padding: '8px 6px',
          fontSize: 13,
          fontWeight: 600,
          color: palette.text.secondary,
          borderColor: palette.stroke['02'],
        },
        // Single frame: the wrapper card is the only outer border — drop RBC's
        // own outer border so there's no border-in-border.
        '& .rbc-time-view, & .rbc-month-view': { border: 'none' },
        // Internal grid lines stay subtle.
        '& .rbc-time-header, & .rbc-time-content, & .rbc-day-bg, & .rbc-time-header-content, & .rbc-timeslot-group, & .rbc-day-slot, & .rbc-time-slot':
          { borderColor: palette.stroke['02'] },
        // No all-day row — removes the empty band under the week header and
        // the top gap in day view (we have no all-day events).
        '& .rbc-allday-cell': { display: 'none' },
        '& .rbc-time-header': { minHeight: 0 },
        '& .rbc-off-range-bg': { backgroundColor: palette.neutral['05'] },
        // No blue "today" fill — the current-time line marks today instead.
        '& .rbc-today': { backgroundColor: 'transparent' },
        // Current-time line with a big dot at its start (Figma).
        '& .rbc-current-time-indicator': {
          backgroundColor: palette.primary.main,
          height: 2,
          '&::before': {
            content: '""',
            position: 'absolute',
            left: -5,
            top: -4,
            width: 10,
            height: 10,
            borderRadius: '50%',
            backgroundColor: palette.primary.main,
          },
        },
        // Taller hour rows so a 60-min card is a proper block (Figma spacing).
        '& .rbc-timeslot-group': { minHeight: 72 },
        '& .rbc-event': {
          boxShadow: 'none',
          borderRadius: '6px',
          transition: 'box-shadow 120ms ease, transform 120ms ease',
        },
        // Our custom card renders its own time — hide RBC's default label.
        '& .rbc-event-label': { display: 'none' },
        // Gentle lift on hover for interactivity feedback.
        '& .rbc-event:hover': { boxShadow: '0 4px 12px rgba(16, 24, 40, 0.10)' },
        // Selected: soft primary ring + elevation instead of a boxy outline.
        '& .rbc-event:focus, & .rbc-day-slot .rbc-event:focus': { outline: 'none' },
        '& .rbc-event.rbc-selected': {
          boxShadow: `0 0 0 2px ${palette.primary.main}, 0 8px 18px rgba(16, 24, 40, 0.14)`,
        },
        '& .rbc-show-more': {
          color: palette.primary.main,
          fontSize: 12,
          fontWeight: 500,
          backgroundColor: 'transparent',
          marginLeft: '4px',
        },
        // Month view: taller cells, left-aligned dates, small chip gaps.
        '& .rbc-month-row': { minHeight: 104 },
        '& .rbc-date-cell': { textAlign: 'left', padding: 0 },
        '& .rbc-row-segment': { padding: '0 4px 2px' },
        '& .rbc-time-gutter, & .rbc-label': { fontSize: 12, color: palette.text.secondary },
        // Day view without provider columns: the toolbar already shows the
        // date — drop RBC's day header so the grid uses the full height.
        ...(view === 'day' && !dayResources && { '& .rbc-time-header': { display: 'none' } }),
        // With provider columns the header row IS the provider names; hide
        // only the repeated date line under each of them.
        ...(dayResources && { '& .rbc-time-header-content > .rbc-row.rbc-row-resource + .rbc-row': { display: 'none' } }),
      }}
    >
      {/* Week/Month: which colour is which provider (KAN-2085). Day names them in the column headers.
          A refused provider list says so rather than labelling everyone "Provider". */}
      {view !== 'day' && providersDenied && events.length > 0 && (
        <Box sx={{ pb: 1 }}>
          <LookupDeniedHint thing="provider names" />
        </Box>
      )}
      {view !== 'day' && !providersDenied && resources && resources.length > 0 && (
        <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: 2, rowGap: 0.5, pb: 1 }}>
          {resources.map((r) => (
            <Box key={r.id} sx={{ display: 'flex', alignItems: 'center', gap: 0.75, minWidth: 0 }}>
              {r.color && <ProviderDot color={r.color} />}
              <Typography noWrap sx={{ fontSize: 12, color: palette.text.secondary }}>{r.title}</Typography>
            </Box>
          ))}
        </Box>
      )}
      <Calendar
        // RBC reads scrollToTime only on mount: remount when the first appointment moves it.
        key={scrollMinutes}
        localizer={localizer}
        events={events}
        date={date}
        view={view as View}
        onNavigate={onNavigate}
        // View changes come from the app header; ignore RBC's internal requests.
        onView={() => undefined}
        toolbar={false}
        views={['day', 'week', 'month']}
        startAccessor="start"
        endAccessor="end"
        resources={dayResources}
        resourceIdAccessor={(resource) => (resource as CalendarResource).id}
        resourceTitleAccessor={(resource) => (resource as CalendarResource).title}
        resourceAccessor={(event) => (event as CalendarEvent).resourceId}
        onSelectEvent={(event) => onSelectEvent(event as CalendarEvent)}
        // RBC ignores clicks that land on an event or the "n more" link, so
        // this only fires for empty space.
        selectable={Boolean(onSelectSlot)}
        // Past days are dead to the click (and greyed by dayPropGetter): an
        // appointment can only be booked from today forward.
        onSelectSlot={(slot: SlotInfo) => {
          if (dayjs(slot.start).isBefore(dayjs(), 'day')) return;
          onSelectSlot?.(slot.start);
        }}
        dayPropGetter={dayPropGetter}
        eventPropGetter={eventPropGetter}
        // RBC's default 'overlap' layout pairs any two events starting < 30 min
        // apart, so 3:00–3:20 and 3:20–3:40 sat side by side; 'no-overlap'
        // splits a column only for a real overlap (KAN-2046).
        dayLayoutAlgorithm="no-overlap"
        components={components}
        messages={{ showMore: (count: number) => `${count} more...` }}
        scrollToTime={dayjs(`${GRID_DAY}T00:00`).add(scrollMinutes, 'minute').toDate()}
        min={DAY_MIN_TIME}
        max={DAY_MAX_TIME}
        popup
      />

      {/* Live current-time label, aligned to RBC's now-line (Day/Week only). */}
      {view !== 'month' && nowLabel && (
        <Box
          sx={{
            position: 'absolute',
            left: 8,
            top: nowLabel.top,
            transform: 'translateY(-50%)',
            zIndex: 5,
            pointerEvents: 'none',
            backgroundColor: palette.primary.main,
            color: palette.solid.white,
            borderRadius: '4px',
            px: 0.75,
            py: '1px',
          }}
        >
          <Typography sx={{ fontSize: 11, fontWeight: 600, lineHeight: 1.4, whiteSpace: 'nowrap' }}>
            {nowLabel.text}
          </Typography>
        </Box>
      )}
    </Box>
  );
}
