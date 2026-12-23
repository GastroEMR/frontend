import type { ReactNode } from 'react';
import { Box, Tooltip, Typography } from '@mui/material';
import { Link } from 'react-router-dom';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import EventRepeatOutlinedIcon from '@mui/icons-material/EventRepeatOutlined';
import RequestQuoteOutlinedIcon from '@mui/icons-material/RequestQuoteOutlined';
import HighlightOffOutlinedIcon from '@mui/icons-material/HighlightOffOutlined';
import PersonOffOutlinedIcon from '@mui/icons-material/PersonOffOutlined';
import MedicalServicesOutlinedIcon from '@mui/icons-material/MedicalServicesOutlined';
import VideocamOutlinedIcon from '@mui/icons-material/VideocamOutlined';
import VisibilityOutlinedIcon from '@mui/icons-material/VisibilityOutlined';
import { CustomButton, DataTable, TruncatedText, type DataTableColumn } from '../../../components/common';
import { ActionMenu, usableItems } from '../../../components/common/action-menu';
import { palette } from '../../../theme/palette';
import PermissionGate from '../../auth/components/permission-gate';
import { useItemGate } from '../../auth/hooks/use-permissions';
import { clinicTime } from '../data/clinic-time';
import {
  canReschedule, hasProcedureEncounter, isCancelledAppointment, isClosedAppointment, noShowBlocker, startBlocker, startLabel, startPermission,
  cancelBlocker,
} from '../hooks/use-start-encounter';
import { DoubleBookedTag, InstantTag } from './calendar-event';
import CareTypeChip from './care-type-chip';
import StatusPill from './status-pill';
import EligibilityShield from './eligibility-shield';
import type { AppointmentRow } from '../types';
import { DATETIME_FORMAT } from '../../../lib/formatters';

/** Both Starts (in person, and video with its camera) one width, so the column lines up. */
const START_SX = { minWidth: 88, justifyContent: 'center' } as const;

const DASH = '—';

export interface AppointmentRowActions {
  onOpen: (row: AppointmentRow) => void;
  onEdit: (row: AppointmentRow) => void;
  onReschedule: (row: AppointmentRow) => void;
  onCancel: (row: AppointmentRow) => void;
  /** Start: the visit's next step — triage, check-in or the encounter (`useStartVisit`). */
  onStart: (row: AppointmentRow) => void;
  /** Open the gEstimator: a patient cost estimate for this booking. */
  onEstimate: (row: AppointmentRow) => void;
  /** Close a visit the patient never came to (or never joined) as a no-show. */
  onNoShow: (row: AppointmentRow) => void;
}

interface AppointmentsTableProps extends AppointmentRowActions {
  appointments: AppointmentRow[];
  loading: boolean;
  error?: boolean;
  searchTerm?: string;
  filtered?: boolean;
  footer?: ReactNode;
}

const SUB = { fontSize: 12, color: palette.text.secondary } as const;

function buildColumns(actions: AppointmentRowActions, gate: ReturnType<typeof useItemGate>): DataTableColumn<AppointmentRow>[] {
  return [
    {
      id: 'time',
      label: 'Time',
      width: '14%',
      render: (a) => {
        const start = clinicTime(a.start_datetime, a.timezone);
        const end = clinicTime(a.end_datetime, a.timezone);
        return (
          <Box>
            <TruncatedText text={start.format(`ddd, ${DATETIME_FORMAT}`)} sx={{ fontSize: 'inherit', fontWeight: 600, color: palette.text.primary }} />
            <Typography sx={{ ...SUB, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {a.duration_minutes} min · ends {end.format('h:mm A')}
            </Typography>
            {/* Own line: beside the duration it was clipped in the fixed-width cell (KAN-2046). */}
            {(a.is_instant || a.is_double_booked) && (
              <Box sx={{ mt: 0.5, display: 'flex', gap: 0.5 }}>
                {a.is_instant && <InstantTag />}
                {a.is_double_booked && <DoubleBookedTag />}
              </Box>
            )}
          </Box>
        );
      },
    },
    {
      id: 'patient',
      label: 'Patient',
      width: '12.5%',
      render: (a) => (
        <Box onClick={(e) => e.stopPropagation()}>
          <Typography
            component={Link}
            to={`/patients/${a.patient.uuid}`}
            sx={{ display: 'block', fontSize: 'inherit', fontWeight: 500, color: palette.primary['80'], textDecoration: 'none' }}
          >
            <TruncatedText text={a.patient.name} />
          </Typography>
          <TruncatedText text={`MRN ${a.patient.mrn}`} sx={SUB} />
        </Box>
      ),
    },
    {
      id: 'provider',
      label: 'Provider',
      width: '12%',
      render: (a) => (
        <Box>
          <TruncatedText text={a.provider.name} sx={{ fontSize: 'inherit', color: palette.text.primary }} />
          {a.provider.specialty && <TruncatedText text={a.provider.specialty} sx={SUB} />}
        </Box>
      ),
    },
    {
      id: 'type',
      label: 'Appointment Type',
      width: '10.5%',
      render: (a) => (
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <Box
            component="span"
            sx={{
              width: 10,
              height: 10,
              borderRadius: '50%',
              flexShrink: 0,
              backgroundColor: a.appointment_type?.color_code || palette.neutral['20'],
            }}
          />
          <Box sx={{ minWidth: 0 }}><TruncatedText text={a.appointment_type?.name ?? DASH} /></Box>
        </Box>
      ),
    },
    {
      id: 'location',
      label: 'Location',
      width: '9.5%',
      render: (a) => (
        <Box>
          <TruncatedText text={a.location?.name ?? DASH} sx={{ fontSize: 'inherit', color: palette.text.primary }} />
          {a.room_number && <TruncatedText text={`Room ${a.room_number}`} sx={SUB} />}
        </Box>
      ),
    },
    {
      id: 'care_type',
      label: 'Care Type',
      width: '8.5%',
      render: (a) => <CareTypeChip careType={a.care_type} />,
    },
    {
      id: 'mode',
      label: 'Mode',
      width: '8%',
      render: (a) => (a.visit_mode === 'telehealth' ? 'Telehealth' : 'In person'),
    },
    {
      id: 'eligibility',
      label: 'Eligibility',
      width: '7%',
      align: 'center',
      render: (a) => <EligibilityShield status={a.eligibility_status ?? null} checkedAt={a.eligibility_checked_at ?? null} />,
    },
    {
      id: 'status',
      label: 'Status',
      width: '9%',
      // The pill is a badge, not prose: centred, it reads down the column as
      // one stack rather than as ragged text of varying length.
      align: 'center',
      render: (a) => {
        // Always titled: a long status name is clipped by the pill's ellipsis.
        const title = a.cancellation_reason ? `${a.status.name} — ${a.cancellation_reason}` : a.status.name;
        // StatusPill takes no ref/handlers, so the Tooltip needs a span to hook onto.
        return <Tooltip title={title}><span><StatusPill status={a.status} /></span></Tooltip>;
      },
    },
    {
      id: 'actions',
      label: 'Actions',
      align: 'center',
      width: 150,
      render: (a) => {
        const closed = isClosedAppointment(a);
        const signed = a.visit_note_status === 'signed';
        const startShut = startBlocker(a);
        const link = a.meeting_link;
        const joinLabel = link ? 'Join video visit' : 'No meeting link on this visit';
        // A live video visit has one Start: it opens the provider's meeting link (the camera says so).
        const liveVideo = a.visit_mode === 'telehealth' && !closed;
        // A checked-out procedure: its encounter still opens (read-only), straight from the row.
        const encounterOnFile = hasProcedureEncounter(a);
        return (
          <Box component="span" onClick={(e) => e.stopPropagation()} sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5 }}>
            {/* Start goes to the visit's next step (`startTarget`): a visit not
                yet checked in opens its details drawer to check in (KAN-1976),
                then triage, the check-in run or the encounter. A
                visit whose note is signed keeps it disabled, as a finished
                procedure does — every care type shows the same column (KAN-1965).
                A draft note keeps it live — Start reopens the note (KAN-1912).
                A live video visit shows only the camera button below instead;
                its Start stays in the ⋮ menu, so a missing link never blocks it. */}
            {/* A patient asked to move this visit: it is answered from its
                details (cancel the request, cancel the visit, or reschedule),
                so the row opens them rather than starting the visit. */}
            {a.status.system_code === 'reschedule_req' && !a.visit_note_status ? (
              <CustomButton variant="outline" size="sm" sx={START_SX} onClick={() => actions.onOpen(a)}>
                View
              </CustomButton>
            ) : liveVideo ? null : !encounterOnFile && (signed || Boolean(startShut)) ? (
              // Not usable now (signed, cancelled, a future day): hidden, not greyed; the width keeps the kebabs in line.
              <Box component="span" sx={{ minWidth: START_SX.minWidth }} />
            ) : (
              <PermissionGate permission={startPermission(a)}>
                <CustomButton
                      variant="primary"
                      size="sm"
                      sx={START_SX}
                      aria-label={startLabel(a)}
                      onClick={() => actions.onStart(a)}
                    >
                      {encounterOnFile && closed ? 'Open' : 'Start'}
                    </CustomButton>
              </PermissionGate>
            )}
            {/* Joining the call is its own button: it opens the meeting link in a new tab, so the
                schedule stays put. Kept once a note is saved, so the provider can get back in.
                Shut before the visit's day (KAN-1904) and when the visit has no link. Copying the
                link lives in the visit's details, not here. */}
            {liveVideo && link && !startShut && !(a.status.system_code === 'reschedule_req' && !a.visit_note_status) && (
              <Tooltip title={startShut ?? joinLabel}>
                <span>
                  <PermissionGate permission={['schedule.view_calendar', 'schedule.start_encounter']}>
                    <CustomButton
                      variant="primary"
                      size="sm"
                      aria-label={joinLabel}
                      onClick={() => window.open(link, '_blank', 'noopener,noreferrer')}
                      icon={<VideocamOutlinedIcon sx={{ fontSize: 18 }} />}
                    />
                  </PermissionGate>
                </span>
              </Tooltip>
            )}
            <ActionMenu
              ariaLabel={`Actions for ${a.patient.name}`}
              // Once the visit's note is saved (draft or signed) the booking is
              // the note's now: only reading it and opening the note remain.
              // Only what can be used now: an action the role or the visit's state rules out is hidden, not greyed.
              items={usableItems(isCancelledAppointment(a) ? [
                // A cancelled visit is only read.
                { label: 'View details', icon: <VisibilityOutlinedIcon />, onClick: () => actions.onOpen(a) },
              ] : a.visit_note_status || (closed && encounterOnFile) ? [
                { label: 'View details', icon: <VisibilityOutlinedIcon />, onClick: () => actions.onOpen(a) },
                gate({ label: 'Open Encounter', icon: <MedicalServicesOutlinedIcon />, onClick: () => actions.onStart(a) }, ['encounters.create_visit_note', 'schedule.view_encounters']),
                gate({ label: 'Estimate', icon: <RequestQuoteOutlinedIcon />, onClick: () => actions.onEstimate(a) }, ['schedule.run_eligibility_check', 'patients.check_eligibility']),
              ] : [
                { label: 'View details', icon: <VisibilityOutlinedIcon />, onClick: () => actions.onOpen(a) },
                gate({ label: startLabel(a), icon: <MedicalServicesOutlinedIcon />, onClick: () => actions.onStart(a), disabled: Boolean(startShut), tooltip: (!closed && startShut) || undefined }, startPermission(a)),
                gate({ label: 'Edit', icon: <EditOutlinedIcon />, onClick: () => actions.onEdit(a), disabled: closed }, 'schedule.edit_appointment'),
                gate({ label: 'Estimate', icon: <RequestQuoteOutlinedIcon />, onClick: () => actions.onEstimate(a) }, ['schedule.run_eligibility_check', 'patients.check_eligibility']),
                gate({ label: 'Reschedule', icon: <EventRepeatOutlinedIcon />, onClick: () => actions.onReschedule(a), disabled: !canReschedule(a) }, 'schedule.edit_appointment'),
                gate({ label: 'Mark as no-show', icon: <PersonOffOutlinedIcon />, onClick: () => actions.onNoShow(a), disabled: Boolean(noShowBlocker(a)), tooltip: noShowBlocker(a) ?? undefined }, 'schedule.edit_appointment'),
                gate({ label: 'Cancel appointment', icon: <HighlightOffOutlinedIcon />, onClick: () => actions.onCancel(a), disabled: Boolean(cancelBlocker(a)), tooltip: (!closed && cancelBlocker(a)) || undefined, color: palette.negative.main }, 'schedule.cancel_appointment'),
              ])}
            />
          </Box>
        );
      },
    },
  ];
}

/** The Appointments list. A row (or Start) opens the details drawer; the ⋮ menu holds the rest. */
export default function AppointmentsTable({
  appointments,
  loading,
  error,
  searchTerm,
  filtered,
  footer,
  ...actions
}: AppointmentsTableProps) {
  const gate = useItemGate();
  return (
    <DataTable
      columns={buildColumns(actions, gate)}
      rows={appointments}
      getRowKey={(a) => a.uuid}
      loading={loading}
      skeletonRows={8}
      // Ten columns need ~1440px to read in full (Time alone ~200px for "Thu 3 Dec · 10:30 AM",
      // Mode ~115px for "Telehealth"); narrower screens scroll sideways beside the pinned
      // Actions column rather than clipping values to "Rafael …" / "In …".
      tableLayout="fixed"
      minWidth={1440}
      onRowClick={actions.onOpen}
      fillHeight
      footer={footer}
      searched={!!searchTerm}
      filtered={filtered}
      error={error}
    />
  );
}
