import { useQueryClient } from '@tanstack/react-query';
import { ConfirmationPopUp } from '../../../components/common';
import { describeApiError } from '../../../lib/api-error';
import { useSchedulingAppointmentsStatusPartialUpdate } from '../../../sdk/scheduling-appointments';
import { MSG } from '../constants/messages';
import { invalidateScheduling } from '../data/scheduling-cache';
import { useStatusOptions } from '../data/use-schedule-options';
import type { AppointmentRow } from '../types';

/**
 * Mark a visit the patient never came to (or never joined, for a video visit)
 * as a no-show. The server tells the care team (SCH no-show notice) and the
 * visit closes; the nightly sweep would do the same unannounced the next day.
 */
export default function NoShowDialog({ appointment, onClose, onError, onSuccess }: {
  appointment: Pick<AppointmentRow, 'uuid' | 'patient'> | null;
  onClose: () => void;
  onError: (message: string) => void;
  onSuccess: (message: string) => void;
}) {
  const queryClient = useQueryClient();
  const noShow = useStatusOptions(Boolean(appointment)).byCode('no_show');
  const mutation = useSchedulingAppointmentsStatusPartialUpdate();

  const confirm = () => {
    if (!appointment) return;
    if (!noShow) { onError('No status is marked "No show" in Settings → Appointment Status.'); return; }
    mutation.mutate(
      { uuid: appointment.uuid, data: { status: noShow.uuid } },
      {
        onSuccess: () => { void invalidateScheduling(queryClient); onSuccess(MSG.appointmentNoShow); },
        onError: (err) => onError(describeApiError(err, 'The appointment could not be marked as a no-show.')),
      },
    );
  };

  return (
    <ConfirmationPopUp
      open={Boolean(appointment)}
      onClose={onClose}
      onConfirm={confirm}
      loading={mutation.isPending}
      destructive
      title="Mark as No-show?"
      confirmLabel="Mark as no-show"
      message={`${appointment?.patient.name ?? 'The patient'} did not attend this visit. It will be closed as a no-show and the care team is notified.`}
    />
  );
}
