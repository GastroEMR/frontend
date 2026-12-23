import { Box, Skeleton } from '@mui/material';
import { palette } from '../../../theme/palette';
import type { CalendarView } from './schedule-calendar-types';

interface ScheduleCalendarSkeletonProps {
  view: CalendarView;
}

/** Columns the real grid paints for each granularity (month = a 7-day week). */
const COLUMNS: Record<CalendarView, number> = { day: 1, week: 7, month: 7 };

/** Time rows in the day/week grids — matches the scheduler's working-hours band. */
const TIME_ROWS = 10;

/** Weeks in the month grid. */
const MONTH_ROWS = 6;

/**
 * Loading placeholder for {@link ScheduleCalendar}.
 *
 * Mirrors the real grid's structure — a header strip of day columns over either
 * a time-slotted body (day/week) or a 6-week cell grid (month) — so the layout
 * doesn't jump when the data lands.
 */
export default function ScheduleCalendarSkeleton({ view }: ScheduleCalendarSkeletonProps) {
  const columns = COLUMNS[view];
  const isMonth = view === 'month';

  return (
    <Box
      aria-busy="true"
      aria-label="Loading calendar"
      sx={{
        flex: 1,
        minHeight: 0,
        display: 'flex',
        flexDirection: 'column',
        backgroundColor: palette.solid.white,
        border: `1px solid ${palette.neutral['10']}`,
        borderRadius: '8px',
        overflow: 'hidden',
      }}
    >
      {/* Day-of-week header strip */}
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: `${isMonth ? '' : '64px '}repeat(${columns}, 1fr)`,
          borderBottom: `1px solid ${palette.neutral['10']}`,
          px: 1,
          py: 1.25,
          gap: 1,
        }}
      >
        {!isMonth && <Box />}
        {Array.from({ length: columns }).map((_, index) => (
          <Skeleton key={index} variant="text" width="60%" height={18} sx={{ mx: 'auto' }} />
        ))}
      </Box>

      {/* Body: time rows (day/week) or week rows (month) */}
      <Box sx={{ flex: 1, minHeight: 0, overflow: 'hidden', p: 1 }}>
        {Array.from({ length: isMonth ? MONTH_ROWS : TIME_ROWS }).map((_, row) => (
          <Box
            key={row}
            sx={{
              display: 'grid',
              gridTemplateColumns: `${isMonth ? '' : '64px '}repeat(${columns}, 1fr)`,
              gap: 1,
              mb: 1,
            }}
          >
            {/* Time gutter label (day/week only) */}
            {!isMonth && <Skeleton variant="text" width={44} height={14} />}

            {Array.from({ length: columns }).map((_, column) => (
              <Skeleton
                key={column}
                variant="rounded"
                height={isMonth ? 72 : 40}
                sx={{
                  borderRadius: '6px',
                  // Stagger which cells show a "block" so it reads as a
                  // calendar with appointments, not a solid wall of grey.
                  opacity: (row + column) % 3 === 0 ? 0.9 : 0.35,
                }}
              />
            ))}
          </Box>
        ))}
      </Box>
    </Box>
  );
}
