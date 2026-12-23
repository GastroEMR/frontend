import { useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Box, Tooltip, Typography } from '@mui/material';
import dayjs, { type Dayjs } from '../../../lib/dayjs';
import { ConfirmationPopUp, CustomButton, CustomDialog, CustomLabel, CustomSelect, CustomTextArea, MaterialSymbol } from '../../../components/common';
import { apiErrorCode, describeApiError } from '../../../lib/api-error';
import CollectionBlockDialog, { IN_COLLECTIONS_CODE } from './collection-block-dialog';
import { msg } from '../../../lib/field-schemas';
import { rescheduleDaysLabel, rescheduleTimesLabel, zoneName } from '../../../lib/reschedule-request';
import { detectTimezone } from '../../../lib/timezones';
import { palette } from '../../../theme/palette';
import PermissionGate from '../../auth/components/permission-gate';
import { ACCESS_DENIED_TOOLTIP, useCan } from '../../auth/hooks/use-permissions';
import { useSchedulingAppointmentsRescheduleCreate } from '../../../sdk/scheduling-appointments';
import { clinicTime } from '../data/clinic-time';
import { invalidateScheduling } from '../data/scheduling-cache';
import { useProviderOptions } from '../data/use-schedule-options';
import { useSlots } from '../data/use-slots';
import SlotPicker from './slot-picker';
import type { AppointmentRow } from '../types';
import { MSG } from '../constants/messages';
import { OTHER_REASON, RESCHEDULE_REASONS } from '../constants/reschedule-reasons';
import { requestBoxSx } from './reschedule-appointment-dialog-styles';
import { DATE_FORMAT, TIME_FORMAT } from '../../../lib/formatters';



interface RescheduleAppointmentDialogProps {
  appointment: AppointmentRow | null;
  onClose: () => void;
  onError: (message: string) => void;
  onSuccess: (message: string) => void;
}

/** Moving a booking: same patient, provider and type — a new day and time. */
export default function RescheduleAppointmentDialog({ appointment, onClose, onError, onSuccess }: RescheduleAppointmentDialogProps) {
  const open = Boolean(appointment);
  return (
    <CustomDialog open={open} onClose={onClose} title="Reschedule Appointment" width={{ xs: '96vw', md: 860 }}>
      {appointment && <RescheduleForm appointment={appointment} onClose={onClose} onError={onError} onSuccess={onSuccess} />}
    </CustomDialog>
  );
}

/** Where the window opens: on the first day the patient asked for, unless that has passed. */
function openingDate(appointment: AppointmentRow): Dayjs {
  const asked = appointment.reschedule_request?.from_date;
  if (asked && !dayjs(asked).isBefore(dayjs(), 'day')) return dayjs(asked);
  return dayjs(appointment.start_datetime);
}

function RescheduleForm({ appointment, onClose, onError, onSuccess }: RescheduleAppointmentDialogProps & { appointment: AppointmentRow }) {
  const queryClient = useQueryClient();
  const request = appointment.reschedule_request;
  const [collectionBlock, setCollectionBlock] = useState(false);
  const [date, setDate] = useState<Dayjs | null>(() => openingDate(appointment));
  const [slot, setSlot] = useState('');
  const [slotError, setSlotError] = useState<string | null>(null);
  // Times are shown and picked on the browser's own clock; there is no Time Zone field.
  const timezone = detectTimezone();
  const [confirming, setConfirming] = useState(false);
  const [reasonPick, setReasonPick] = useState('');
  const [otherReason, setOtherReason] = useState('');
  const [reasonError, setReasonError] = useState<string | null>(null);
  const reason = (reasonPick === OTHER_REASON ? otherReason : reasonPick).trim();
  // The visit may move to another provider: their free times are offered instead.
  const [provider, setProvider] = useState(appointment.provider.uuid);
  const providers = useProviderOptions(true, 'bookable');
  // Handing the visit to another provider is its own code; without it the visit moves in time only (KAN-2456).
  const canChangeProvider = useCan('schedule.change_provider');
  // Their own provider stays pickable even when no longer bookable.
  const providerItems = providers.options.some((p) => p.value === appointment.provider.uuid)
    ? providers.options
    : [{ value: appointment.provider.uuid, label: appointment.provider.name }, ...providers.options];
  const providerName = providerItems.find((p) => p.value === provider)?.label ?? appointment.provider.name;
  // A row can carry no type (the SDK types it non-null; the model allows null).
  const appointmentTypes = appointment.procedure_types.length
    ? appointment.procedure_types.map((type) => type.uuid)
    : appointment.appointment_type ? [appointment.appointment_type.uuid] : [];
  const hasType = appointmentTypes.length > 0;
  const slots = useSlots({
    provider,
    appointmentTypes,
    date,
    exclude: appointment.uuid,
    timezone,
  });
  const reschedule = useSchedulingAppointmentsRescheduleCreate();
  const collectionsAck = useRef(false); // staff chose to move a patient in collections anyway

  // Move Appointment asks first; the popup's confirm does the move.
  const review = () => {
    if (!slots.instant(slot)) { setSlotError(msg.select('Time')); return; }
    if (!reason) { setReasonError(msg.required('Reason for Reschedule')); return; }
    setConfirming(true);
  };

  const submit = () => {
    const start = slots.instant(slot);
    if (!start) { setConfirming(false); setSlotError(msg.select('Time')); return; }
    if (!reason) { setConfirming(false); setReasonError(msg.required('Reason for Reschedule')); return; }
    const minutes = slots.durationMinutes ?? appointment.duration_minutes;
    reschedule.mutate(
      {
        uuid: appointment.uuid,
        data: {
          start_datetime: start.toISOString(), end_datetime: start.add(minutes, 'minute').toISOString(), reschedule_reason: reason,
          collections_ack: collectionsAck.current,
          ...(provider !== appointment.provider.uuid ? { provider } : {}),
        },
      },
      {
        onSuccess: () => { setConfirming(false); void invalidateScheduling(queryClient); onSuccess(MSG.appointmentRescheduled); },
        onError: (error) => {
          setConfirming(false);
          const message = describeApiError(error, 'The appointment could not be moved.');
          if (['SLOT_CONFLICT', 'SLOT_UNAVAILABLE', 'APPOINTMENT_IN_PAST', 'CLINIC_CLOSED'].includes(apiErrorCode(error) ?? '')) {
            setSlotError(message); setSlot(''); void slots.refetch();
          } else if (apiErrorCode(error) === IN_COLLECTIONS_CODE) {
            setCollectionBlock(true);
          } else {
            onError(message);
          }
        },
      },
    );
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      {collectionBlock && (
        <CollectionBlockDialog
          onProceed={() => { collectionsAck.current = true; setCollectionBlock(false); submit(); }}
          onClose={() => setCollectionBlock(false)}
        />
      )}
      <Typography sx={{ fontSize: 14, color: palette.text.secondary }}>
        {appointment.patient.name} with {appointment.provider.name}, currently{' '}
        {clinicTime(appointment.start_datetime, timezone).format(`dddd, ${DATE_FORMAT} [at] ${TIME_FORMAT}`)}.
        {!hasType && ' This booking has no appointment type, so no slots can be offered — edit it first.'}
      </Typography>
      {request && (
        <Box sx={requestBoxSx}>
          <MaterialSymbol name="schedule" size={18} color={palette.informative['70']} />
          <Box sx={{ minWidth: 0 }}>
            <Typography sx={{ fontSize: 14, fontWeight: 600, color: palette.text.primary }}>
              The patient asked for {rescheduleDaysLabel(request)}, {rescheduleTimesLabel(request)}.
            </Typography>
            {request.note && (
              <Typography sx={{ fontSize: 13, color: palette.text.secondary, mt: 0.25 }}>“{request.note}”</Typography>
            )}
          </Box>
        </Box>
      )}
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2 }}>
      <Box>
        <CustomLabel label="Provider" isRequired />
        <Tooltip title={canChangeProvider ? '' : ACCESS_DENIED_TOOLTIP}>
          <Box>
            <CustomSelect enableDeselect={false}
              name="provider"
              placeholder="Select"
              value={provider}
              items={providerItems}
              isDisabled={providers.loading || !canChangeProvider}
              searchable
              searchPlaceholder="Search provider"
              noResultsText="No providers found"
              onChange={(event) => { setProvider(String(event.target.value)); setSlot(''); setSlotError(null); }}
            />
          </Box>
        </Tooltip>
      </Box>
      </Box>
      <SlotPicker
        slots={slots}
        date={date}
        onDateChange={(next) => { setDate(next); setSlot(''); }}
        selected={slot}
        onSelect={(next) => { setSlot(next); setSlotError(null); }}
        ready={hasType}
        providerName={providerName}
        errorMessage={slotError ?? undefined}
        displayTimezone={timezone}
      />
      <Box>
        <CustomLabel label="Reason for Reschedule" isRequired />
        <CustomSelect
          name="reschedule_reason"
          ariaLabel="Reason for Reschedule"
          placeholder="Select"
          value={reasonPick}
          items={[...RESCHEDULE_REASONS, { value: OTHER_REASON, label: 'Other' }]}
          enableDeselect={false}
          onChange={(e) => { setReasonPick(e.target.value); setReasonError(null); }}
          hasError={Boolean(reasonError) && reasonPick !== OTHER_REASON}
          errorMessage={reasonError ?? undefined}
        />
        {reasonPick === OTHER_REASON && (
          <Box sx={{ mt: 1 }}>
            <CustomTextArea
              name="reschedule_reason_other"
              placeholder="Why is this appointment being moved?"
              value={otherReason}
              onChange={(e) => { setOtherReason(e.target.value); setReasonError(null); }}
              minRow={2}
              hasError={Boolean(reasonError)}
              errorMessage={reasonError ?? undefined}
            />
          </Box>
        )}
      </Box>
      <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1.5 }}>
        <CustomButton variant="outline" onClick={onClose}>Close</CustomButton>
        <PermissionGate permission="schedule.edit_appointment">
          <CustomButton variant="primary" onClick={review} disabled={!slot || reschedule.isPending} loading={reschedule.isPending}>
            Move Appointment
          </CustomButton>
        </PermissionGate>
      </Box>
      <ConfirmationPopUp
        open={confirming}
        onClose={() => setConfirming(false)}
        onConfirm={submit}
        loading={reschedule.isPending}
        title="Move this appointment?"
        confirmLabel="Move Appointment"
        cancelLabel="Go Back"
        message={(() => {
          const start = slots.instant(slot);
          const from = clinicTime(appointment.start_datetime, timezone).format(`dddd, ${DATE_FORMAT} [at] ${TIME_FORMAT}`);
          const to = start ? start.tz(timezone).format(`dddd, ${DATE_FORMAT} [at] ${TIME_FORMAT}`) : '—';
          const moved = provider !== appointment.provider.uuid ? ` and from ${appointment.provider.name} to ${providerName}` : '';
          return `${appointment.patient.name}'s appointment with ${appointment.provider.name} moves from ${from} to ${to} (${zoneName(timezone)} time)${moved}. The patient is notified of the new time.`;
        })()}
      />
    </Box>
  );
}
