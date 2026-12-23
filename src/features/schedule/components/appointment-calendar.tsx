import { useEffect, useState } from 'react';
import dayjs, { type Dayjs } from '../../../lib/dayjs';
import { Box, IconButton, Typography } from '@mui/material';
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import { palette } from '../../../theme/palette';

interface AppointmentCalendarProps {
  selectedDate: Dayjs | null;
  onSelect: (date: Dayjs) => void;
}

const WEEKDAYS = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];

/**
 * Static month calendar for the Schedule Appointment modal. Monday-first grid
 * with prev/next month navigation; selecting an in-month day highlights it.
 * No availability logic — static UI.
 */
export default function AppointmentCalendar({ selectedDate, onSelect }: AppointmentCalendarProps) {
  const [month, setMonth] = useState<Dayjs>((selectedDate ?? dayjs()).startOf('month'));

  // Follow the selected date into its month, so a day picked from outside this
  // grid (e.g. clicked on the schedule calendar before the modal opened) is
  // actually visible instead of the grid sitting on an unrelated month. Keyed
  // on the month string so paging with the arrows isn't undone.
  const selectedMonthKey = selectedDate ? selectedDate.format('YYYY-MM') : null;
  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    if (selectedMonthKey) setMonth(dayjs(`${selectedMonthKey}-01`));
  }, [selectedMonthKey]);
  /* eslint-enable react-hooks/set-state-in-effect */

  const startOfMonth = month.startOf('month');
  // dayjs day(): 0=Sun..6=Sat → shift so Monday is column 0.
  const firstWeekday = (startOfMonth.day() + 6) % 7;
  const gridStart = startOfMonth.subtract(firstWeekday, 'day');
  const cells = Array.from({ length: 42 }, (_, i) => {
    const date = gridStart.add(i, 'day');
    return { date, inMonth: date.month() === month.month() };
  });

  return (
    <Box
      sx={{
        border: `1px solid ${palette.neutral['10']}`,
        borderRadius: '12px',
        p: 2,
        width: '100%',
      }}
    >
      {/* Header */}
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1 }}>
        <IconButton size="small" onClick={() => setMonth(month.subtract(1, 'month'))} aria-label="Previous month">
          <ChevronLeftIcon fontSize="small" />
        </IconButton>
        <Typography sx={{ fontSize: 14, fontWeight: 600, color: palette.text.primary }}>
          {month.format('MMMM YYYY')}
        </Typography>
        <IconButton size="small" onClick={() => setMonth(month.add(1, 'month'))} aria-label="Next month">
          <ChevronRightIcon fontSize="small" />
        </IconButton>
      </Box>

      {/* Weekday header */}
      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', mb: 0.5 }}>
        {WEEKDAYS.map((d) => (
          <Typography
            key={d}
            sx={{ textAlign: 'center', fontSize: 12, color: palette.text.secondary, py: 0.5 }}
          >
            {d}
          </Typography>
        ))}
      </Box>

      {/* Day grid */}
      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', rowGap: 0.5 }}>
        {cells.map(({ date, inMonth }) => {
          const selected = selectedDate ? selectedDate.isSame(date, 'day') : false;
          // Can't book in the past — only current/future in-month days are pickable.
          const isPast = date.isBefore(dayjs(), 'day');
          const selectable = inMonth && !isPast;
          return (
            <Box key={date.format('YYYY-MM-DD')} sx={{ display: 'flex', justifyContent: 'center', py: 0.25 }}>
              <Box
                component="button"
                type="button"
                disabled={!selectable}
                onClick={() => selectable && onSelect(date)}
                sx={{
                  width: 32,
                  height: 32,
                  borderRadius: '50%',
                  border: 'none',
                  cursor: selectable ? 'pointer' : 'default',
                  fontSize: 13,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: selected ? palette.primary.main : 'transparent',
                  color: selected
                    ? palette.primary.contrastText
                    : selectable
                      ? palette.text.primary
                      : palette.neutral['30'],
                  '&:hover': selectable && !selected ? { backgroundColor: palette.neutral['05'] } : undefined,
                }}
              >
                {date.date()}
              </Box>
            </Box>
          );
        })}
      </Box>
    </Box>
  );
}
