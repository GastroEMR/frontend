import dayjs from '../../../../lib/dayjs';
import { useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Badge, Box, IconButton, Link, Popover, Typography } from '@mui/material';
import {
  CardSkeleton,
  CustomButton,
  CustomSearchFilter,
  DataTable,
  listFilterPopoverPaperSx,
  ListEmptyState,
  MaterialSymbol,
  Paginator,
  TruncatedText,
  type DataTableColumn,
} from '../../../../components/common';
import type { PortalAppointment } from '../../../../sdk/schemas';
import { useDebouncedValue } from '../../../../hooks/use-debounced-value';
import { useSnackbar } from '../../../../hooks/use-snackbar';
import { describeApiError } from '../../../../lib/api-error';
import { DATE_FORMAT } from '../../../../lib/formatters';
import { palette } from '../../../../theme/palette';
import PortalTag from '../../components/portal-tag';
import { usePatientProfile } from '../../profile/hooks/use-patient-profile';
import { rowArrowSx, sectionTitleSx, upcomingRowSx } from '../components/appointment-styles';
import UpcomingAppointmentCard from '../components/upcoming-appointment-card';
import CancelAppointmentDialog from '../components/cancel-appointment-dialog';
import RescheduleRequestDialog from '../components/reschedule-request-dialog';
import type { RescheduleRequestValues } from '../components/reschedule-request-schema';
import PastFiltersPanel from '../components/past-filters-panel';
import {
  pastFilterCount,
  type PastPanelFilters,
  useCancelAppointment,
  usePortalAppointments,
  useRequestReschedule,
} from '../hooks/use-portal-appointments';

const ErrorLine = ({ what }: { what: string }) => (
  <Typography sx={{ fontSize: 14, color: palette.negative.main }}>
    We couldn't load your {what} appointments. Please try again.
  </Typography>
);

// One line per cell, clipped — a long value must not run into the next column; hovering a cut one shows it whole.
const Cell = ({ children }: { children: string }) => <TruncatedText text={children} sx={{ fontSize: 14 }} />;

// Widths sum to 100% — over it, the fixed layout shrinks every column and the short ones (date, time) clip.
// At the table's `minWidth` (1160) each share fits its widest fixed text on one line — share × 1160 − 32px
// of padding ≥ the text: "11-26-2026", "08:30 AM", "Visit Mode", "Appointment Type", "Reason For Visit",
// "No visit summary" at 14px, a specialty like "Internal Medicine" at 12px. Longer names and specialties
// than that clip with a tooltip.
const columns = (onSummary: (a: PortalAppointment) => void): DataTableColumn<PortalAppointment>[] => [
  { id: 'date', label: 'Date', width: '10%', render: (a) => <Cell>{dayjs(a.start_datetime).format(DATE_FORMAT)}</Cell> },
  { id: 'time', label: 'Time', width: '9%', render: (a) => <Cell>{dayjs(a.start_datetime).format('hh:mm A')}</Cell> },
  {
    id: 'provider',
    label: 'Provider',
    width: '13%',
    render: (a) => (
      <>
        <Cell>{a.provider.name}</Cell>
        <TruncatedText text={a.provider.specialty} sx={{ fontSize: 12, color: palette.text.secondary }} />
      </>
    ),
  },
  {
    id: 'mode',
    label: 'Visit Mode',
    width: '10%',
    render: (a) => (
      <Cell>{a.visit_mode === 'telehealth' ? 'Virtual' : 'In-Person'}</Cell>
    ),
  },
  { id: 'type', label: 'Appointment Type', width: '15%', render: (a) => <Cell>{a.appointment_type?.name ?? '—'}</Cell> },
  {
    id: 'reason',
    label: 'Reason For Visit',
    width: '14%',
    // Wraps instead of clipping: it is the patient's own words, and the one cell worth reading in full.
    render: (a) => (
      <Typography sx={{ fontSize: 14, whiteSpace: 'normal', overflowWrap: 'anywhere' }}>{a.reason || '—'}</Typography>
    ),
  },
  {
    id: 'status',
    label: 'Status',
    // Room for the practice's longer names ("Ready for Encounter") — KAN-2051.
    width: '16%',
    // KAN-2051: the practice's own colours for the status (Settings → Appointment Status), as the EHR's calendar shows them.
    render: (a) => <PortalTag label={a.status.name} colors={{ fg: a.status.text_color, bg: a.status.background_color }} />,
  },
  {
    id: 'summary',
    label: '',
    width: '13%',
    // Only a summary the provider has signed is offered; any other visit reads "No visit summary" (KAN-2060).
    render: (a) => a.has_summary ? (
      <Link component="button" type="button" onClick={() => onSummary(a)} sx={{ fontSize: 14, fontWeight: 600, textAlign: 'left', whiteSpace: 'normal' }}>
        View Visit Summary
      </Link>
    ) : (
      <Typography sx={{ fontSize: 14, color: palette.text.secondary }}>No visit summary</Typography>
    ),
  },
];

/**
 * Appointment — the record's upcoming visits as cards (soonest first) and past
 * visits as a paged table (latest first); a completed one opens its visit summary.
 */
export default function PatientAppointmentPage() {
  const { profile } = usePatientProfile();
  // Past Appointment's search and filters live in the URL, so a refresh keeps them (KAN-2057).
  const [params, setParams] = useSearchParams();
  const filters: PastPanelFilters = {
    statuses: params.getAll('status'), providers: params.getAll('provider'), appointmentTypes: params.getAll('type'),
    dateFrom: params.get('from') ?? '', dateTo: params.get('to') ?? '',
  };
  const setFilters = (next: PastPanelFilters) => setParams((current) => {
    // One parameter per pick (`?status=a&status=b`), so a value can never be split.
    for (const [key, values] of [['status', next.statuses], ['provider', next.providers], ['type', next.appointmentTypes]] as const) {
      current.delete(key);
      values.forEach((value) => current.append(key, value));
    }
    for (const [key, value] of [['from', next.dateFrom], ['to', next.dateTo]] as const) {
      if (value) current.set(key, value); else current.delete(key);
    }
    return current;
  }, { replace: true });
  const [filterAnchor, setFilterAnchor] = useState<HTMLElement | null>(null);
  const filterCount = pastFilterCount(filters);
  const [search, setSearchText] = useState(() => params.get('q') ?? '');
  const setSearch = (next: string) => {
    setSearchText(next);
    setParams((current) => {
      if (next.trim()) current.set('q', next); else current.delete('q');
      return current;
    }, { replace: true });
  };
  const debouncedSearch = useDebouncedValue(search.trim(), 250);
  const {
    upcoming, upcomingLoading, upcomingError,
    past, pastCount, pastLoading, pastError,
    page, rowsPerPage, goToPage, setRowsPerPage,
  } = usePortalAppointments({ ...filters, search: debouncedSearch });
  const navigate = useNavigate();
  const reschedule = useRequestReschedule();
  const { showSuccess, showError, snackbar } = useSnackbar();
  // The visit whose "Request a new time" form is open.
  const [confirming, setConfirming] = useState<PortalAppointment | null>(null);
  const row = useRef<HTMLDivElement>(null);
  // A full view's width: two cards on desktop, one on a phone — the snap points line it up.
  const slide = (direction: 1 | -1) => row.current?.scrollBy({ left: direction * row.current.clientWidth, behavior: 'smooth' });
  const cancellation = useCancelAppointment();
  const [cancelling, setCancelling] = useState<PortalAppointment | null>(null);
  // The summary is a page of its own (design: visit-summary); the list's filters ride along so Back returns to them.
  const openSummary = (a: PortalAppointment) => navigate(`/patient/appointment/visit-summary?appointment=${a.uuid}`, { state: { from: window.location.search } });

  const confirmCancel = async (reason: string, acceptFee: boolean) => {
    if (!cancelling) return;
    try {
      const invoice = await cancellation.cancel(cancelling.uuid, reason, acceptFee);
      setCancelling(null);
      if (invoice) {
        // A late cancel: its fee invoice is already raised, so the patient settles it now; the invoice and receipt come by mail once paid.
        navigate(`/patient/billing/pay/${invoice}`, { state: { notice: 'Your appointment has been cancelled. Pay the cancellation fee below — your invoice and receipt will be emailed once it is paid.' } });
        return;
      }
      showSuccess('Your appointment has been cancelled.');
    } catch (error) {
      showError(describeApiError(error, 'The appointment could not be cancelled.'));
    }
  };

  const confirmReschedule = async (values: RescheduleRequestValues) => {
    if (!confirming) return;
    try {
      await reschedule.request(confirming.uuid, values);
      showSuccess('Reschedule requested. The clinic will contact you with a new time.');
      setConfirming(null);
    } catch (error) {
      showError(describeApiError(error, 'The reschedule request could not be sent.'));
    }
  };

  return (
    // KAN-2058: fills `main` so only the past visits scroll, between their search bar and a pinned paginator; the 320px
    // floor keeps a few rows visible on a short screen, where `main` scrolls instead.
    <Box sx={{ display: 'grid', gridTemplateRows: 'auto minmax(320px, 1fr)', gap: 3, height: '100%' }}>
      <Box component="section" sx={{ display: 'grid', gap: 2 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}>
          <Typography component="h1" sx={sectionTitleSx}>Upcoming Appointment</Typography>
          {upcoming.length > 2 && (
            <Box sx={{ display: 'flex', gap: 1 }}>
              <IconButton aria-label="Previous appointments" sx={rowArrowSx} onClick={() => slide(-1)}>
                <MaterialSymbol name="chevron_left" size={18} />
              </IconButton>
              <IconButton aria-label="Next appointments" sx={rowArrowSx} onClick={() => slide(1)}>
                <MaterialSymbol name="chevron_right" size={18} />
              </IconButton>
            </Box>
          )}
        </Box>
        {upcomingError ? (
          <ErrorLine what="upcoming" />
        ) : upcomingLoading ? (
          <CardSkeleton fields={3} />
        ) : upcoming.length === 0 ? (
          <ListEmptyState
            icon="calendar_month"
            title="No upcoming appointments"
            text="Your next visits will appear here once they are booked."
          />
        ) : (
          <Box ref={row} sx={upcomingRowSx}>
            {upcoming.map((a) => (
              <UpcomingAppointmentCard
                key={a.uuid}
                appointment={a}
                onReschedule={() => setConfirming(a)}
                onCancel={() => setCancelling(a)}
                rescheduleBlocked={!!profile?.in_collections}
              />
            ))}
          </Box>
        )}
      </Box>

      <Box component="section" sx={{ display: 'grid', gridTemplateRows: 'auto minmax(0, 1fr)', gap: 2, minHeight: 0 }}>
        {/* KAN-1987: filtered on the server, so the pager counts only matching visits. */}
        <Box sx={{ display: 'flex', flexDirection: { xs: 'column', sm: 'row' }, alignItems: { xs: 'stretch', sm: 'center' }, justifyContent: 'space-between', gap: 1.5 }}>
          <Typography component="h2" sx={sectionTitleSx}>Past Appointment</Typography>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
            <CustomSearchFilter
              textData={{ placeholder: 'Search by provider, specialty, visit type' }}
              initialValue={search}
              onSearch={setSearch}
              hasStartSearchIcon
              width={{ xs: '100%', sm: '18rem' }}
            />
            <Badge
              badgeContent={filterCount} color="primary" invisible={filterCount === 0}
              sx={{ '& .MuiBadge-badge': { fontSize: 10, height: 16, minWidth: 16 } }}
            >
              <CustomButton
                variant="outline" icon={<MaterialSymbol name="filter_alt" size={16} />}
                onClick={(event) => setFilterAnchor(event.currentTarget)}
                aria-label={filterCount ? `Filters, ${filterCount} applied` : 'Filters'}
              >
                Filters
              </CustomButton>
            </Badge>
          </Box>
        </Box>
        <Popover
          open={filterAnchor !== null}
          anchorEl={filterAnchor}
          onClose={() => setFilterAnchor(null)}
          anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
          transformOrigin={{ vertical: 'top', horizontal: 'right' }}
          slotProps={{ paper: { sx: listFilterPopoverPaperSx } }}
        >
          <PastFiltersPanel filters={filters} onChange={setFilters} onDone={() => setFilterAnchor(null)} />
        </Popover>
        {pastError ? (
          <ErrorLine what="past" />
        ) : (
          <DataTable<PortalAppointment>
            columns={columns(openSummary)}
            rows={past}
            getRowKey={(a) => a.uuid}
            loading={pastLoading}
            minWidth={1160}
            tableLayout="fixed"
            fillHeight
            footer={
              <Paginator
                page={page}
                totalPages={Math.ceil(pastCount / rowsPerPage)}
                totalRecord={pastCount}
                defaultSize={rowsPerPage}
                onPageChange={(_, next) => goToPage(next)}
                onRecordsPerPageChange={setRowsPerPage}
              />
            }
          />
        )}
      </Box>
      {confirming && (
        <RescheduleRequestDialog
          appointment={confirming}
          sending={reschedule.isPending}
          onClose={() => setConfirming(null)}
          onSubmit={(values) => void confirmReschedule(values)}
        />
      )}
      {cancelling && (
        <CancelAppointmentDialog
          appointment={cancelling}
          cancelling={cancellation.isPending}
          onKeep={() => setCancelling(null)}
          onCancel={(reason, acceptFee) => void confirmCancel(reason, acceptFee)}
        />
      )}
      {snackbar}
    </Box>
  );
}
