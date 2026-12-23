import { useState } from 'react';
import { Box } from '@mui/material';
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs';
import { DateCalendar } from '@mui/x-date-pickers/DateCalendar';
import dayjs, { type Dayjs } from '../../../lib/dayjs';
import { palette } from '../../../theme/palette';
import { useIsProvider } from '../hooks/use-is-provider';
import {
  useAppointmentTypeOptions,
  useLocationOptions,
  useProviderOptions,
  useStatusOptions,
} from '../data/use-schedule-options';
import { CARE_TYPE_OPTIONS, MODE_OPTIONS } from '../constants/filter-options';
import type { AppointmentFilters } from '../types';
import FilterPanel, { type FilterField } from './filter-panel';

interface AppointmentFiltersPanelProps {
  date: Dayjs;
  filters: AppointmentFilters;
  /** `day` is set when a day was picked in the month grid since the last Apply. */
  onFilterChange: (next: AppointmentFilters, day?: Dayjs) => void;
  onClose: () => void;
}

type AppointmentFilterKey = Exclude<keyof AppointmentFilters, 'timezone'>;

/**
 * The Appointments tab's filter rail (design): a month grid that IS the date field, then six multi-selects —
 * Provider (staff only), Location, Appointment Type, Care Type, Status, Mode. Days are always read in the browser's time zone —
 * `emptyFilters.timezone`, never shown. Rendered inline on desktop or inside a Drawer on mobile by the page.
 */
export default function AppointmentFiltersPanel({ date, filters, onFilterChange, onClose }: AppointmentFiltersPanelProps) {
  // The picked day is a draft like the selects: Apply narrows the list to it, collapsing drops it (KAN-2031).
  const [pickedDay, setPickedDay] = useState<Dayjs | null>(null);
  const providers = useProviderOptions();
  const locations = useLocationOptions();
  const appointmentTypes = useAppointmentTypeOptions();
  const statuses = useStatusOptions();
  // A provider is only ever served their own appointments (KAN-1846, enforced
  // by the API), so a Provider filter would offer choices that return nothing.
  const isProvider = useIsProvider();

  const fields: FilterField<AppointmentFilterKey>[] = [
    ...(isProvider ? [] : [{ key: 'providers' as const, label: 'Provider', placeholder: 'All providers', options: providers.options }]),
    { key: 'locations', label: 'Location', placeholder: 'All locations', options: locations.options },
    { key: 'appointmentTypes', label: 'Appointment Type', placeholder: 'All appointment types', options: appointmentTypes.options },
    { key: 'careTypes', label: 'Care Type', placeholder: 'All care types', options: CARE_TYPE_OPTIONS },
    { key: 'statuses', label: 'Status', placeholder: 'All statuses', options: statuses.options },
    { key: 'modes', label: 'Mode', placeholder: 'All modes', options: MODE_OPTIONS },
  ];
  const { timezone, ...lists } = filters;

  return (
    <FilterPanel
      fields={fields}
      filters={lists}
      onFilterChange={(next, cleared) => {
        // Clear resets the date too: back to today, not the last applied day (KAN-1834).
        onFilterChange({ ...next, timezone }, cleared ? dayjs() : pickedDay ?? undefined);
        setPickedDay(null);
      }}
      // A date away from today is a filter Clear can undo, even with no select picked.
      canClear={Boolean(pickedDay) || !date.isSame(dayjs(), 'day')}
      onClose={() => { setPickedDay(null); onClose(); }}
      top={
        <Box sx={{ border: `1px solid ${palette.stroke['02']}`, borderRadius: '8px' }}>
          <LocalizationProvider dateAdapter={AdapterDayjs}>
            <DateCalendar
              value={pickedDay ?? date}
              onChange={(next) => next && setPickedDay(next)}
              // The header opens year → month, so a year back is two clicks, not twelve arrows.
              views={['year', 'month', 'day']}
              openTo="day"
              sx={{
                width: '100%',
                m: 0,
                '& .MuiPickersCalendarHeader-label': { fontSize: 14, fontWeight: 600 },
                '& .MuiDayCalendar-weekDayLabel': { fontSize: 12, color: palette.text.secondary },
                '& .MuiPickersDay-root': { fontSize: 13 },
                '& .Mui-selected': {
                  backgroundColor: `${palette.primary.main} !important`,
                  color: palette.solid.white,
                },
              }}
            />
          </LocalizationProvider>
        </Box>
      }
    />
  );
}
