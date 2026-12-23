import { useQueryClient } from '@tanstack/react-query';
import { ConfirmationPopUp } from '../../../components/common';
import { describeApiError } from '../../../lib/api-error';
import { rescheduleWindowLabel } from '../../../lib/reschedule-request';
import { useSchedulingAppointmentsStatusPartialUpdate } from '../../../sdk/scheduling-appointments';
import { MSG } from '../constants/messages';
import { clinicTime } from '../data/clinic-time';
import { invalidateScheduling } from '../data/scheduling-cache';
import { useStatusOptions } from '../data/use-schedule-options';
import type { AppointmentRow } from '../types';
import { DATE_FORMAT, TIME_FORMAT } from '../../../lib/formatters';

/**
 * Turn down a patient's reschedule request: the visit keeps its time and goes
 * back to Scheduled, and the server forgets the days the patient asked for.
 */
export default function CancelRescheduleRequestDialog({ appointment, onClose, onError, onSuccess }: {
  appointment: Pick<AppointmentRow, 'uuid' | 'patient' | 'start_datetime' | 'timezone' | 'reschedule_request'> | null;
  onClose: () => void;
  onError: (message: string) => void;
  onSuccess: (message: string) => void;
}) {
  const queryClient = useQueryClient();
  const scheduled = useStatusOptions(Boolean(appointment)).byCode('scheduled');
  const mutation = useSchedulingAppointmentsStatusPartialUpdate();

  const confirm = () => {
    if (!appointment) return;
    if (!scheduled) { onError('No status is marked "Scheduled" in Settings → Appointment Status.'); return; }
    mutation.mutate(
      { uuid: appointment.uuid, data: { status: scheduled.uuid } },
      {
        onSuccess: () => { void invalidateScheduling(queryClient); onSuccess(MSG.rescheduleRequestCancelled); },
        onError: (err) => onError(describeApiError(err, 'The reschedule request could not be cancelled.')),
      },
    );
  };

  const who = appointment?.patient.name ?? 'The patient';
  const when = appointment ? clinicTime(appointment.start_datetime, appointment.timezone).format(`dddd, ${DATE_FORMAT} [at] ${TIME_FORMAT}`) : '';
  const asked = appointment?.reschedule_request ? ` They asked for ${rescheduleWindowLabel(appointment.reschedule_request)}.` : '';

  return (
    <ConfirmationPopUp
      open={Boolean(appointment)}
      onClose={onClose}
      onConfirm={confirm}
      loading={mutation.isPending}
      title="Cancel Reschedule Request?"
      confirmLabel="Cancel Request"
      cancelLabel="Keep Request"
      message={`${who}'s appointment stays on ${when} and goes back to Scheduled.${asked} Let the patient know their current time is kept.`}
    />
  );
}
