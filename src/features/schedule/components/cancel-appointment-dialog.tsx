import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Box, Skeleton, Typography } from '@mui/material';
import dayjs from '../../../lib/dayjs';
import { CustomButton, CustomCheckbox, CustomDialog, CustomLabel, CustomTextArea } from '../../../components/common';
import { describeApiError } from '../../../lib/api-error';
import { msg } from '../../../lib/field-schemas';
import { palette } from '../../../theme/palette';
import PermissionGate from '../../auth/components/permission-gate';
import { useSchedulingAppointmentsStatusPartialUpdate } from '../../../sdk/scheduling-appointments';
import { useSettingsAvailabilityCancellationPolicyRetrieve } from '../../../sdk/settings-cancellation-policy';
import { cancellationFeeDue, noticeWindowText } from '../data/cancellation-fee';
import { invalidateScheduling } from '../data/scheduling-cache';
import { useStatusOptions } from '../data/use-schedule-options';
import { waitlistPrefill, type FreedSlot } from '../hooks/use-waitlist';
import type { AppointmentRow } from '../types';
import type { BookingPrefill } from './schedule-appointment-modal';
import WaitlistPickDialog from './waitlist-pick-dialog';
import { MSG } from '../constants/messages';
import { DATETIME_FORMAT } from '../../../lib/formatters';

interface CancelAppointmentDialogProps {
  appointment: Pick<AppointmentRow, 'uuid' | 'patient' | 'start_datetime' | 'provider' | 'location'> | null;
  onClose: () => void;
  onError: (message: string) => void;
  onSuccess: (message: string) => void;
  /**
   * Given, a cancelled future booking is flagged and the wait list for its day
   * opens, next in line first; picking someone hands back the booking form's prefill.
   */
  onBookFromWaitlist?: (prefill: BookingPrefill) => void;
}

/** Cancelling is a status with a reason attached — the reason is required. */
export default function CancelAppointmentDialog({ appointment, onClose, onError, onSuccess, onBookFromWaitlist }: CancelAppointmentDialogProps) {
  const queryClient = useQueryClient();
  const open = Boolean(appointment);
  const [reason, setReason] = useState('');
  // Off by default: a cancel by the practice charges nothing unless the desk says so.
  const [chargeFee, setChargeFee] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const statuses = useStatusOptions(open);
  const cancelled = statuses.byCode('cancelled');
  const mutation = useSchedulingAppointmentsStatusPartialUpdate();
  // The notice window decides whether a fee can be charged at all. A policy that cannot be read just hides the option.
  const policyQuery = useSettingsAvailabilityCancellationPolicyRetrieve({ query: { enabled: open } });
  const policy = policyQuery.data?.data;
  const feeDue = Boolean(appointment && policy && cancellationFeeDue(appointment.start_datetime, policy));
  // Held here: the parent clears `appointment` as soon as the cancel succeeds.
  const [freed, setFreed] = useState<FreedSlot | null>(null);

  const close = () => { setReason(''); setChargeFee(false); setError(null); onClose(); };

  const confirm = () => {
    if (!appointment) return;
    if (!reason.trim()) { setError(msg.required('Reason')); return; }
    if (!cancelled) { onError('No status is marked "Cancelled" in Settings → Appointment Status.'); return; }
    mutation.mutate(
      { uuid: appointment.uuid, data: { status: cancelled.uuid, cancellation_reason: reason.trim(), charge_cancellation_fee: feeDue && chargeFee } },
      {
        onSuccess: () => {
          void invalidateScheduling(queryClient);
          setReason('');
          setChargeFee(false);
          // A past time frees nothing anyone could take.
          if (onBookFromWaitlist && dayjs(appointment.start_datetime).isAfter(dayjs())) setFreed(appointment);
          onSuccess(MSG.appointmentCancelled);
        },
        onError: (err) => onError(describeApiError(err, 'The appointment could not be cancelled.')),
      },
    );
  };

  return (
    <>
    <CustomDialog open={open} onClose={close} title="Cancel Appointment?" width={{ xs: '92vw', sm: 480 }}>
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <Typography sx={{ fontSize: 14, color: palette.text.secondary }}>
          Are you sure you want to cancel this appointment? The slot is freed for someone else and the reason is kept on the record.
        </Typography>
        <Box>
          <CustomLabel label="Reason" isRequired />
          <CustomTextArea
            name="cancellation_reason"
            placeholder="Patient unwell, provider away, booked in error…"
            value={reason}
            onChange={(e) => { setReason(e.target.value); setError(null); }}
            minRow={3}
            hasError={Boolean(error)}
            errorMessage={error ?? undefined}
          />
        </Box>
        {policyQuery.isLoading && <Skeleton width="80%" sx={{ fontSize: 13 }} />}
        {feeDue && policy && (
          <CustomCheckbox
            checked={chargeFee}
            onChange={() => setChargeFee((on) => !on)}
            label={`Charge the patient the $${policy.fee} cancellation fee`}
            supportingText={`This visit starts inside the ${noticeWindowText(policy)} notice window. Checked, it goes to Billing → Cancelled Appointments, where its invoice is made.`}
          />
        )}
        {!feeDue && policy && (policy.fee ?? 0) > 0 && (
          <Typography sx={{ fontSize: 13, color: palette.text.secondary }}>
            This visit is more than {noticeWindowText(policy)} away, so no cancellation fee applies.
          </Typography>
        )}
        <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1.5 }}>
          <CustomButton variant="outline" onClick={close}>Keep appointment</CustomButton>
          <PermissionGate permission="schedule.cancel_appointment">
            <CustomButton variant="outline-danger" onClick={confirm} disabled={mutation.isPending} loading={mutation.isPending}>
              Cancel appointment
            </CustomButton>
          </PermissionGate>
        </Box>
      </Box>
    </CustomDialog>

    <WaitlistPickDialog
      date={freed ? dayjs(freed.start_datetime) : null}
      providerUuids={freed?.provider ? [freed.provider.uuid] : []}
      notice={freed ? `Slot freed: ${dayjs(freed.start_datetime).format(`ddd, ${DATETIME_FORMAT}`)}${freed.provider ? ` with ${freed.provider.name}` : ''}. Offer it to someone waiting.` : undefined}
      onClose={() => setFreed(null)}
      onPick={(entry, day) => {
        setFreed(null);
        onBookFromWaitlist?.(waitlistPrefill(entry, day, freed));
      }}
    />
    </>
  );
}
