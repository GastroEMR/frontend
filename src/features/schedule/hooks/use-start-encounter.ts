import { useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { describeApiError } from '../../../lib/api-error';
import { useSchedulingAppointmentsStatusPartialUpdate } from '../../../sdk/scheduling-appointments';
import { clinicTime } from '../data/clinic-time';
import { invalidateScheduling } from '../data/scheduling-cache';
import { useStatusOptions } from '../data/use-schedule-options';
import type { AppointmentRow } from '../types';

/** Nothing left to start, move or cancel: the visit ended, or the old
 *  copy-and-retire reschedule replaced this row with another (`rescheduled_to`).
 *  A rescheduled appointment itself is open — a reschedule moves the same row. */
/** A cancelled visit is only read: its menus and details offer View details and nothing else. */
export const isCancelledAppointment = (row: Pick<AppointmentRow, 'status'>) => row.status.system_code === 'cancelled';

export const isClosedAppointment = (row: Pick<AppointmentRow, 'status' | 'rescheduled_to'>) =>
  Boolean(row.rescheduled_to) || ['cancelled', 'no_show', 'completed'].includes(row.status.system_code);

/**
 * Why a visit cannot be marked a no-show yet, or null when it can: it must be
 * open, its start time passed, and the patient never arrived (checked in or started).
 */
export const noShowBlocker = (row: Pick<AppointmentRow, 'status' | 'rescheduled_to' | 'start_datetime'>, now = Date.now()) => {
  if (isClosedAppointment(row)) return 'This visit is already closed.';
  // KAN-2087: checked in but gone before triage can still be marked by hand.
  if (['in_triage', 'ready_encounter', 'in_progress'].includes(row.status.system_code)) return 'The patient has already arrived.';
  if (new Date(row.start_datetime).getTime() > now) return 'Only once the visit\'s start time has passed.';
  return null;
};

/**
 * Why a visit cannot be cancelled, or null when it can: a closed one is over, and one in its
 * encounter is the chart's — closing the encounter ends it, cancelling would lose what was charted (KAN-2078).
 * The server refuses the same (`CANCEL_NOT_ALLOWED`).
 */
export const cancelBlocker = (row: Pick<AppointmentRow, 'status' | 'rescheduled_to'>) => {
  if (isClosedAppointment(row)) return 'This visit is already closed.';
  if (row.status.system_code === 'in_progress') return 'The visit is in progress — close its encounter instead.';
  return null;
};

export const START_FUTURE_TOOLTIP = 'Can be started on the appointment date';
export const START_PAST_TOOLTIP = 'A past appointment cannot be started';

/**
 * KAN-1904: why Start is shut, or null when it is open — closed visits, and any
 * visit on a day other than today on the clinic's clock (the zone it was booked
 * in, as the schedule shows it). Only today's open visits can be started.
 */
export const startBlocker = (row: Pick<AppointmentRow, 'status' | 'rescheduled_to' | 'start_datetime' | 'timezone'>, now: number | Date = Date.now()) => {
  if (isClosedAppointment(row)) return 'This visit is already closed.';
  const day = clinicTime(row.start_datetime, row.timezone).format('YYYY-MM-DD');
  const today = clinicTime(new Date(now).toISOString(), row.timezone).format('YYYY-MM-DD');
  if (day > today) return START_FUTURE_TOOLTIP;
  return day < today ? START_PAST_TOOLTIP : null;
};

/** Open ones move; a cancelled one too (the patient rang back) — unless it was an instant walk-in. */
export const canReschedule = (row: Pick<AppointmentRow, 'status' | 'is_instant' | 'rescheduled_to'>) =>
  !isClosedAppointment(row) || (row.status.system_code === 'cancelled' && !row.is_instant);

/**
 * Where a clinical or infusion visit's saved note opens: the filed summary once
 * signed (as the Encounters tab does), else the note; null when there is none
 * (`/encounters/<uuid>` is the procedure encounter only).
 */
export const clinicVisitPath = (row: Pick<AppointmentRow, 'uuid' | 'visit_note_status'>) => {
  if (!row.visit_note_status) return null;
  return row.visit_note_status === 'signed' ? `/encounters/visit/${row.uuid}/summary` : `/encounters/visit/${row.uuid}`;
};

export type StartTarget = 'arrive' | 'triage' | 'check-in' | 'encounter' | 'note';

/** A procedure whose encounter was opened: it stays openable once the visit is checked out (read-only if closed). */
export const hasProcedureEncounter = (row: Pick<AppointmentRow, 'care_type' | 'encounter_status'>) =>
  row.care_type === 'procedure' && Boolean(row.encounter_status);

/** Statuses at which a visit's encounter is next (or already open). */
const ENCOUNTER_CODES = ['ready_encounter', 'in_progress'];

/** Statuses at which the patient has arrived (checked in or further along). */
const ARRIVED_CODES = ['checked_in', 'in_triage', ...ENCOUNTER_CODES];

/**
 * Where Start takes a visit, by care type and how far its day has gone. Every
 * care type checks the patient in first, from the details drawer (Scheduled →
 * Checked In — KAN-1976), then:
 * - clinical: triage (In triage), then, once triage is complete (Ready for
 *   encounter), the visit note;
 * - infusion: the visit note — no triage;
 * - procedure: the rest of the check-in run (arrival questions, consents),
 *   then, once it is complete (Ready for encounter), the procedure encounter.
 * A clinical or infusion visit whose note is saved reopens that note.
 */
export const startTarget = (row: Pick<AppointmentRow, 'care_type' | 'status' | 'visit_note_status' | 'encounter_status'>): StartTarget => {
  if (row.visit_note_status || hasProcedureEncounter(row)) return 'note';
  if (!ARRIVED_CODES.includes(row.status.system_code)) return 'arrive';
  const ready = ENCOUNTER_CODES.includes(row.status.system_code);
  if (row.care_type === 'procedure') return ready ? 'encounter' : 'check-in';
  if (row.care_type === 'infusion') return 'encounter';
  return ready ? 'encounter' : 'triage';
};

export const START_LABEL: Record<StartTarget, string> = {
  arrive: 'Check-In',
  triage: 'Start Triage',
  'check-in': 'Continue Check-In',
  encounter: 'Start Encounter',
  note: 'Open Encounter',
};

/** The Start button's words. */
export const startLabel = (row: Pick<AppointmentRow, 'care_type' | 'status' | 'visit_note_status' | 'encounter_status'>) =>
  START_LABEL[startTarget(row)];

/** Who may take that step — the same codes the API checks on the way. */
export const startPermission = (row: Pick<AppointmentRow, 'care_type' | 'status' | 'visit_note_status' | 'encounter_status'>): string[] => {
  switch (startTarget(row)) {
    // The codes the API accepts for a move to Checked In.
    case 'arrive': return ['schedule.complete_checkin', 'schedule.triage'];
    case 'triage': return ['schedule.triage'];
    case 'check-in': return ['schedule.complete_checkin'];
    case 'note': return row.care_type === 'procedure' ? ['schedule.view_encounters', 'schedule.start_encounter'] : ['encounters.create_visit_note', 'schedule.view_encounters'];
    default:
      return row.care_type === 'procedure' ? ['schedule.start_encounter'] : ['encounters.create_visit_note', 'schedule.start_encounter'];
  }
};

/**
 * Start: moves the visit to its next step and opens that step's screen. A
 * visit not yet checked in opens its details drawer, whose Check-In
 * (`fromDrawer`) checks the patient in — every care type (KAN-1976). Then Start
 * Triage shows the triage drawer (`openTriage`); a clinical or infusion
 * encounter goes In encounter and opens its note; a procedure goes to the rest
 * of its check-in run, or to its encounter (opening it moves the status
 * server-side). Shared by the Scheduler, the chart and the instant appointment.
 */
export function useStartVisit(
  showError: (message: string) => void,
  openTriage: (row: AppointmentRow) => void,
  openDetails: (row: AppointmentRow) => void,
) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const statuses = useStatusOptions();
  const changeStatus = useSchedulingAppointmentsStatusPartialUpdate();

  const moveTo = (row: AppointmentRow, code: string, label: string, then: (row: AppointmentRow) => void) => {
    const status = statuses.byCode(code);
    if (!status) { showError(`No status is marked "${label}" in Settings → Appointment Status.`); return; }
    changeStatus.mutate(
      { uuid: row.uuid, data: { status: status.uuid } },
      {
        onSuccess: (response) => { void invalidateScheduling(queryClient); then(response.data); },
        onError: (error) => showError(describeApiError(error, 'The visit could not be started.')),
      },
    );
  };

  return (row: AppointmentRow, fromDrawer = false) => {
    const code = row.status.system_code;
    switch (startTarget(row)) {
      case 'note':
        navigate(row.care_type === 'procedure' ? `/encounters/${row.uuid}` : clinicVisitPath(row) ?? `/encounters/visit/${row.uuid}`);
        return;
      case 'arrive':
        // Checked in, nothing opens: the next Start goes to triage, the check-in run or the encounter.
        if (fromDrawer) moveTo(row, 'checked_in', 'Checked in', () => {});
        else openDetails(row);
        return;
      case 'check-in':
        navigate(`/schedule/check-in/${row.uuid}`);
        return;
      case 'triage':
        openTriage(row);
        return;
      default: {
        if (row.care_type === 'procedure') { navigate(`/encounters/${row.uuid}`); return; }
        const path = `/encounters/visit/${row.uuid}`;
        if (code === 'in_progress') navigate(path);
        else moveTo(row, 'in_progress', 'In encounter', () => navigate(path));
      }
    }
  };
}
