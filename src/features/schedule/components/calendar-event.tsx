import type { ReactElement } from 'react';
import { Box, Tooltip, Typography } from '@mui/material';
import VideocamOutlinedIcon from '@mui/icons-material/VideocamOutlined';
import type { DateHeaderProps, EventProps, HeaderProps, ResourceHeaderProps } from 'react-big-calendar';
import dayjs from '../../../lib/dayjs';
import { palette } from '../../../theme/palette';
import { eventStyle } from './schedule-calendar-types';
import type { CalendarEvent } from './schedule-calendar-types';

/** Week column header: "Mon 13", today's number in a filled circle. */
export function ScheduleColumnHeader({ date }: HeaderProps) {
  const d = dayjs(date);
  const isToday = d.isSame(dayjs(), 'day');
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 0.75, py: 0.5 }}>
      <Typography sx={{ fontSize: 13, color: palette.text.secondary }}>{d.format('ddd')}</Typography>
      <Box
        sx={{
          fontSize: 13,
          fontWeight: 600,
          lineHeight: 1,
          ...(isToday
            ? {
                width: 24,
                height: 24,
                borderRadius: '50%',
                backgroundColor: palette.primary.main,
                color: palette.solid.white,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }
            : { color: palette.text.primary }),
        }}
      >
        {d.format('D')}
      </Box>
    </Box>
  );
}

/** The provider's colour mark: in the Day column header, on Week/Month cards and in the legend (KAN-2085). */
export function ProviderDot({ color, size = 8 }: { color: string; size?: number }) {
  return <Box component="span" sx={{ flexShrink: 0, width: size, height: size, borderRadius: '50%', backgroundColor: color }} />;
}

/** Day view column header: one provider per column (design, KAN-1829), with the provider's dot. */
export function ScheduleResourceHeader({ label, resource }: ResourceHeaderProps<{ color?: string }>) {
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 0.75, py: 0.5, minWidth: 0 }}>
      {resource.color && <ProviderDot color={resource.color} />}
      <Typography noWrap sx={{ fontSize: 13, fontWeight: 600, color: palette.text.primary }}>
        {label}
      </Typography>
    </Box>
  );
}

/**
 * Everything on a Week/Month card, on hover: when several providers share an hour the cards are
 * too narrow to read, so the full details show here (KAN-2085).
 */
function EventDetailsTooltip({ event, children }: { event: CalendarEvent; children: ReactElement }) {
  const style = eventStyle(event);
  const line = { fontSize: 12, lineHeight: 1.5 };
  return (
    <Tooltip
      placement="top"
      enterDelay={300}
      // Touch has no hover: a long press shows the details, and a tap still opens the appointment.
      enterTouchDelay={500}
      leaveTouchDelay={4000}
      title={
        <Box sx={{ py: 0.25 }}>
          <Typography sx={{ ...line, fontWeight: 600 }}>{event.title}</Typography>
          {event.providerName && (
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
              <ProviderDot color={event.providerColor} />
              <Typography sx={line}>{event.providerName}</Typography>
            </Box>
          )}
          <Typography sx={line}>{timeRange(event)}</Typography>
          <Typography sx={line}>
            {style.label}
            {event.cancellationReason && ` · ${event.cancellationReason}`}
          </Typography>
        </Box>
      }
    >
      {children}
    </Tooltip>
  );
}

/** Card narrower than this (two or more bookings sharing a slot): only the dot and names show. */
const NARROW_CARD = '@container (max-width: 160px)';

/** "9:00 AM - 10:00 AM (Main Clinic)" — the length when the booking has no location. */
function timeRange(event: CalendarEvent): string {
  const start = dayjs(event.start);
  const end = dayjs(event.end);
  return `${start.format('h:mm A')} - ${end.format('h:mm A')} (${event.locationName || `${end.diff(start, 'minute')} min`})`;
}

/** Camera for telehealth; nothing before the name for an in-person visit (KAN-1829). */
function ModeIcon({ mode, size, color }: { mode: CalendarEvent['mode']; size: number; color: string }) {
  return mode === 'telehealth' ? <VideocamOutlinedIcon sx={{ fontSize: size, color, flexShrink: 0 }} /> : null;
}

/** Marks an instant (walk-in) booking, as the appointments list does (KAN-2046). */
export function InstantTag() {
  return (
    <Box
      component="span"
      sx={{ flexShrink: 0, px: 0.75, borderRadius: '6px', fontSize: 10.5, fontWeight: 600, lineHeight: '16px', color: palette.primary.main, backgroundColor: palette.primary['00'] }}
    >
      Instant
    </Box>
  );
}

/** Marks a booking staff fitted in over the provider's availability (KAN-2045). */
export function DoubleBookedTag() {
  return (
    <Box
      component="span"
      sx={{ flexShrink: 0, px: 0.75, borderRadius: '6px', fontSize: 10.5, fontWeight: 600, lineHeight: '16px', color: palette.warning['70'], backgroundColor: palette.warning['01'] }}
    >
      Double-booked
    </Box>
  );
}

/**
 * Day/Week event card in its status colour: patient name with the status beside
 * it on every card (KAN-1829), then the time when there is room (~72px/hr: the
 * time line goes under 45 min).
 *
 * Day view already puts each provider in their own column. In Week view every provider shares
 * one column per day, so the card leads with the provider's dot and always names the provider:
 * on its own line when the card is 40 min or longer, otherwise after the patient's name. Hovering
 * (or a long press on touch) shows everything (KAN-2085).
 */
function EventBlock({ event, withProvider }: { event: CalendarEvent; withProvider: boolean }) {
  const style = eventStyle(event);
  const durationMin = dayjs(event.end).diff(dayjs(event.start), 'minute');
  const cancelled = event.status.system_code === 'cancelled';
  const providerLine = withProvider && Boolean(event.providerName) && durationMin >= 40;
  const inlineProvider = withProvider && Boolean(event.providerName) && !providerLine;
  const timeLine = durationMin >= (providerLine ? 60 : 45);
  return (
    <Box
      sx={{
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        gap: '4px',
        px: '8px',
        py: '6px',
        borderRadius: '6px',
        border: `1px solid ${style.border}`,
        borderLeft: `3px solid ${style.fg}`,
        backgroundColor: style.bgHover,
        boxSizing: 'border-box',
        overflow: 'hidden',
        // Lets the row below drop its extras when overlapping bookings squeeze the card (KAN-2085).
        containerType: 'inline-size',
        transition: 'filter 120ms ease',
        '&:hover': { filter: 'brightness(0.96)' },
      }}
    >
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, minWidth: 0 }}>
        {withProvider && <ProviderDot color={event.providerColor} />}
        <ModeIcon mode={event.mode} size={14} color={style.fg} />
        <Typography
          title={withProvider ? undefined : event.title}
          noWrap
          sx={{ flex: 1, fontSize: 12, fontWeight: 600, color: style.fg, textDecoration: cancelled ? 'line-through' : 'none' }}
        >
          {event.title}
          {/* A card too short for its own provider line still names the provider, beside the patient. */}
          {inlineProvider && (
            <Box component="span" sx={{ fontWeight: 400, color: palette.text.secondary, textDecoration: 'none' }}>
              {` · ${event.providerName}`}
            </Box>
          )}
        </Typography>
        {/* On a squeezed card the names matter most: the card's colour already shows the status,
            and the tags and status are in the hover details. */}
        <Box sx={{ display: 'contents', [NARROW_CARD]: { display: 'none' } }}>
          {event.isInstant && <InstantTag />}
          {event.isDoubleBooked && <DoubleBookedTag />}
        </Box>
        {/* The Week card's details tooltip already carries the reason; don't nest a second one. */}
        <Tooltip title={withProvider ? '' : event.cancellationReason}>
          <Typography noWrap sx={{ flexShrink: 0, fontSize: 10.5, fontWeight: 500, color: style.fg, [NARROW_CARD]: { display: 'none' } }}>
            {style.label}
          </Typography>
        </Tooltip>
      </Box>
      {providerLine && (
        <Typography noWrap sx={{ fontSize: 11, fontWeight: 500, color: palette.text.primary }}>
          {event.providerName}
        </Typography>
      )}
      {timeLine && (
        <Typography noWrap sx={{ fontSize: 11, color: palette.text.secondary }}>
          {timeRange(event)}
        </Typography>
      )}
    </Box>
  );
}

/** Day view card: the column already names the provider. */
export function ScheduleEventBlock({ event }: EventProps<CalendarEvent>) {
  return <EventBlock event={event} withProvider={false} />;
}

/** Week view card: the provider's dot and name, with the full details on hover (KAN-2085). */
export function ScheduleWeekEventBlock({ event }: EventProps<CalendarEvent>) {
  return (
    <EventDetailsTooltip event={event}>
      <Box sx={{ height: '100%' }}>
        <EventBlock event={event} withProvider />
      </Box>
    </EventDetailsTooltip>
  );
}

/**
 * Month event chip in the status colour: the provider's dot, time, telehealth icon, the patient
 * and then the provider's name, with the full details on hover (KAN-2085).
 */
export function ScheduleEventChip({ event }: EventProps<CalendarEvent>) {
  const style = eventStyle(event);
  return (
    <EventDetailsTooltip event={event}>
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          gap: 0.5,
          px: 0.75,
          py: '3px',
          borderRadius: '4px',
          backgroundColor: style.bg,
          border: `1px solid ${style.border}`,
          minWidth: 0,
        }}
      >
        <ProviderDot color={event.providerColor} size={7} />
        <ModeIcon mode={event.mode} size={13} color={style.fg} />
        <Typography sx={{ fontSize: 11, fontWeight: 700, color: style.fg, flexShrink: 0 }}>
          {dayjs(event.start).format('h:mm A')}
        </Typography>
        <Typography noWrap sx={{ flex: 1, minWidth: 0, fontSize: 12, fontWeight: 500, color: style.fg }}>
          {event.title}
          {event.providerName && (
            <Box component="span" sx={{ fontWeight: 400, color: palette.text.secondary }}>
              {` · ${event.providerName}`}
            </Box>
          )}
        </Typography>
      </Box>
    </EventDetailsTooltip>
  );
}

/** Month cell date number: left-aligned; today's in a filled circle. */
export function ScheduleMonthDate({ date }: DateHeaderProps) {
  const d = dayjs(date);
  const isToday = d.isSame(dayjs(), 'day');
  return (
    <Box sx={{ display: 'flex', justifyContent: 'flex-start', p: '4px 6px' }}>
      <Box
        sx={{
          fontSize: 12,
          fontWeight: 600,
          lineHeight: 1,
          ...(isToday
            ? {
                width: 22,
                height: 22,
                borderRadius: '50%',
                backgroundColor: palette.primary.main,
                color: palette.solid.white,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }
            : { color: palette.text.primary }),
        }}
      >
        {d.format('D')}
      </Box>
    </Box>
  );
}
