import { useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';
import { Box, Typography } from '@mui/material';
import dayjs, { type Dayjs } from '../../../lib/dayjs';
import {
  CustomAutoComplete,
  CustomButton,
  CustomCheckbox,
  CustomDialog,
  CustomInput,
  CustomLabel,
  CustomMultiAutoComplete,
  CustomMultiSelect,
  CustomRadio,
  CustomSelect,
  CustomTextArea,
  DatePickerField,
  LookupDeniedHint,
  TimePickerField,
} from '../../../components/common';
import { useDebouncedValue } from '../../../hooks/use-debounced-value';
import { apiErrorCode, describeApiError } from '../../../lib/api-error';
import CollectionBlockDialog, { IN_COLLECTIONS_CODE } from './collection-block-dialog';
import { palette } from '../../../theme/palette';
import PermissionGate from '../../auth/components/permission-gate';
import { detectTimezone, timezoneOptions } from '../../../lib/timezones';
import { windowToApi } from '../data/waitlist-time';
import {
  useSchedulingAppointmentsCreate, useSchedulingAppointmentsPartialUpdate, useSchedulingAppointmentsRescheduleCreate,
} from '../../../sdk/scheduling-appointments';
import { msg } from '../../../lib/field-schemas';
import { OTHER_REASON, RESCHEDULE_REASONS } from '../constants/reschedule-reasons';
import { useSchedulingWaitlistCreate } from '../../../sdk/scheduling-waitlist';
import { invalidateScheduling } from '../data/scheduling-cache';
import { useSlots } from '../data/use-slots';
import { useWindowSlots } from '../data/use-window-slots';
import { CARE_TYPES } from '../constants/care-types';
import {
  useAppointmentTypeOptions,
  useIndicationSearch,
  useLocationOptions,
  usePatientSearch,
  useProviderOptions,
  type PatientOption,
} from '../data/use-schedule-options';
import { appointmentSchema, EMPTY_APPOINTMENT_FORM, type AppointmentFormValues } from '../validation/appointment-schema';
import SlotPicker from './slot-picker';
import type { AppointmentRow } from '../types';
import { DATE_FORMAT, TIME_FORMAT, toIsoDate } from '../../../lib/formatters';
import { PRIORITY_OPTIONS } from '../constants/filter-options';
import { MSG } from '../constants/messages';

/** What a caller already knows when it opens the form (a calendar day, a wait-list pick). */
export interface BookingPrefill {
  date?: Dayjs;
  patient?: PatientOption;
  appointmentType?: string;
  provider?: string;
  location?: string;
  reason?: string;
  /** The standing request this booking fulfils. */
  waitlistEntry?: string;
}

interface ScheduleAppointmentModalProps {
  open: boolean;
  prefill?: BookingPrefill;
  /** Editing: the booking's fields other than its time. A new time is a reschedule. */
  appointment: AppointmentRow | null;
  onClose: () => void;
  onError: (message: string) => void;
  onSuccess: (message: string) => void;
}

/** Codes that mean the chosen TIME has gone — only these discard the pick and refresh the grid. */
const SLOT_GONE_CODES = new Set(['SLOT_CONFLICT', 'SLOT_UNAVAILABLE', 'APPOINTMENT_IN_PAST', 'CLINIC_CLOSED']);

const MODE_OPTIONS = [
  { value: 'in_person', label: 'In person' },
  { value: 'telehealth', label: 'Telehealth' },
] as const;

const CARE_TYPE_OPTIONS = Object.entries(CARE_TYPES).map(([value, { label }]) => ({ value, label }));

const TIMEZONE_OPTIONS = timezoneOptions();


const field = (label: string, required = false, children?: React.ReactNode) => (
  <Box>
    <CustomLabel label={label} isRequired={required} />
    {children}
  </Box>
);

/**
 * The booking dialog (design): mode, patient, type / provider / location, the
 * "When" panel (month + open slots), reason and notes. Ticking "Add to wait
 * list" swaps the When panel for the request's window and saves a wait-list
 * entry instead. Also the edit form for an existing booking.
 */
export default function ScheduleAppointmentModal(props: ScheduleAppointmentModalProps) {
  // Mounted per opening, so a fresh booking never inherits the last one's fields.
  return props.open ? <BookingForm {...props} /> : null;
}

function BookingForm({ prefill, appointment, onClose, onError, onSuccess }: ScheduleAppointmentModalProps) {
  const [collectionBlock, setCollectionBlock] = useState<AppointmentFormValues | null>(null);
  const queryClient = useQueryClient();
  const editing = Boolean(appointment);
  const initialPatient = appointment
    ? { key: appointment.patient.uuid, value: `${appointment.patient.name} — MRN ${appointment.patient.mrn}` }
    : prefill?.patient ?? null;
  const [patientSearch, setPatientSearch] = useState('');
  const [slotError, setSlotError] = useState<string | null>(null);
  const existingProcedureTypes = appointment?.procedure_types ?? [];
  const [indicationSearch, setIndicationSearch] = useState('');

  const { control, handleSubmit, setValue, setError, clearErrors, formState: { errors, isSubmitting } } = useForm<AppointmentFormValues>({
    resolver: zodResolver(appointmentSchema),
    defaultValues: appointment
      ? {
          ...EMPTY_APPOINTMENT_FORM,
          careType: appointment.care_type,
          visitMode: appointment.visit_mode,
          meetingLink: appointment.meeting_link ?? '',
          patient: appointment.patient.uuid,
          appointmentType: appointment.appointment_type?.uuid ?? '',
          procedureTypes: existingProcedureTypes.map((row) => row.uuid),
          provider: appointment.provider.uuid,
          location: appointment.location?.uuid ?? '',
          roomNumber: appointment.room_number,
          indications: (appointment.indications ?? []).map((row) => ({ key: row.uuid, value: `${row.code} — ${row.description}`, chip: row.code })),
          reason: appointment.reason,
          notes: appointment.notes,
          date: dayjs(appointment.start_datetime).format('YYYY-MM-DD'),
          slot: 'kept',
          timezone: detectTimezone(),
        }
      : {
          ...EMPTY_APPOINTMENT_FORM,
          patient: prefill?.patient?.key ?? '',
          appointmentType: prefill?.appointmentType ?? '',
          provider: prefill?.provider ?? '',
          location: prefill?.location ?? '',
          reason: prefill?.reason ?? '',
          date: (prefill?.date ?? dayjs()).format('YYYY-MM-DD'),
          timezone: detectTimezone(),
        },
    mode: 'onTouched',
  });

  const rescheduleReason = useWatch({ control, name: 'rescheduleReason' });
  const [provider, appointmentType, procedureTypes, date, slot, toWaitlist, timezone, careType, visitMode] = useWatch({
    control,
    name: ['provider', 'appointmentType', 'procedureTypes', 'date', 'slot', 'toWaitlist', 'timezone', 'careType', 'visitMode'],
  });
  const [location, waitFrom, waitTo, waitStart, waitEnd] = useWatch({ control, name: ['location', 'waitFrom', 'waitTo', 'waitStart', 'waitEnd'] });

  const types = useAppointmentTypeOptions();
  const typeItems = types.options.map((o) => ({
    value: o.value,
    label: o.label,
    child: (
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
        <Box
          component="span"
          sx={{
            width: 10, height: 10, borderRadius: '50%', flexShrink: 0,
            backgroundColor: types.byUuid[o.value]?.color_code || palette.neutral['20'],
          }}
        />
        <Typography sx={{ fontSize: 14 }}>{o.label}</Typography>
      </Box>
    ),
  }));
  const typeMultiOptions = types.options.map((o) => {
    const type = types.byUuid[o.value];
    const minutes = type?.provider_durations?.find((d) => d.provider === provider)?.minutes ?? type?.default_duration_minutes;
    return { key: o.value, value: minutes ? `${o.label} (${minutes} min)` : o.label };
  });
  const debouncedSearch = useDebouncedValue(patientSearch, 300);
  const patients = usePatientSearch(debouncedSearch, !editing, true);

  const debouncedIndicationSearch = useDebouncedValue(indicationSearch, 300);
  const indications = useIndicationSearch(debouncedIndicationSearch);

  const selectedDate = date ? dayjs(date) : null;
  const selectedAppointmentTypes = careType === 'procedure'
    ? (procedureTypes ?? [])
    : appointmentType ? [appointmentType] : [];
  // Editing shows whoever it is booked with; otherwise every bookable provider.
  // Whether they are free on the picked day is the time picker's job.
  const providers = useProviderOptions(true, editing ? undefined : 'bookable');
  const providerItems = providers.options;
  // KAN-1866: open times in the wait-list window mean the patient can be booked now instead —
  // with the chosen provider, or with any bookable one when the request names none.
  const windowOffer = useWindowSlots({
    providers: !toWaitlist ? [] : provider ? [provider] : providerItems.map((p) => p.value),
    appointmentTypes: selectedAppointmentTypes, location, from: waitFrom, to: waitTo, earliest: waitStart, latest: waitEnd,
  });
  const offerProviderName = providerItems.find((p) => p.value === windowOffer.first?.provider)?.label;
  const slots = useSlots({
    // Editing offers the visit's own time back (`exclude`), so it can stay or move.
    provider, appointmentTypes: selectedAppointmentTypes, date: selectedDate, timezone, enabled: !toWaitlist,
    exclude: appointment?.uuid,
  });
  const providerName = providerItems.find((p) => p.value === provider)?.label;
  // Where it will be: the picked slot's availability location (the API books it there), else the visit's own.
  const locations = useLocationOptions();
  const pickedSlot = slot && slot !== 'kept' ? slots.slots.find((s) => s.start_time === slot) : undefined;
  const atUuid = pickedSlot?.location ?? (slot === 'kept' ? appointment?.location?.uuid : undefined) ?? location;
  const atName = pickedSlot?.location_name || locations.options.find((o) => o.value === atUuid)?.label;
  const businessUnit = atUuid ? locations.businessUnitOf[atUuid] : '';
  // An ASC visit is always in the room: the API saves it in person whatever was picked (KAN-747 AC3), so say so here.
  const atAsc = businessUnit === 'ASC';
  const modeLocked = careType !== 'clinical' || atAsc;
  const ascOverride = careType === 'clinical' && atAsc && visitMode === 'telehealth';
  // A video visit carries the provider's call link: asked for only while it would save as telehealth.
  const showMeetingLink = !modeLocked && visitMode === 'telehealth' && !toWaitlist;
  // Nobody to offer: say so in the menu, as a row that cannot be picked.
  const noProviders = !providers.loading && providerItems.length === 0;
  const noProvidersLabel = 'No providers available';

  const create = useSchedulingAppointmentsCreate();
  const patch = useSchedulingAppointmentsPartialUpdate();
  const reschedule = useSchedulingAppointmentsRescheduleCreate();
  // An edit that picked another slot (or provider) moves the visit: that is a reschedule.
  // A new provider needs a new time too, or the PATCH (which carries no provider) drops it unseen (KAN-1831).
  const moving = editing && (slot !== 'kept' || provider !== appointment?.provider.uuid);
  const createWaitlist = useSchedulingWaitlistCreate();
  const busy = isSubmitting || create.isPending || patch.isPending || reschedule.isPending || createWaitlist.isPending;

  // An edit keeps its booked time ('kept') and has no slot picker, so clearing it
  // would fail "Select a Time." unseen and the save would never fire (KAN-1992).
  const resetSlot = () => { if (!editing) setValue('slot', ''); };

  const done = (message: string) => {
    void invalidateScheduling(queryClient);
    onSuccess(message);
  };

  const save = async (values: AppointmentFormValues, collectionsAck = false) => {
    setSlotError(null);
    const telehealth = values.careType === 'clinical' && !atAsc && values.visitMode === 'telehealth';
    const meetingLink = telehealth ? values.meetingLink.trim() : '';
    if (telehealth && !values.toWaitlist && !meetingLink) { setError('meetingLink', { message: msg.required('Meeting Link') }); return; }
    try {
      if (appointment) {
        // Only a new slot reschedules (status Rescheduled); every other field saves as is, status untouched.
        const reason = (values.rescheduleReason === OTHER_REASON ? values.rescheduleOther : values.rescheduleReason).trim();
        const start = moving ? slots.instant(values.slot) : null;
        if (moving && !start) { setError('slot', { message: msg.select('Time') }); return; }
        if (moving && !reason) { setError('rescheduleReason', { message: msg.required('Reason for Reschedule') }); return; }
        await patch.mutateAsync({
          uuid: appointment.uuid,
          data: {
            visit_mode: telehealth ? 'telehealth' : 'in_person',
            meeting_link: meetingLink,
            care_type: values.careType,
            room_number: values.roomNumber,
            indications: values.indications.map((row) => row.key),
            appointment_type: values.appointmentType || null,
            procedure_types: values.careType === 'procedure' ? values.procedureTypes : [],
            location: values.location || null,
            reason: values.reason,
            notes: values.notes,
          },
        });
        if (start) {
          const minutes = slots.durationMinutes ?? appointment.duration_minutes;
          await reschedule.mutateAsync({
            uuid: appointment.uuid,
            data: {
              start_datetime: start.toISOString(), end_datetime: start.add(minutes, 'minute').toISOString(),
              reschedule_reason: reason, location: values.location || null,
              ...(values.provider !== appointment.provider.uuid ? { provider: values.provider } : {}),
            },
          });
        }
        done(start ? MSG.appointmentRescheduled : MSG.appointmentUpdated);
        return;
      }
      if (values.toWaitlist) {
        await createWaitlist.mutateAsync({
          data: {
            patient: values.patient,
            appointment_type: values.appointmentType,
            provider: values.provider || null,
            location: values.location || null,
            priority: values.priority,
            ...windowToApi({ from: values.waitFrom, to: values.waitTo, start: values.waitStart, end: values.waitEnd }),
            note: values.reason,
          },
        });
        done(MSG.waitlistAdded);
        return;
      }
      const start = slots.instant(values.slot);
      // Every appointment has a location; a slot whose availability names none cannot take one.
      if (start && !atUuid) { setError('slot', { message: 'The selected time has no Location. Select another time or set a Location on the availability.' }); return; }
      const minutes = slots.durationMinutes ?? types.byUuid[values.appointmentType]?.default_duration_minutes ?? 30;
      if (!start) return;
      await create.mutateAsync({
        data: {
          patient: values.patient,
          provider: values.provider,
          appointment_type: values.appointmentType,
          location: values.location || null,
          visit_mode: telehealth ? 'telehealth' : 'in_person',
          meeting_link: meetingLink,
          care_type: values.careType,
          room_number: values.roomNumber,
          indications: values.indications.map((row) => row.key),
          procedure_types: values.careType === 'procedure' ? values.procedureTypes : [],
          start_datetime: start.toISOString(),
          end_datetime: start.add(minutes, 'minute').toISOString(),
          timezone: values.timezone,
          reason: values.reason,
          notes: values.notes,
          waitlist_entry: prefill?.waitlistEntry ?? null,
          collections_ack: collectionsAck,
        },
      });
      done(MSG.appointmentBooked);
    } catch (error) {
      const message = describeApiError(error, 'The appointment could not be saved.');
      // Someone else may have taken the slot between render and submit: only
      // when the server says the TIME is the problem does the pick get cleared.
      if (SLOT_GONE_CODES.has(apiErrorCode(error) ?? '')) {
        setSlotError(message);
        setValue('slot', '');
        void slots.refetch();
      } else if (apiErrorCode(error) === IN_COLLECTIONS_CODE) {
        setCollectionBlock(values);
      } else {
        onError(message);
      }
    }
  };
  const submit = handleSubmit((values) => save(values));

  return (
    <CustomDialog
      open
      onClose={onClose}
      title={editing ? 'Edit Appointment' : 'Schedule Appointment'}
      width={{ xs: '96vw', md: 1120 }}
      formProps={{ onSubmit: submit, noValidate: true }}
      actions={
        <>
          {ascOverride && (
            <Typography role="status" sx={{ mr: 'auto', fontSize: 13, color: palette.warning['70'] }}>
              This location is an ASC, so the visit will be booked as In person, not Telehealth.
            </Typography>
          )}
          <CustomButton variant="outline" onClick={onClose}>Close</CustomButton>
          <PermissionGate permission={editing ? 'schedule.edit_appointment' : toWaitlist ? 'schedule.manage_waitlist' : 'schedule.book_appointment'}>
            <CustomButton variant="primary" type="submit" disabled={busy} loading={busy}>
              {editing ? 'Save Changes' : toWaitlist ? 'Add To Wait List' : 'Save Appointment'}
            </CustomButton>
          </PermissionGate>
        </>
      }
    >
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Controller
        name="careType"
        control={control}
        render={({ field: f }) =>
          field('Care Type', false,
            <Box sx={{ display: 'flex', gap: 3, flexWrap: 'wrap' }}>
              {CARE_TYPE_OPTIONS.map((o) => (
                <CustomRadio key={o.value} name="care-type" label={o.label} value={o.value} checked={f.value === o.value} onChange={() => f.onChange(o.value)} />
              ))}
            </Box>,
          )
        }
      />

      <Controller
        name="patient"
        control={control}
        render={({ field: f }) =>
          field('Patient', true,
            <>
            <CustomAutoComplete
              ariaLabel="Patient"
              options={patients.options}
              initialOption={initialPatient}
              value={f.value}
              loading={patients.loading}
              onLoadMore={patients.loadMore}
              // Opened from a chart (or a wait-list entry) it is already this patient's booking.
              disabled={editing || Boolean(prefill?.patient)}
              placeholder="Select"
              onChange={(key) => f.onChange(key)}
              onInputChange={setPatientSearch}
              hasError={Boolean(errors.patient)}
              errorMessage={errors.patient?.message}
            />
            {patients.denied && <LookupDeniedHint thing="patient search" />}
            </>,
          )
        }
      />


      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(3, 1fr)' }, gap: 2 }}>
        {careType === 'procedure' ? (
          <Controller
            name="procedureTypes"
            control={control}
            render={({ field: f }) =>
              field('Procedure Type', true,
                <CustomMultiSelect
                  options={typeMultiOptions}
                  value={f.value}
                  onChange={(ids) => {
                    f.onChange(ids);
                    // appointmentType stays the primary/first pick for the record;
                    // the slot search itself sums every picked type's duration.
                    setValue('appointmentType', ids[0] ?? '');
                    resetSlot();
                  }}
                  placeholder="Select"
                  enableSearch
                  bgWhite
                  // Red outline + message, like the other required selects (KAN-1831).
                  hasError={Boolean(errors.procedureTypes)} errorMessage={errors.procedureTypes?.message}
                />,
              )
            }
          />
        ) : (
          <Controller
            name="appointmentType"
            control={control}
            render={({ field: f }) =>
              field('Activity', true,
                <CustomSelect enableDeselect={false}
                  name="appointmentType" placeholder="Select" value={f.value} items={typeItems}
                  isDisabled={types.loading} onChange={(e) => { f.onChange(e.target.value); resetSlot(); }}
                  hasError={Boolean(errors.appointmentType)} errorMessage={errors.appointmentType?.message} bgWhite
                />,
              )
            }
          />
        )}
        <Controller
          name="provider"
          control={control}
          render={({ field: f }) =>
            field('Provider', true,
              <CustomSelect
                name="provider" value={f.value}
                placeholder="Select"
                items={noProviders ? [{ value: 'none-available', label: noProvidersLabel, disabled: true }] : providerItems}
                isDisabled={providers.loading} enableDeselect={false}
                // Typed name narrows the list, any case (KAN-1813).
                searchable={!noProviders} searchPlaceholder="Search provider" noResultsText="No providers found"
                onChange={(e) => { f.onChange(e.target.value); resetSlot(); }}
                hasError={Boolean(errors.provider)} errorMessage={errors.provider?.message} bgWhite
              />,
            )
          }
        />
        {/* Procedures and infusions are always in person: shown locked, only a clinical visit picks a mode (KAN-1990). */}
        <Controller
          name="visitMode"
          control={control}
          render={({ field: f }) =>
            field('Appointment Mode', false,
              <CustomSelect
                name="visitMode" placeholder="Select" value={modeLocked ? 'in_person' : f.value} items={[...MODE_OPTIONS]}
                isDisabled={modeLocked}
                enableDeselect={false} onChange={(e) => f.onChange(e.target.value)} bgWhite
              />,
            )
          }
        />
      </Box>

      {showMeetingLink && (
        <Controller
          name="meetingLink"
          control={control}
          render={({ field: f }) =>
            field('Meeting Link', true,
              <CustomInput
                name="meetingLink" placeholder="https://meet.google.com/abc-defg-hij" value={f.value}
                onChange={(e) => { f.onChange(e); clearErrors('meetingLink'); }} onBlur={f.onBlur}
                hasError={Boolean(errors.meetingLink)} errorMessage={errors.meetingLink?.message}
              />,
            )
          }
        />
      )}

      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2 }}>
        <Controller
          name="roomNumber"
          control={control}
          render={({ field: f }) =>
            field('Room Number', false,
              <CustomInput
                name="roomNumber" placeholder="e.g. Clinic Room 2" value={f.value} onChange={f.onChange}
                hasError={Boolean(errors.roomNumber)} errorMessage={errors.roomNumber?.message}
              />,
            )
          }
        />
        {/* Time Zone is hidden for now; it always holds the app's zone (Central). */}
        <Box sx={{ display: 'none' }}>
          <Controller
            name="timezone"
            control={control}
            render={({ field: f }) =>
              field('Time Zone', false,
                <CustomSelect
                  name="timezone" placeholder="Select" value={f.value} items={TIMEZONE_OPTIONS}
                  enableDeselect={false} onChange={(e) => f.onChange(e.target.value)} bgWhite
                />,
              )
            }
          />
        </Box>
      </Box>

      {!editing && (
        <Controller
          name="toWaitlist"
          control={control}
          render={({ field: f }) => (
            <CustomCheckbox
              label="Add to wait list — none of the offered times will do"
              checked={f.value}
              onChange={(...args: Parameters<typeof f.onChange>) => {
                f.onChange(...args);
                // The other branch's "Select a Provider." / date / time errors no longer apply (KAN-1831).
                clearErrors(['provider', 'date', 'slot', 'waitFrom', 'waitTo', 'waitEnd']);
              }}
            />
          )}
        />
      )}

      {editing && (
        <Typography sx={{ fontSize: 13, color: palette.text.secondary }}>
          Booked for {dayjs(appointment!.start_datetime).format(`dddd, ${DATE_FORMAT} [at] ${TIME_FORMAT}`)}.
          {moving ? ' Saving moves it to the time picked below and marks it Rescheduled.' : ' Pick another time below to reschedule it.'}
        </Typography>
      )}
      {toWaitlist ? (
        <Box sx={{ backgroundColor: palette.neutral['05'], borderRadius: '12px', p: 1.5, display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)' }, gap: 2 }}>
          <Controller name="waitFrom" control={control} render={({ field: f }) =>
            field('Available from', true,
              <DatePickerField value={f.value ? dayjs(f.value) : null} onChange={(d) => f.onChange(toIsoDate(d))} onError={(message) => { if (message) f.onChange('Invalid Date'); }} disablePast hasError={Boolean(errors.waitFrom)} errorMessage={errors.waitFrom?.message} bgWhite fontSize="14px" />,
            )} />
          <Controller name="waitTo" control={control} render={({ field: f }) =>
            field('Available until', true,
              <DatePickerField value={f.value ? dayjs(f.value) : null} onChange={(d) => f.onChange(toIsoDate(d))} onError={(message) => { if (message) f.onChange('Invalid Date'); }} disablePast hasError={Boolean(errors.waitTo)} errorMessage={errors.waitTo?.message} bgWhite fontSize="14px" />,
            )} />
          <Controller name="waitStart" control={control} render={({ field: f }) =>
            field('Earliest time (optional)', false, <TimePickerField value={f.value} onChange={f.onChange} fontSize="14px" showClearIcon={false} />)} />
          <Controller name="waitEnd" control={control} render={({ field: f }) =>
            field('Latest time (optional)', false, <TimePickerField value={f.value} onChange={f.onChange} hasError={Boolean(errors.waitEnd)} errorMessage={errors.waitEnd?.message} fontSize="14px" showClearIcon={false} />)} />
          <Controller name="priority" control={control} render={({ field: f }) =>
            field('Priority', true, <CustomSelect name="priority" placeholder="Select" value={f.value} items={PRIORITY_OPTIONS} onChange={(e) => f.onChange(e.target.value)} bgWhite />)} />
          {/* KAN-1866: a warning, not a block — the desk may still have a reason to wait-list. */}
          {windowOffer.first && (
            <Box role="alert" sx={{ gridColumn: '1 / -1', display: 'flex', alignItems: 'center', gap: 1.5, flexWrap: 'wrap', p: 1.25, borderRadius: '8px', border: `1px solid ${palette.warning['02']}`, backgroundColor: palette.warning['01'], color: palette.warning['70'], fontSize: 13 }}>
              <Box sx={{ flex: 1, minWidth: 220 }}>
                Slots are available — {windowOffer.free}{windowOffer.truncated ? '+' : ''} open {windowOffer.free === 1 ? 'time' : 'times'} in this window,
                the first on {dayjs(windowOffer.first.date).format(`ddd, ${DATE_FORMAT}`)}{!provider && offerProviderName ? ` with ${offerProviderName}` : ''}.
                You can book the appointment instead of adding the patient to the wait list.
              </Box>
              <CustomButton
                variant="outline" size="sm"
                onClick={() => {
                  const first = windowOffer.first!;
                  setValue('toWaitlist', false);
                  setValue('provider', first.provider);
                  setValue('date', first.date);
                  clearErrors(['provider', 'waitFrom', 'waitTo', 'waitEnd']);
                }}
              >
                Book appointment instead
              </CustomButton>
            </Box>
          )}
        </Box>
      ) : (
        <Controller
          name="slot"
          control={control}
          render={({ field: f }) => (
            <SlotPicker
              slots={slots}
              date={selectedDate}
              onDateChange={(next) => { setValue('date', next.format('YYYY-MM-DD')); f.onChange(''); }}
              selected={f.value === 'kept' ? '' : f.value}
              onSelect={f.onChange}
              ready={Boolean(provider && selectedAppointmentTypes.length)}
              providerName={providerName}
              errorMessage={slotError ?? errors.slot?.message ?? errors.date?.message}
              displayTimezone={timezone}
            />
          )}
        />
      )}
      {!toWaitlist && pickedSlot && !atUuid && (
        <Typography role="alert" sx={{ fontSize: 13, color: palette.negative.main }}>
          This time has no Location on the provider's availability. Pick another time, or set a Location on the availability.
        </Typography>
      )}
      {!toWaitlist && atName && (
        <Typography sx={{ fontSize: 13, color: palette.text.secondary }}>
          Location: <Box component="span" sx={{ color: palette.text.primary, fontWeight: 500 }}>{atName}</Box>
          {' · '}Business Unit:{' '}
          <Box component="span" sx={{ color: palette.text.primary, fontWeight: 500 }}>{businessUnit || 'Not set'}</Box>
        </Typography>
      )}

      {moving && (
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2 }}>
          <Controller name="rescheduleReason" control={control} render={({ field: f }) =>
            field('Reason for Reschedule', true,
              <CustomSelect
                name="rescheduleReason" placeholder="Select" value={f.value}
                items={[...RESCHEDULE_REASONS, { value: OTHER_REASON, label: 'Other' }]} enableDeselect={false}
                onChange={(e) => { f.onChange(e.target.value); clearErrors('rescheduleReason'); }}
                hasError={Boolean(errors.rescheduleReason)} errorMessage={errors.rescheduleReason?.message} bgWhite
              />,
            )} />
          {rescheduleReason === OTHER_REASON && (
            <Controller name="rescheduleOther" control={control} render={({ field: f }) =>
              field('Other reason', true,
                <CustomTextArea name="rescheduleOther" placeholder="Why is this appointment being moved?" value={f.value} onChange={(e) => { f.onChange(e); clearErrors('rescheduleReason'); }} minRow={2} />,
              )} />
          )}
        </Box>
      )}

      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2 }}>
        <Controller name="reason" control={control} render={({ field: f }) =>
          field(toWaitlist ? 'Note for the desk' : 'Chief Complaint', false,
            <CustomTextArea name="reason" placeholder={toWaitlist ? 'Anything the desk should know when offering a slot' : 'Reason for the visit'} value={f.value} onChange={f.onChange} minRow={3} maxRow={3} disableResize hasError={Boolean(errors.reason)} errorMessage={errors.reason?.message} />,
          )} />
        {!toWaitlist && (
          <Controller
            name="indications"
            control={control}
            render={({ field: f }) =>
              field('Indication (ICD-10 Code)', false,
                <CustomMultiAutoComplete
                  ariaLabel="Indication (ICD-10 Code)"
                  // A code already picked leaves the list: it shows only as a chip.
                  options={indications.options.filter((o) => !f.value.some((v) => v.key === o.key))}
                  value={f.value}
                  loading={indications.loading}
                  placeholder="Select"
                  onChange={f.onChange}
                  onInputChange={setIndicationSearch}
                  onLoadMore={indications.loadMore}
                />,
              )
            }
          />
        )}
      </Box>

      {!toWaitlist && (
        <Controller name="notes" control={control} render={({ field: f }) =>
          field('Notes', false,
            <CustomTextArea name="notes" placeholder="Preparation, access, anything the visit needs to know" value={f.value} onChange={f.onChange} minRow={3} maxRow={3} disableResize hasError={Boolean(errors.notes)} errorMessage={errors.notes?.message} />,
          )} />
      )}

      {/* The slot keeps its pick across a date-less validation error. */}
      <input type="hidden" value={slot} readOnly />
    </Box>
      {collectionBlock && (
        <CollectionBlockDialog
          onProceed={() => { const values = collectionBlock; setCollectionBlock(null); void save(values, true); }}
          onClose={() => setCollectionBlock(null)}
        />
      )}
    </CustomDialog>
  );
}
