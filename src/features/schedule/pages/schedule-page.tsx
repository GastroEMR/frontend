import { useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Box, Drawer, useMediaQuery, useTheme } from '@mui/material';
import dayjs, { type Dayjs } from '../../../lib/dayjs';
import { Paginator } from '../../../components/common';
import { useSnackbar } from '../../../hooks/use-snackbar';
import { NAVBAR_HEIGHT } from '../../navbar';
import { usePermissionCheck } from '../../auth/hooks/use-permissions';
import AppointmentDetailsDialog from '../components/appointment-details-dialog';
import AppointmentFiltersPanel from '../components/appointment-filters';
import { EncounterFiltersPanel, WaitlistFiltersPanel } from '../components/tab-filters';
import AppointmentsTable from '../components/appointments-table';
import EncountersPanel from '../components/encounters-panel';
import BookChoiceDialog from '../components/book-choice-dialog';
import CancelAppointmentDialog from '../components/cancel-appointment-dialog';
import CancelRescheduleRequestDialog from '../components/cancel-reschedule-request-dialog';
import NoShowDialog from '../components/no-show-dialog';
import FilterRail from '../components/filter-rail';
import InstantAppointmentDialog from '../components/instant-appointment-dialog';
import RescheduleAppointmentDialog from '../components/reschedule-appointment-dialog';
import GEstimatorDialog from '../components/g-estimator/g-estimator-dialog';
import TriageDrawer from '../components/triage/triage-drawer';
import ScheduleAppointmentModal, { type BookingPrefill } from '../components/schedule-appointment-modal';
import ScheduleCalendar from '../components/schedule-calendar';
import ScheduleCalendarSkeleton from '../components/schedule-calendar-skeleton';
import ScheduleHeader from '../components/schedule-header';
import SchedulePrintSheet from '../components/schedule-print-sheet';
import CoverageRunPanel from '../components/coverage-run-panel';
import ProcedureOrdersPanel from '../components/procedure-orders-panel';
import SelfCheckInPanel from '../components/self-check-in-panel';
import WaitlistPanel from '../components/waitlist-panel';
import WaitlistPickDialog from '../components/waitlist-pick-dialog';
import { CARE_TYPE_OPTIONS, FILTER_PANEL_WIDTH, MODE_OPTIONS } from '../constants/filter-options';
import { printPeriodTitle } from '../data/appointment-query-params';
import { useAppointmentTypeOptions, useLocationOptions, useProviderOptions, useStatusOptions } from '../data/use-schedule-options';
import { useSchedulePage } from '../hooks/use-schedule-page';
import { useEncountersTable } from '../hooks/use-encounters-table';
import { useSchedulePrintRows } from '../hooks/use-schedule-print-rows';
import { useWaitlist, waitlistPrefill } from '../hooks/use-waitlist';
import { HAS_COVERAGE_RUN } from '../hooks/use-coverage-run';
import { HAS_PROCEDURE_ORDERS } from '../hooks/use-procedure-orders';
import { HAS_SELF_CHECK_IN } from '../hooks/use-self-check-in';
import { useStartVisit } from '../hooks/use-start-encounter';
import type { AppointmentRow, ScheduleTab } from '../types';

/** Each tab and the codes that show it (KAN-1893) — any one. A role that may only book still gets Appointments. */
const TABS: [ScheduleTab, string[]][] = [
  ['appointments', ['schedule.view_calendar', 'schedule.book_appointment']],
  ['encounters', ['schedule.view_encounters']],
  ['waitlist', ['schedule.view_waitlist']],
  ...(HAS_PROCEDURE_ORDERS ? [['procedures', ['schedule.book_appointment']] as [ScheduleTab, string[]]] : []),
  ...(HAS_COVERAGE_RUN ? [['coverage', ['schedule.run_eligibility_check']] as [ScheduleTab, string[]]] : []),
  ...(HAS_SELF_CHECK_IN ? [['self-check-in', ['schedule.complete_checkin']] as [ScheduleTab, string[]]] : []),
];

/**
 * The Scheduler: two tabs of one screen. Appointments — a filter rail, the
 * period toolbar, and the bookings as a list or a Day/Week/Month calendar. Wait
 * List — the standing requests offered a slot when one frees up.
 */
export default function SchedulePage() {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('md'));
  // Phones and tablets (landscape included): Print Schedule downloads the PDF, no print preview.
  const downloadPrint = useMediaQuery(theme.breakpoints.down('lg'));
  const navigate = useNavigate();
  const { tab: rawTab } = useParams<{ tab?: ScheduleTab }>();
  const can = usePermissionCheck();
  const tabs = TABS.filter(([, codes]) => can(codes)).map(([id]) => id);
  const tab: ScheduleTab = rawTab && tabs.includes(rawTab) ? rawTab : tabs[0] ?? 'appointments';
  const { showError, showSuccess, snackbar } = useSnackbar();
  const page = useSchedulePage();
  const waitlist = useWaitlist(page.searchTerm);
  const encounters = useEncountersTable(page.searchTerm);

  // Closed by default: the calendar gets the width; the rail says when filters are set.
  const [filtersOpen, setFiltersOpen] = useState(false);
  // `?appointment=<uuid>` (a notification's link) opens that appointment's
  // details; closing them drops the param so Back does not reopen it.
  const [searchParams, setSearchParams] = useSearchParams();
  const linkedUuid = searchParams.get('appointment');
  const [pickedUuid, setPickedUuid] = useState<string | null>(null);
  const detailUuid = pickedUuid ?? linkedUuid;
  const setDetailUuid = (uuid: string | null) => {
    setPickedUuid(uuid);
    if (uuid === null && linkedUuid) {
      setSearchParams((params) => { params.delete('appointment'); return params; }, { replace: true });
    }
  };
  const [booking, setBooking] = useState<{ open: boolean; prefill?: BookingPrefill; edit?: AppointmentRow | null }>({ open: false });
  const [rescheduling, setRescheduling] = useState<AppointmentRow | null>(null);
  const [cancelling, setCancelling] = useState<AppointmentRow | null>(null);
  const [noShow, setNoShow] = useState<AppointmentRow | null>(null);
  const [declining, setDeclining] = useState<AppointmentRow | null>(null);
  const [estimating, setEstimating] = useState<AppointmentRow | null>(null);
  const [triaging, setTriaging] = useState<AppointmentRow | null>(null);
  // Start goes straight to the visit's next step (triage / check-in / encounter), never the drawer.
  const startVisit = useStartVisit(showError, setTriaging, (row) => setDetailUuid(row.uuid));
  const [choiceDate, setChoiceDate] = useState<Dayjs | null>(null);
  const [pickDate, setPickDate] = useState<Dayjs | null>(null);
  const [instantOpen, setInstantOpen] = useState(false);
  const [isPrinting, setIsPrinting] = useState(false);

  const printRows = useSchedulePrintRows({
    date: page.date,
    calendarView: page.calendarView,
    filters: page.filters,
    searchTerm: page.searchTerm,
    enabled: isPrinting,
  });
  // The printout names what was filtered out: a list missing three providers
  // looks complete on paper (design).
  const providerOptions = useProviderOptions(isPrinting);
  const locationOptions = useLocationOptions(isPrinting);
  const typeOptions = useAppointmentTypeOptions(isPrinting);
  const statusOptions = useStatusOptions(isPrinting);
  const namesOf = (uuids: string[], options: { value: string; label: string }[]) =>
    uuids.map((id) => options.find((o) => o.value === id)?.label ?? id).join(', ');
  const applied = [
    page.filters.providers.length && `Providers: ${namesOf(page.filters.providers, providerOptions.options)}`,
    page.filters.locations.length && `Locations: ${namesOf(page.filters.locations, locationOptions.options)}`,
    page.filters.appointmentTypes.length && `Types: ${namesOf(page.filters.appointmentTypes, typeOptions.options)}`,
    page.filters.careTypes.length && `Care Types: ${namesOf(page.filters.careTypes, CARE_TYPE_OPTIONS)}`,
    page.filters.statuses.length && `Statuses: ${namesOf(page.filters.statuses, statusOptions.options)}`,
    page.filters.modes.length && `Mode: ${namesOf(page.filters.modes, MODE_OPTIONS)}`,
    page.searchTerm && `Search: “${page.searchTerm}”`,
  ].filter(Boolean);
  const filtersLabel = applied.length
    ? `Filtered — ${applied.join(' · ')}`
    : 'No filters applied — every provider, location and type.';
  const finishPrint = (ok: boolean) => {
    setIsPrinting(false);
    if (!ok) showError('Could not generate the PDF. Please try again.');
  };

  const openBooking = (prefill?: BookingPrefill) => setBooking({ open: true, prefill, edit: null });

  // Each tab filters its own list; the rail and its open / closed state are shared.
  const closeFilters = () => setFiltersOpen(false);
  const filterPanel = tab === 'waitlist' ? (
    <WaitlistFiltersPanel filters={waitlist.filters} onFilterChange={waitlist.setFilters} onClose={closeFilters} />
  ) : tab === 'encounters' ? (
    <EncounterFiltersPanel filters={encounters.filters} onFilterChange={encounters.setFilters} onClose={closeFilters} />
  ) : (
    <AppointmentFiltersPanel
      date={page.date}
      filters={page.filters}
      onFilterChange={page.setFilters}
      onClose={closeFilters}
    />
  );
  // The agents' tabs have their own views and no rail.
  const hasFilters = !['coverage', 'self-check-in', 'procedures'].includes(tab);
  const activeFilterCount =
    tab === 'waitlist' ? waitlist.activeFilterCount : tab === 'encounters' ? encounters.activeFilterCount : page.activeFilterCount;

  return (
    <Box sx={{ display: 'flex', gap: 1.5, height: `calc(100vh - ${NAVBAR_HEIGHT}px)`, pt: 1.5, pb: 1.5, pl: 1.5 }}>
      {/* Phones get a Filters button in the header instead: the rail would cost them 50px of width. */}
      {hasFilters && !isMobile && !filtersOpen && <FilterRail onExpand={() => setFiltersOpen(true)} activeFilterCount={activeFilterCount} />}
      {/* Mounted once per tab and only shown / hidden: building the calendar and the option lists on every open made it lag. */}
      {hasFilters && !isMobile && (
        <Box key={tab} sx={{ width: FILTER_PANEL_WIDTH, flexShrink: 0, display: filtersOpen ? 'block' : 'none' }}>{filterPanel}</Box>
      )}

      <Box sx={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', minHeight: 0, pr: 1.5 }}>
        <ScheduleHeader
          tab={tab}
          tabs={tabs}
          onTabChange={(next) => navigate(`/schedule/${next}`)}
          searchValue={page.search}
          onSearchChange={page.setSearch}
          onSchedule={() => openBooking({ date: page.date })}
          onInstant={() => setInstantOpen(true)}
          view={page.view}
          calendarView={page.calendarView}
          periodLabel={page.periodLabel}
          onToday={page.goToToday}
          isCurrentPeriod={page.isCurrentPeriod}
          onPrev={() => page.step(-1)}
          onNext={() => page.step(1)}
          onViewChange={page.setView}
          onCalendarViewChange={page.setCalendarView}
          onPrint={() => setIsPrinting(true)}
          printing={isPrinting}
          onOpenFilters={hasFilters && isMobile ? () => setFiltersOpen(true) : undefined}
          activeFilterCount={activeFilterCount}
        />

        <Box sx={{ flex: 1, minHeight: 0, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
          {tab === 'coverage' ? (
            <CoverageRunPanel searchTerm={page.searchTerm} onSuccess={showSuccess} />
          ) : tab === 'procedures' ? (
            <ProcedureOrdersPanel searchTerm={page.searchTerm} onSuccess={showSuccess} />
          ) : tab === 'self-check-in' ? (
            <SelfCheckInPanel searchTerm={page.searchTerm} onSuccess={showSuccess} />
          ) : tab === 'waitlist' ? (
            <WaitlistPanel waitlist={waitlist} searchTerm={page.searchTerm} onError={showError} onSuccess={showSuccess} />
          ) : tab === 'encounters' ? (
            <EncountersPanel encounters={encounters} />
          ) : page.view === 'list' ? (
            <AppointmentsTable
              appointments={page.rows}
              loading={page.isLoading}
              error={!!page.errorMessage}
              searchTerm={page.searchTerm}
              filtered={page.isFiltered}
              onOpen={(row) => setDetailUuid(row.uuid)}
              onEdit={(row) => setBooking({ open: true, edit: row })}
              onReschedule={setRescheduling}
              onCancel={setCancelling}
              onNoShow={setNoShow}
              onStart={startVisit}
              onEstimate={setEstimating}
              footer={
                <Paginator
                  page={page.page}
                  totalPages={page.totalPages}
                  totalRecord={page.totalRows}
                  onPageChange={page.handlePageChange}
                  onRecordsPerPageChange={page.handleRowsPerPageChange}
                  defaultSize={page.rowsPerPage}
                />
              }
            />
          ) : page.isLoading ? (
            <ScheduleCalendarSkeleton view={page.calendarView} />
          ) : (
            <ScheduleCalendar
              date={page.date.toDate()}
              view={page.calendarView}
              events={page.events}
              resources={page.resources}
              providersDenied={page.providersDenied}
              onNavigate={(next) => page.goToDate(dayjs(next))}
              onSelectEvent={(event) => setDetailUuid(event.id)}
              // Picking a day asks what for: book, offer it to the wait list,
              // or just open it (design).
              onSelectSlot={(start) => setChoiceDate(dayjs(start))}
            />
          )}
        </Box>
      </Box>

      {isMobile && (
        <Drawer
          anchor="left"
          open={filtersOpen}
          onClose={() => setFiltersOpen(false)}
          slotProps={{ paper: { sx: { width: FILTER_PANEL_WIDTH, maxWidth: '90vw' } } }}
        >
          {filterPanel}
        </Drawer>
      )}

      <AppointmentDetailsDialog
        appointmentUuid={detailUuid}
        onClose={() => setDetailUuid(null)}
        onReschedule={(row) => { setDetailUuid(null); setRescheduling(row); }}
        onStart={startVisit}
        onCancel={(row) => { setDetailUuid(null); setCancelling(row); }}
        onCancelRequest={(row) => { setDetailUuid(null); setDeclining(row); }}
      />

      {triaging && (
        <TriageDrawer
          appointment={triaging}
          onClose={() => setTriaging(null)}
          onSave={(message) => { setTriaging(null); showSuccess(message); }}
          onError={showError}
        />
      )}

      <ScheduleAppointmentModal
        open={booking.open}
        prefill={booking.prefill}
        appointment={booking.edit ?? null}
        onClose={() => setBooking({ open: false })}
        onError={showError}
        onSuccess={(message) => { setBooking({ open: false }); showSuccess(message); }}
      />

      <InstantAppointmentDialog
        open={instantOpen}
        onClose={() => setInstantOpen(false)}
        onError={showError}
        onStarted={(appointment, message) => {
          setInstantOpen(false);
          showSuccess(message);
          // A walk-in starts at once, through the same flow as Start.
          if (appointment) startVisit(appointment);
        }}
      />

      <RescheduleAppointmentDialog
        appointment={rescheduling}
        onClose={() => setRescheduling(null)}
        onError={showError}
        // A reschedule moves the same row: open its details on the new time.
        onSuccess={(message) => { setDetailUuid(rescheduling?.uuid ?? null); setRescheduling(null); showSuccess(message); }}
      />

      <GEstimatorDialog appointment={estimating} onClose={() => setEstimating(null)} onError={showError} />

      <CancelAppointmentDialog
        appointment={cancelling}
        onClose={() => setCancelling(null)}
        onError={showError}
        onSuccess={(message) => { setCancelling(null); showSuccess(message); }}
        onBookFromWaitlist={openBooking}
      />

      <CancelRescheduleRequestDialog
        appointment={declining}
        onClose={() => setDeclining(null)}
        onError={showError}
        onSuccess={(message) => { setDeclining(null); showSuccess(message); }}
      />

      <NoShowDialog
        appointment={noShow}
        onClose={() => setNoShow(null)}
        onError={showError}
        onSuccess={(message) => { setNoShow(null); showSuccess(message); }}
      />

      <BookChoiceDialog
        date={choiceDate}
        onClose={() => setChoiceDate(null)}
        onNew={(day) => { setChoiceDate(null); openBooking({ date: day }); }}
        onFromWaitlist={(day) => { setChoiceDate(null); setPickDate(day); }}
        onOpenDay={(day) => { setChoiceDate(null); page.openDay(day); }}
      />

      <WaitlistPickDialog
        date={pickDate}
        providerUuids={page.filters.providers}
        onClose={() => setPickDate(null)}
        onPick={(entry, day) => {
          setPickDate(null);
          openBooking(waitlistPrefill(entry, day));
        }}
      />

      {snackbar}

      {isPrinting &&
        createPortal(
          // Off-screen rather than hidden: `elementToPdf` measures real layout.
          <Box sx={{ position: 'fixed', left: '-10000px', top: 0 }}>
            <SchedulePrintSheet
              rows={printRows.rows}
              rowsReady={printRows.ready}
              rowsFailed={printRows.error}
              total={printRows.total}
              viewLabel={`Appointment schedule · ${page.view === 'list' ? 'List' : 'Calendar'} · ${page.calendarView} view`}
              periodTitle={printPeriodTitle(page.date, page.calendarView)}
              filtersLabel={filtersLabel}
              fileTitle={`GastroEMR - Schedule - ${printPeriodTitle(page.date, page.calendarView).replace(' – ', ' to ')}`}
              download={downloadPrint}
              onDone={finishPrint}
            />
          </Box>,
          document.body,
        )}
    </Box>
  );
}
