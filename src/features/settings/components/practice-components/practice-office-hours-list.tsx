import { Box, Typography } from '@mui/material';
import { palette } from '../../../../theme/palette';
import { WEEKDAYS } from '../../constants/appointment-constants/availability-constants';
import type { OfficeHours } from '../../types';
import { formatTime } from '../../../../lib/formatters';

export interface PracticeOfficeHoursListProps {
  hours: OfficeHours[];
}


/**
 * The week's opening hours, one row per day.
 *
 * Every day is listed, closed ones included: "Sunday — Closed" is a fact a
 * patient-facing screen needs to state, and a list that silently omits Sunday
 * cannot be told apart from one where Sunday was never set up.
 */
export default function PracticeOfficeHoursList({ hours }: PracticeOfficeHoursListProps) {
  return (
    <Box>
      {WEEKDAYS.map((weekday) => {
        const day = hours.find((entry) => entry.day === weekday.id);
        const isOpen = day?.isOpen ?? false;

        return (
          <Box
            key={weekday.id}
            sx={{
              display: 'flex',
              alignItems: 'baseline',
              justifyContent: 'space-between',
              gap: 2,
              py: 0.5,
            }}
          >
            <Typography sx={{ fontSize: 14, color: palette.text.primary }}>
              {weekday.label}
            </Typography>
            <Typography
              sx={{
                fontSize: 14,
                // Closed days recede: the eye is scanning for when the practice
                // is open, and six identical times plus one "Closed" reads
                // fastest when the exception is the quiet one.
                color: isOpen ? palette.text.primary : palette.text.secondary,
                fontVariantNumeric: 'tabular-nums',
                whiteSpace: 'nowrap',
              }}
            >
              {isOpen && day
                ? `${formatTime(day.openTime)} - ${formatTime(day.closeTime)}`
                : 'Closed'}
            </Typography>
          </Box>
        );
      })}
    </Box>
  );
}
