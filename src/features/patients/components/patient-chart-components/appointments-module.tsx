import { useState } from 'react';
import { Box, Tooltip, Typography, useMediaQuery, useTheme } from '@mui/material';
import { useNavigate, useParams } from 'react-router-dom';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import EventRepeatOutlinedIcon from '@mui/icons-material/EventRepeatOutlined';
import HighlightOffOutlinedIcon from '@mui/icons-material/HighlightOffOutlined';
import PlayArrowOutlinedIcon from '@mui/icons-material/PlayArrowOutlined';
import VisibilityOutlinedIcon from '@mui/icons-material/VisibilityOutlined';
import { ACTIONS_COLUMN_WIDTH, CustomButton, DataTable, Paginator, PillTabs, type DataTableColumn } from '../../../../components/common';
import { ActionMenu, usableItems } from '../../../../components/common/action-menu';
import PermissionGate from '../../../auth/components/permission-gate';
import { useItemGate } from '../../../auth/hooks/use-permissions';
import { useSnackbar } from '../../../../hooks/use-snackbar';
import { palette } from '../../../../theme/palette';
import {
  AppointmentDetailsDialog,
  BookAppointmentMenu,
  canReschedule,
  CareTypeChip,
  CancelAppointmentDialog,
  CancelRescheduleRequestDialog,
  InstantAppointmentDialog,
  clinicTime,
  isCancelledAppointment,
  isClosedAppointment,
  RescheduleAppointmentDialog,
  ScheduleAppointmentModal,
  StatusPill,
  TriageDrawer,
  hasProcedureEncounter,
  startBlocker,
  startPermission,
  useStartVisit,
  type AppointmentRow,
  type BookingPrefill,
} from '../../../schedule';
import { BLANK, type AppointmentsTab } from '../../constants/patient-chart-constants';
import { useChartPage } from '../../hooks/use-chart-page';
import { usePatientAppointments } from '../../hooks/use-patient-appointments';
import type { ChartPatient } from '../../types';
import { Clip, ModuleFrame } from './chart-primitives';
import { chartTableSx } from './patient-chart-styles';
import { DATE_FORMAT } from '../../../../lib/formatters';

const SUB = { fontSize: 12, color: palette.text.secondary } as const;

/**
 * Appointments: the patient's bookings, upcoming and past, with the
 * Scheduler's own dialogs for booking, details, reschedule and cancel. The tab
 * lives in the URL (`/patients/<uuid>/appointments/past`).
 */
export default function AppointmentsModule({ patient }: { patient: ChartPatient }) {
  // Phones get the icon alone on Start; the tooltip carries the label.
  const iconOnly = useMediaQuery(useTheme().breakpoints.down('sm'));
  const navigate = useNavigate();
  const tab: AppointmentsTab = useParams<{ tab: string }>().tab === 'past' ? 'past' : 'upcoming';
  const { showSuccess, showError, snackbar } = useSnackbar();
  const gate = useItemGate();

  const upcomingPaging = useChartPage();
  const pastPaging = useChartPage();
  const upcoming = usePatientAppointments(patient.uuid, 'upcoming', upcomingPaging.params);
  const past = usePatientAppointments(patient.uuid, 'past', pastPaging.params);
  const [list, paging] = tab === 'upcoming' ? [upcoming, upcomingPaging] : [past, pastPaging];

  const [booking, setBooking] = useState<{ edit: AppointmentRow | null; prefill?: BookingPrefill } | null>(null);
  const [instantOpen, setInstantOpen] = useState(false);
  const patientOption = { key: patient.uuid, value: `${patient.fullName} — MRN ${patient.mrn}` };
  const [detailUuid, setDetailUuid] = useState<string | null>(null);
  const [rescheduling, setRescheduling] = useState<AppointmentRow | null>(null);
  const [cancelling, setCancelling] = useState<AppointmentRow | null>(null);
  const [declining, setDeclining] = useState<AppointmentRow | null>(null);
  const [triaging, setTriaging] = useState<AppointmentRow | null>(null);
  const startVisit = useStartVisit(showError, setTriaging, (row) => setDetailUuid(row.uuid));
  const done = (close: () => void) => (message: string) => {
    close();
    showSuccess(message);
  };

  const columns: DataTableColumn<AppointmentRow>[] = [
    {
      id: 'provider',
      label: 'Provider',
      render: (a) => (
        <Box>
          <Typography component="div" sx={{ fontSize: 'inherit', fontWeight: 600 }}><Clip text={a.provider.name} maxWidth={200} /></Typography>
          {a.provider.specialty && <Typography component="div" sx={SUB}><Clip text={a.provider.specialty} maxWidth={200} /></Typography>}
        </Box>
      ),
    },
    {
      id: 'when',
      label: 'Date & Time',
      cellSx: { whiteSpace: 'nowrap' },
      render: (a) => {
        const start = clinicTime(a.start_datetime, a.timezone);
        return (
          <Box>
            <Typography sx={{ fontSize: 'inherit', fontWeight: 500 }}>{start.format(DATE_FORMAT)}</Typography>
            <Typography sx={SUB}>
              {start.format('hh:mm A')} · {a.duration_minutes} min
            </Typography>
          </Box>
        );
      },
    },
    {
      id: 'type',
      label: 'Type',
      render: (a) => (
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <Box component="span" sx={{ width: 8, height: 8, borderRadius: '50%', flexShrink: 0, backgroundColor: a.appointment_type?.color_code || palette.neutral['20'] }} />
          <Clip text={a.appointment_type?.name ?? BLANK} maxWidth={200} />
        </Box>
      ),
    },
    // Care Type and Mode as the Schedule's list shows them (KAN-1974).
    { id: 'care_type', label: 'Care Type', render: (a) => <CareTypeChip careType={a.care_type} /> },
    { id: 'mode', label: 'Mode', cellSx: { whiteSpace: 'nowrap' }, render: (a) => (a.visit_mode === 'telehealth' ? 'Telehealth' : 'In person') },
    { id: 'reason', label: 'Reason', render: (a) => (a.reason ? <Clip text={a.reason} maxWidth={240} /> : BLANK) },
    { id: 'location', label: 'Location', render: (a) => (a.location?.name ? <Clip text={a.location.name} maxWidth={200} /> : BLANK) },
    { id: 'status', label: 'Appointment Status', render: (a) => <StatusPill status={a.status} /> },
    {
      id: 'actions',
      label: '',
      align: 'right',
      width: tab === 'upcoming' ? (iconOnly ? 100 : 130) : ACTIONS_COLUMN_WIDTH,
      render: (a) => {
        const closed = isClosedAppointment(a);
        return (
          <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5 }}>
            {tab === 'upcoming' && a.status.system_code === 'reschedule_req' ? (
              // The patient asked to move it: answered from its details, not started.
              <Tooltip title={iconOnly ? 'View' : ''}>
                <Box component="span">
                  <CustomButton variant="outline" size="sm" icon={<VisibilityOutlinedIcon sx={{ fontSize: 16 }} />} aria-label="View" onClick={() => setDetailUuid(a.uuid)}>
                    {iconOnly ? undefined : 'View'}
                  </CustomButton>
                </Box>
              </Tooltip>
            ) : tab === 'upcoming' && !((Boolean(startBlocker(a)) && !hasProcedureEncounter(a)) || patient.locked) && (
              // Start goes to the visit's next step: triage, check-in or the encounter. Hidden, not greyed, when it cannot be used.
              <PermissionGate permission={startPermission(a)}>
                <Tooltip title={iconOnly ? 'Start' : ''}>
                  <Box component="span">
                    {/* Filled, no icon — the same Start as the Schedule list (KAN-2092); the icon stays only when the label is dropped. */}
                    <CustomButton variant="primary" size="sm" icon={iconOnly ? <PlayArrowOutlinedIcon sx={{ fontSize: 16 }} /> : undefined} aria-label="Start" onClick={() => setDetailUuid(a.uuid)}>
                      {iconOnly ? undefined : 'Start'}
                    </CustomButton>
                  </Box>
                </Tooltip>
              </PermissionGate>
            )}
            <ActionMenu
              ariaLabel="Appointment actions"
              // Only what can be used now (no Reschedule on a cancelled visit): hidden, not greyed.
              items={usableItems(isCancelledAppointment(a) ? [
                // A cancelled visit is only read.
                { label: 'View details', icon: <VisibilityOutlinedIcon />, onClick: () => setDetailUuid(a.uuid) },
              ] : [
                { label: 'View details', icon: <VisibilityOutlinedIcon />, onClick: () => setDetailUuid(a.uuid) },
                gate({ label: 'Edit', icon: <EditOutlinedIcon />, onClick: () => setBooking({ edit: a }), disabled: closed || patient.locked }, 'schedule.edit_appointment'),
                gate({ label: 'Reschedule', icon: <EventRepeatOutlinedIcon />, onClick: () => setRescheduling(a), disabled: !canReschedule(a) || patient.locked }, 'schedule.edit_appointment'),
                gate({ label: 'Cancel appointment', icon: <HighlightOffOutlinedIcon />, onClick: () => setCancelling(a), disabled: closed || patient.locked, color: palette.negative.main }, 'schedule.cancel_appointment'),
              ])}
            />
          </Box>
        );
      },
    },
  ];

  return (
    <ModuleFrame
      title="Appointments"
      hideTitle
      fillRow
      tabs={
        // Phones: the full labels on one line each (they wrapped onto two), in a compact bar that fits the width.
        <Box
          sx={{
            width: { xs: '100%', sm: 'auto' },
            '& .MuiToggleButtonGroup-root': { width: { xs: '100%', sm: 'auto' }, height: { xs: 34, sm: 42 } },
            // Doubled class so these beat the tab style's own `.MuiToggleButtonGroup-grouped` rule.
            '& .MuiToggleButtonGroup-grouped.MuiToggleButton-root': {
              whiteSpace: 'nowrap',
              flex: { xs: '1 1 auto', sm: 'none' },
              fontSize: { xs: 12, sm: 14 },
              px: { xs: 1, sm: 2 },
            },
          }}
        >
          <PillTabs
            value={tab}
            options={[
              { value: 'upcoming', label: `Upcoming Appointments (${upcoming.count})` },
              { value: 'past', label: `Past Appointments (${past.count})` },
            ]}
            onChange={(next) => navigate(`/patients/${patient.uuid}/appointments/${next}`)}
            ariaLabel="Appointment tabs"
            variant="track"
          />
        </Box>
      }
      actions={
        <BookAppointmentMenu label="Add Appointment" size="sm" disabled={patient.locked} onNew={() => setBooking({ edit: null })} onInstant={() => setInstantOpen(true)} />
      }
    >
      <Box sx={chartTableSx}>
        <DataTable<AppointmentRow>
          fillHeight
          columns={columns}
          rows={list.rows}
          getRowKey={(a) => a.uuid}
          loading={list.isLoading}
          minWidth={1300}
          onRowClick={(a) => setDetailUuid(a.uuid)}
          footer={
            <Paginator
              page={paging.page}
              totalPages={Math.ceil(list.count / paging.rowsPerPage)}
              totalRecord={list.count}
              defaultSize={paging.rowsPerPage}
              onPageChange={paging.handlePageChange}
              onRecordsPerPageChange={paging.handleRowsPerPageChange}
            />
          }
        />
      </Box>

      <ScheduleAppointmentModal
        open={!!booking}
        // A slot freed by a cancel is offered to someone else on the wait list.
        prefill={booking?.prefill ?? { patient: patientOption }}
        appointment={booking?.edit ?? null}
        onClose={() => setBooking(null)}
        onError={showError}
        onSuccess={done(() => setBooking(null))}
      />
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
      <InstantAppointmentDialog
        open={instantOpen}
        patient={patientOption}
        onClose={() => setInstantOpen(false)}
        onError={showError}
        onStarted={(appointment, message) => {
          setInstantOpen(false);
          showSuccess(message);
          // A walk-in starts at once, through the same flow as Start.
          if (appointment) startVisit(appointment);
        }}
      />
      <RescheduleAppointmentDialog appointment={rescheduling} onClose={() => setRescheduling(null)} onError={showError} onSuccess={done(() => { setDetailUuid(rescheduling?.uuid ?? null); setRescheduling(null); })} />
      <CancelRescheduleRequestDialog appointment={declining} onClose={() => setDeclining(null)} onError={showError} onSuccess={done(() => setDeclining(null))} />
      <CancelAppointmentDialog appointment={cancelling} onClose={() => setCancelling(null)} onError={showError} onSuccess={done(() => setCancelling(null))} onBookFromWaitlist={(prefill) => setBooking({ edit: null, prefill })} />
      {snackbar}
    </ModuleFrame>
  );
}
