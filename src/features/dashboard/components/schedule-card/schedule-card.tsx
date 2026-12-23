import { useEffect, useRef } from 'react';
import { Box, IconButton, Skeleton, Typography } from '@mui/material';
import dayjs from '../../../../lib/dayjs';
import { detectTimezone } from '../../../../lib/timezones';
import { palette } from '../../../../theme/palette';
import { CustomButton, MaterialSymbol } from '../../../../components/common';
import {
  appointmentSummary,
  clampSpan,
  clockLabel,
  layoutLanes,
  offSpans,
  upcomingOf,
  type Span,
} from '../../hooks/use-dashboard-day';
import type { BlockedSpan, DashboardAppointment, WorkWindow } from '../../types';
import DashboardCard from '../dashboard-card';
import {
  PX_PER_MIN,
  blockSx,
  blockedBandSx,
  dayBarSx,
  dayLabelSx,
  gridSx,
  hourRuleSx,
  navButtonSx,
  nowLineSx,
  offBandSx,
} from './schedule-card-styles';
import { DATE_FORMAT } from '../../../../lib/formatters';

interface ScheduleCardProps {
  day: string;
  appointments: DashboardAppointment[];
  windows: WorkWindow[];
  blocked: BlockedSpan[];
  bounds: Span;
  /** A provider's rota was fetched; staff have none, so nothing is hatched. */
  rotaKnown: boolean;
  /** Staff see several providers' bookings, so each block names its provider. */
  showProvider: boolean;
  isLoading: boolean;
  isToday: boolean;
  onPrevDay: () => void;
  onNextDay: () => void;
  onToday: () => void;
  /** A block (or an upcoming row) opens that appointment's details (KAN-1836). */
  onOpen?: (appointmentId: string) => void;
}

export default function ScheduleCard({
  day,
  appointments,
  windows,
  blocked,
  bounds,
  rotaKnown,
  showProvider,
  isLoading,
  isToday,
  onPrevDay,
  onNextDay,
  onToday,
  onOpen,
}: ScheduleCardProps) {
  const opener = (id: string) => (onOpen ? {
    role: 'button' as const,
    tabIndex: 0,
    onClick: () => onOpen(id),
    onKeyDown: (event: React.KeyboardEvent) => { if (event.key === 'Enter') onOpen(id); },
  } : {});
  const y = (minute: number) => (minute - bounds.start) * PX_PER_MIN;
  const now = dayjs();
  const timezone = now.toDate().toLocaleTimeString('en-US', { timeZone: detectTimezone(), timeZoneName: 'short' }).split(' ').pop();
  const nowMinute = now.hour() * 60 + now.minute();
  const showNow = isToday && nowMinute >= bounds.start && nowMinute <= bounds.end;
  const booked = appointments.filter((a) => !a.status.isVoid).length;
  const upcoming = upcomingOf(appointments, nowMinute);
  const summary = appointmentSummary(appointments);

  const hours = Array.from({ length: (bounds.end - bounds.start) / 60 + 1 }, (_, i) => bounds.start + i * 60);

  // Open on what matters: the current time today, else the day's first appointment, else 8 AM — a little above it.
  // The card's own body is what scrolls (`DashboardCard`), so aim that — the grid's parent.
  const gridRef = useRef<HTMLDivElement>(null);
  const firstStart = appointments.length ? Math.min(...appointments.map((a) => a.start)) : null;
  const focusMinute = showNow ? nowMinute : firstStart ?? 8 * 60;
  useEffect(() => {
    const grid = gridRef.current;
    const body = grid?.parentElement;
    if (!grid || !body || isLoading) return;
    // Where the grid starts inside the scrolling body, whatever is positioned in between.
    const gridTop = grid.getBoundingClientRect().top - body.getBoundingClientRect().top + body.scrollTop;
    body.scrollTop = Math.max(0, gridTop + y(focusMinute) - body.clientHeight / 3);
    // Re-aim when the day or its data changes, not on every minute tick.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [day, isLoading, firstStart]);

  const dayBar = (
    <Box sx={dayBarSx}>
      <Typography sx={{ fontSize: 12, fontWeight: 600, color: palette.neutral['50'] }}>{timezone}</Typography>
      <IconButton size="small" aria-label="Previous day" onClick={onPrevDay} sx={navButtonSx}>
        <MaterialSymbol name="chevron_left" size={20} />
      </IconButton>
      <Typography sx={dayLabelSx} aria-live="polite">
        {dayjs(day).format(`dddd, ${DATE_FORMAT}`)}
      </Typography>
      <IconButton size="small" aria-label="Next day" onClick={onNextDay} sx={navButtonSx}>
        <MaterialSymbol name="chevron_right" size={20} />
      </IconButton>
      <Box sx={{ flex: 1 }} />
      {/* KAN-1838: right-aligned beside Today — the day's appointment time, or that there is none
          (cancelled / no-show don't count). */}
      {!isLoading && (
        <Typography role="status" sx={{ fontSize: 13, color: palette.neutral['60'] }}>
          {summary ?? (isToday ? 'No appointments scheduled for today.' : 'No appointments scheduled for this day.')}
        </Typography>
      )}
      {!isToday && (
        <CustomButton variant="outline" size="sm" onClick={onToday}>
          Today
        </CustomButton>
      )}
    </Box>
  );

  return (
    <DashboardCard icon="calendar_month" title="My Schedule" count={isLoading ? undefined : `${booked} booked`} subhead={dayBar} sx={{ height: { xs: 520, lg: 'auto' } }}>
      {isLoading ? (
        <Skeleton variant="rectangular" height={y(bounds.end)} sx={{ m: 2 }} />
      ) : (
      <Box ref={gridRef} sx={gridSx(y(bounds.end))} role="region" aria-label="My schedule">
        {offSpans(windows, bounds, rotaKnown).map((s) => (
          <Box key={`off-${s.start}`} sx={offBandSx(y(s.start), (s.end - s.start) * PX_PER_MIN)} aria-hidden="true" />
        ))}
        {blocked
          .map((b) => clampSpan(b, bounds))
          .filter((b) => b.end > b.start)
          .map((b) => (
            <Box key={`bd-${b.start}-${b.title}`} sx={blockedBandSx(y(b.start), (b.end - b.start) * PX_PER_MIN)} aria-hidden="true">
              {b.end - b.start >= 45 && b.title}
            </Box>
          ))}
        {hours.map((m) => (
          <Box key={m} sx={hourRuleSx(y(m))}>
            <span>{clockLabel(m)}</span>
          </Box>
        ))}
        {layoutLanes(appointments).map(({ appt, lane, lanes }) => {
          const end = appt.start + appt.length;
          const isVoid = appt.status.isVoid;
          // KAN-1837: the visit type and location on the block; the reason stays in the hover title.
          const detail = [showProvider && appt.provider, appt.visitType, appt.location].filter(Boolean).join(' · ');
          return (
            <Box
              key={appt.id}
              sx={blockSx({ top: y(appt.start), height: appt.length * PX_PER_MIN, lane, lanes }, appt.status.tone, isVoid)}
              style={onOpen ? { cursor: 'pointer' } : undefined}
              title={[`${clockLabel(appt.start)}–${clockLabel(end)} (${appt.length} min)`, appt.patient, appt.status.label, detail, appt.reason].filter(Boolean).join(' · ')}
              {...opener(appt.id)}
            >
              <span className="time">
                {clockLabel(appt.start)} · {appt.length}m
              </span>
              <span className="name">{appt.patient}</span>
              <span className="why">{detail}</span>
              <span className="status">{appt.status.label}</span>
            </Box>
          );
        })}
        {showNow && (
          <Box sx={nowLineSx(y(nowMinute))} aria-hidden="true">
            <span>{clockLabel(nowMinute)}</span>
          </Box>
        )}
      </Box>
      )}
      {/* KAN-1837: today's remaining appointments as a list, soonest first — patient, time, visit type, location. */}
      {!isLoading && isToday && upcoming.length > 0 && (
        <Box component="section" aria-label="Upcoming today" sx={{ mx: 2, mb: 2 }}>
          <Typography sx={{ fontSize: 13, fontWeight: 600, color: palette.text.primary, mb: 1 }}>Upcoming today · {upcoming.length}</Typography>
          <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0, border: `1px solid ${palette.neutral['10']}`, borderRadius: '8px' }}>
            {upcoming.map((a, i) => (
              <Box
                component="li" key={a.id}
                sx={{ display: 'grid', gridTemplateColumns: { xs: '72px 1fr', sm: '84px 1.4fr 1fr 1fr' }, gap: 1, alignItems: 'center', px: 1.5, py: 1, fontSize: 13, borderTop: i ? `1px solid ${palette.neutral['10']}` : 'none', cursor: onOpen ? 'pointer' : undefined }}
                {...opener(a.id)}
              >
                <Box sx={{ fontVariantNumeric: 'tabular-nums', fontWeight: 600, color: palette.text.primary }}>{clockLabel(a.start)}</Box>
                <Box sx={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontWeight: 600, color: palette.text.primary }} title={a.patient}>
                  {a.patient}{showProvider && a.provider ? <Box component="span" sx={{ fontWeight: 400, color: palette.neutral['60'] }}> · {a.provider}</Box> : null}
                </Box>
                <Box sx={{ gridColumn: { xs: '2', sm: 'auto' }, color: palette.neutral['60'] }}>{a.visitType || '—'}</Box>
                <Box sx={{ gridColumn: { xs: '2', sm: 'auto' }, color: palette.neutral['60'] }}>{a.location || '—'}</Box>
              </Box>
            ))}
          </Box>
        </Box>
      )}
    </DashboardCard>
  );
}
