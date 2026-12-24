import { Badge, Box, IconButton, useMediaQuery, type Theme } from '@mui/material';
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import FilterAltOutlinedIcon from '@mui/icons-material/FilterAltOutlined';
import { CustomButton, CustomSearchFilter, MaterialSymbol, PillTabs, type PillTabOption } from '../../../components/common';
import { palette } from '../../../theme/palette';
import PermissionGate from '../../auth/components/permission-gate';
import BookAppointmentMenu from './book-appointment-menu';
import type { AppointmentCalendarView, AppointmentView, ScheduleTab } from '../types';

const TABS: readonly PillTabOption<ScheduleTab>[] = [
  { value: 'appointments', label: 'Appointments' },
  { value: 'encounters', label: 'Encounters' },
  { value: 'waitlist', label: 'Wait List' },
  { value: 'procedures', label: 'To schedule' },
  { value: 'coverage', label: 'Coverage run' },
  { value: 'self-check-in', label: 'Self check-in' },
];

const CALENDAR_VIEWS: readonly PillTabOption<AppointmentCalendarView>[] = [
  { value: 'day', label: 'Day' },
  { value: 'week', label: 'Week' },
  { value: 'month', label: 'Month' },
];

const VIEWS: readonly PillTabOption<AppointmentView>[] = [
  { value: 'list', label: 'List' },
  { value: 'calendar', label: 'Calendar' },
];

interface ScheduleHeaderProps {
  tab: ScheduleTab;
  /** The tabs this role may see. */
  tabs: ScheduleTab[];
  onTabChange: (tab: ScheduleTab) => void;
  searchValue: string;
  onSearchChange: (value: string) => void;
  onSchedule: () => void;
  /** A walk-in: booked against now, no slot to pick. */
  onInstant: () => void;
  /** Appointments tab only — the period toolbar. */
  view: AppointmentView;
  calendarView: AppointmentCalendarView;
  periodLabel: string;
  onToday: () => void;
  /** The period shown holds today: Today is highlighted like a selected view. */
  isCurrentPeriod: boolean;
  onPrev: () => void;
  onNext: () => void;
  onViewChange: (view: AppointmentView) => void;
  onCalendarViewChange: (view: AppointmentCalendarView) => void;
  /** Prints the whole period, not just the page on screen. */
  onPrint: () => void;
  printing: boolean;
  /** Phones only: opens the filter drawer (the side rail is hidden there). */
  onOpenFilters?: () => void;
  activeFilterCount?: number;
}

/**
 * The screen head (tabs · count · search · Schedule Appointment) and, on the
 * Appointments tab, the toolbar (Today · ‹ period › · Print · Day/Week/Month · List/Calendar).
 */
export default function ScheduleHeader({
  tab,
  tabs,
  onTabChange,
  searchValue,
  onSearchChange,
  onSchedule,
  onInstant,
  view,
  calendarView,
  periodLabel,
  onToday,
  isCurrentPeriod,
  onPrev,
  onNext,
  onViewChange,
  onCalendarViewChange,
  onPrint,
  printing,
  onOpenFilters,
  activeFilterCount = 0,
}: ScheduleHeaderProps) {
  const phone = useMediaQuery((theme: Theme) => theme.breakpoints.down('sm'));
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5, mb: 1.5 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1.5 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, flexWrap: 'wrap' }}>
          <PillTabs value={tab} options={TABS.filter((t) => tabs.includes(t.value))} onChange={onTabChange} ariaLabel="Scheduler sections" />
        </Box>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, flexWrap: 'wrap', width: { xs: '100%', sm: 'auto' } }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flex: { xs: '1 1 100%', sm: '0 0 auto' }, minWidth: 0 }}>
            <Box sx={{ flex: 1, minWidth: 0 }}>
              <CustomSearchFilter
                textData={{ placeholder: 'Search By Patient, MRN, Provider' }}
                onSearch={onSearchChange}
                initialValue={searchValue}
                width={{ xs: '100%', sm: '320px' }}
                hasStartSearchIcon
              />
            </Box>
            {onOpenFilters && (
              <Badge badgeContent={activeFilterCount} color="primary" overlap="circular">
                <IconButton
                  aria-label={activeFilterCount ? `Open filters (${activeFilterCount} active)` : 'Open filters'}
                  onClick={onOpenFilters}
                  sx={{
                    width: 40,
                    height: 40,
                    borderRadius: '8px',
                    border: `1px solid ${palette.neutral['20']}`,
                    color: activeFilterCount ? palette.primary.main : palette.text.secondary,
                  }}
                >
                  <FilterAltOutlinedIcon sx={{ fontSize: 20 }} />
                </IconButton>
              </Badge>
            )}
          </Box>
          {tab === 'appointments' && (
            <BookAppointmentMenu label="Schedule Appointment" fullWidth={phone} onNew={onSchedule} onInstant={onInstant} />
          )}
        </Box>
      </Box>

      {tab === 'appointments' && (
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1.5 }}>
          {/* Phones: Today at the left edge, the period stepper at the right, one full-width row. */}
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: { xs: 'space-between', sm: 'flex-start' }, gap: 1.5, width: { xs: '100%', sm: 'auto' } }}>
            <CustomButton variant={isCurrentPeriod ? 'primary' : 'outline'} size="sm" onClick={onToday}>
              Today
            </CustomButton>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, minWidth: 0 }}>
              <IconButton aria-label="Previous period" onClick={onPrev} size="small">
                <ChevronLeftIcon sx={{ fontSize: 20 }} />
              </IconButton>
              <Box
                component="h2"
                sx={{
                  m: 0,
                  fontSize: 14,
                  fontWeight: 600,
                  color: palette.text.primary,
                  minWidth: { xs: 0, sm: 170 },
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  textAlign: 'center',
                  whiteSpace: 'nowrap',
                }}
              >
                {periodLabel}
              </Box>
              <IconButton aria-label="Next period" onClick={onNext} size="small">
                <ChevronRightIcon sx={{ fontSize: 20 }} />
              </IconButton>
            </Box>
          </Box>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, flexWrap: 'wrap', width: { xs: '100%', sm: 'auto' } }}>
            <PillTabs value={calendarView} options={CALENDAR_VIEWS} onChange={onCalendarViewChange} variant="segmented" ariaLabel="Period" />
            <PillTabs value={view} options={VIEWS} onChange={onViewChange} variant="segmented" ariaLabel="Layout" />
            <PermissionGate permission="schedule.print_schedule">
              {/* Phones: Print wraps onto its own line, pinned to the right edge. */}
              <Box sx={{ ml: { xs: 'auto', sm: 0 } }}>
                <CustomButton variant="outline" size="sm" icon={<MaterialSymbol name="print" size={16} />} loading={printing} onClick={onPrint}>
                  Print Schedule
                </CustomButton>
              </Box>
            </PermissionGate>
          </Box>
        </Box>
      )}
    </Box>
  );
}
