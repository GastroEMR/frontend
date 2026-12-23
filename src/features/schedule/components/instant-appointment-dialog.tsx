import { useEffect, useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';
import { Box, ButtonBase, Typography } from '@mui/material';
import AssignmentOutlinedIcon from '@mui/icons-material/AssignmentOutlined';
import CheckIcon from '@mui/icons-material/Check';
import MonitorHeartOutlinedIcon from '@mui/icons-material/MonitorHeartOutlined';
import PlayArrowOutlinedIcon from '@mui/icons-material/PlayArrowOutlined';
import ScienceOutlinedIcon from '@mui/icons-material/ScienceOutlined';
import {
  ConfirmationPopUp, CustomAutoComplete, CustomButton, CustomDialog, CustomLabel, CustomMultiSelect, CustomSelect, type AutoCompleteOption,
} from '../../../components/common';
import { useDebouncedValue } from '../../../hooks/use-debounced-value';
import { apiErrorCode, describeApiError } from '../../../lib/api-error';
import CollectionBlockDialog, { IN_COLLECTIONS_CODE } from './collection-block-dialog';
import { detectTimezone } from '../../../lib/timezones';
import { useSchedulingAppointmentsInstantCreate } from '../../../sdk/scheduling-appointments';
import { palette } from '../../../theme/palette';
import { getSession } from '../../auth/auth-storage';
import PermissionGate from '../../auth/components/permission-gate';
import { useCan } from '../../auth/hooks/use-permissions';
import type { AppointmentDetail } from '../../../sdk/schemas';
import { invalidateScheduling } from '../data/scheduling-cache';
import { useAppointmentTypeOptions, useLocationOptions, usePatientSearch, useProviderOptions } from '../data/use-schedule-options';
import { instantAppointmentSchema, type InstantAppointmentFormValues } from '../validation/instant-appointment-schema';

interface InstantAppointmentDialogProps {
  open: boolean;
  onClose: () => void;
  onError: (message: string) => void;
  /** `appointment` is null when the visit is booked but not the caller's to start (KAN-2107). */
  onStarted: (appointment: AppointmentDetail | null, message: string) => void;
  /** Pre-picks the patient — the chart already knows who it is for. */
  patient?: AutoCompleteOption;
}

const CARE_TYPES = [
  { value: 'clinical', title: 'Clinical', text: 'Office visit, follow-up or consultation', Icon: MonitorHeartOutlinedIcon },
  { value: 'procedure', title: 'Procedure', text: 'Endoscopy or minor surgical list entry', Icon: AssignmentOutlinedIcon },
  { value: 'infusion', title: 'Infusion', text: 'Biologic or iron infusion chair time', Icon: ScienceOutlinedIcon },
] as const;

/**
 * A patient who is here now: the server books the provider's next open slot
 * today at the chosen location, already checked in, and the visit starts
 * straight away through Start's usual next step (KAN-2049).
 * With no slot left the server refuses (NO_SLOT_AVAILABLE); staff then confirm
 * an override to fit the patient in now (extra appointment / double-book, KAN-2045).
 */
export default function InstantAppointmentDialog({ open, onClose, onError, onStarted, patient }: InstantAppointmentDialogProps) {
  return (
    <CustomDialog open={open} onClose={onClose} title="Instant Appointment" width={{ xs: '96vw', sm: 560 }}>
      {open && <InstantForm onClose={onClose} onError={onError} onStarted={onStarted} patient={patient} />}
    </CustomDialog>
  );
}

function InstantForm({ onClose, onError, onStarted, patient }: Omit<InstantAppointmentDialogProps, 'open'>) {
  const queryClient = useQueryClient();
  const [patientSearch, setPatientSearch] = useState('');
  const [collectionBlock, setCollectionBlock] = useState<{ values: InstantAppointmentFormValues; override: boolean } | null>(null);
  const { control, handleSubmit, setValue, formState: { errors, isSubmitting } } = useForm<InstantAppointmentFormValues>({
    resolver: zodResolver(instantAppointmentSchema),
    defaultValues: { careType: 'clinical', appointmentType: '', procedureTypes: [], patient: patient?.key ?? '', provider: '', location: '' },
    mode: 'onTouched',
  });
  const [careType, appointmentType, procedureTypes, provider, location] = useWatch({
    control, name: ['careType', 'appointmentType', 'procedureTypes', 'provider', 'location'],
  });

  const types = useAppointmentTypeOptions();
  const providers = useProviderOptions(true, 'active');
  // Only where the picked provider works; their one location is picked for them (KAN-2048).
  const locations = useLocationOptions(!!provider, provider);
  const onlyLocation = locations.options.length === 1 ? locations.options[0].value : '';
  useEffect(() => {
    if (onlyLocation) setValue('location', onlyLocation, { shouldValidate: true });
  }, [onlyLocation, provider, setValue]);
  const patients = usePatientSearch(useDebouncedValue(patientSearch, 300), true, true);
  const start = useSchedulingAppointmentsInstantCreate();
  const seesAll = useCan('schedule.view_all_appointments');

  const typeItems = types.options.map((o) => {
    const type = types.byUuid[o.value];
    const minutes = type?.provider_durations?.find((d) => d.provider === provider)?.minutes ?? type?.default_duration_minutes;
    return { value: o.value, label: minutes ? `${o.label} · ${minutes} min` : o.label };
  });
  const picked = careType === 'procedure' ? procedureTypes : [appointmentType];
  const summary = [
    picked.map((uuid) => types.byUuid[uuid]?.name).filter(Boolean).join(' + '),
    'next open slot today',
    providers.options.find((p) => p.value === provider)?.label,
    locations.options.find((l) => l.value === location)?.label,
  ].filter(Boolean).join(' · ');

  // The server's "no open slot" sentence while staff decide whether to double-book.
  const [noSlot, setNoSlot] = useState<{ values: InstantAppointmentFormValues; message: string; collectionsAck: boolean } | null>(null);

  const book = async (values: InstantAppointmentFormValues, override: boolean, collectionsAck = false) => {
    try {
      const response = await start.mutateAsync({
        data: {
          patient: values.patient, provider: values.provider, appointment_type: values.appointmentType,
          procedure_types: values.careType === 'procedure' ? values.procedureTypes : [],
          care_type: values.careType, location: values.location || null, override, collections_ack: collectionsAck, timezone: detectTimezone(),
        },
      });
      setNoSlot(null);
      void invalidateScheduling(queryClient);
      const booked = response.data;
      // KAN-2107: the note and check-in pages load the appointment, which the API serves only to its own
      // provider or to `view_all_appointments` (KAN-1846). Clinical opens triage, which doesn't.
      const canOpen = seesAll || booked.provider.user === getSession()?.uuid;
      if (values.careType !== 'clinical' && !canOpen) {
        const where = `on ${booked.provider.name}'s schedule`;
        onStarted(null, override ? `Double-booked instant appointment for today ${where}.` : `Instant appointment booked for today ${where}.`);
        return;
      }
      // No time in the toast: the booked slot reads in the clinic's zone, not the browser's, and misled QA (KAN-2045).
      onStarted(booked, override ? 'Double-booked instant appointment for today.' : 'Instant appointment booked for today.');
    } catch (error) {
      if (!override && apiErrorCode(error) === 'NO_SLOT_AVAILABLE') {
        setNoSlot({ values, collectionsAck, message: describeApiError(error, 'No open slot is left today for this provider.') });
        return;
      }
      setNoSlot(null);
      if (apiErrorCode(error) === IN_COLLECTIONS_CODE) {
        setCollectionBlock({ values, override });
        return;
      }
      onError(describeApiError(error, 'The appointment could not be started.'));
    }
  };
  const submit = handleSubmit((values) => book(values, false));

  return (
    <Box component="form" onSubmit={submit} noValidate sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      {collectionBlock && (
        <CollectionBlockDialog
          onProceed={() => { const { values, override } = collectionBlock; setCollectionBlock(null); void book(values, override, true); }}
          onClose={() => setCollectionBlock(null)}
        />
      )}
      <Typography sx={{ fontSize: 13, color: palette.text.secondary }}>
        For a patient who is here now — booked against today and checked in, and the visit starts straight away
        (triage for a clinical visit, the check-in run for a procedure, the encounter for an infusion).
      </Typography>

      <Controller
        name="careType"
        control={control}
        render={({ field: f }) => (
          <Box>
            <CustomLabel label="Care type" isRequired />
            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(3, 1fr)' }, gap: 1.25 }}>
              {CARE_TYPES.map(({ value, title, text, Icon }) => {
                const active = f.value === value;
                return (
                  <ButtonBase
                    key={value}
                    onClick={() => f.onChange(value)}
                    sx={{
                      display: 'block', textAlign: 'left', p: 1.5, borderRadius: '10px',
                      border: `1px solid ${active ? palette.primary.main : palette.neutral['10']}`,
                      backgroundColor: active ? palette.primary['00'] : palette.solid.white,
                      '&:hover': { borderColor: palette.primary.main },
                    }}
                  >
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', color: active ? palette.primary.main : palette.text.secondary }}>
                      <Icon sx={{ fontSize: 18 }} />
                      {active && <CheckIcon sx={{ fontSize: 16 }} />}
                    </Box>
                    <Typography sx={{ fontSize: 14, fontWeight: 600, color: palette.text.primary, mt: 1 }}>{title}</Typography>
                    <Typography sx={{ fontSize: 12, color: palette.text.secondary }}>{text}</Typography>
                  </ButtonBase>
                );
              })}
            </Box>
          </Box>
        )}
      />

      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(2, minmax(0, 1fr))' }, gap: 2 }}>
        {careType === 'procedure' ? (
          // Several procedures in one session, like the booking form's Procedure Type (KAN-2072).
          <Controller
            name="procedureTypes"
            control={control}
            render={({ field: f }) => (
              <Box>
                <CustomLabel label="Procedure Type" isRequired />
                <CustomMultiSelect
                  options={typeItems.map((t) => ({ key: t.value, value: t.label }))}
                  value={f.value}
                  onChange={(ids) => {
                    f.onChange(ids);
                    // appointmentType stays the primary/first pick; the server sums every picked type's duration.
                    setValue('appointmentType', ids[0] ?? '');
                  }}
                  placeholder="Select"
                  enableSearch
                  bgWhite
                  hasError={Boolean(errors.procedureTypes)} errorMessage={errors.procedureTypes?.message}
                />
              </Box>
            )}
          />
        ) : (
          <Controller
            name="appointmentType"
            control={control}
            render={({ field: f }) => (
              <Box>
                <CustomLabel label="Activity" isRequired />
                <CustomSelect enableDeselect={false}
                  name="appointmentType" placeholder="Select" value={f.value} items={typeItems}
                  isDisabled={types.loading} onChange={(e) => f.onChange(e.target.value)}
                  hasError={Boolean(errors.appointmentType)} errorMessage={errors.appointmentType?.message} bgWhite
                />
              </Box>
            )}
          />
        )}
        <Controller
          name="patient"
          control={control}
          render={({ field: f }) => (
            <Box>
              <CustomLabel label="Patient" isRequired />
              <CustomAutoComplete
                ariaLabel="Patient"
                options={patients.options}
                value={f.value}
                initialOption={patient}
                disabled={!!patient}
                loading={patients.loading}
                onLoadMore={patients.loadMore}
                placeholder="Select"
                onChange={f.onChange}
                onInputChange={setPatientSearch}
                hasError={Boolean(errors.patient)}
                errorMessage={errors.patient?.message}
              />
            </Box>
          )}
        />
        <Controller
          name="provider"
          control={control}
          render={({ field: f }) => (
            <Box>
              <CustomLabel label="Provider" isRequired />
              <CustomSelect enableDeselect={false}
                name="provider" placeholder="Select" value={f.value} items={providers.options}
                isDisabled={providers.loading}
                onChange={(e) => { f.onChange(e.target.value); setValue('location', ''); }}
                hasError={Boolean(errors.provider)} errorMessage={errors.provider?.message} bgWhite
              />
            </Box>
          )}
        />
        <Controller
          name="location"
          control={control}
          render={({ field: f }) => (
            <Box>
              <CustomLabel label="Location" />
              <CustomSelect enableDeselect
                name="location" placeholder="Select" value={f.value} items={locations.options}
                isDisabled={!provider || locations.loading} onChange={(e) => f.onChange(e.target.value)}
                hasError={Boolean(errors.location)} errorMessage={errors.location?.message} bgWhite
              />
            </Box>
          )}
        />
      </Box>

      {summary && (
        <Typography sx={{ fontSize: 13, color: palette.text.secondary, px: 1.5, py: 1, borderLeft: `3px solid ${palette.primary.main}`, backgroundColor: palette.neutral['05'] }}>
          {summary}
        </Typography>
      )}

      <Box
        sx={{
          display: 'flex',
          justifyContent: 'flex-end',
          gap: 1.5,
          pt: 1,
          borderTop: `1px solid ${palette.neutral['10']}`,
          // Phones: the two buttons share the row at equal width (CustomButton is <div><button/></div>).
          '& > div': { flex: { xs: '1 1 0', sm: '0 0 auto' }, display: 'flex' },
          '& button': { width: { xs: '100%', sm: 'auto' } },
        }}
      >
        <CustomButton variant="outline" onClick={onClose}>Cancel</CustomButton>
        <PermissionGate permission="schedule.book_appointment">
          <CustomButton variant="primary" type="submit" loading={isSubmitting || start.isPending} icon={<PlayArrowOutlinedIcon sx={{ fontSize: 18 }} />}>
            Check In & Start
          </CustomButton>
        </PermissionGate>
      </Box>

      <ConfirmationPopUp
        open={!!noSlot}
        title="Provider Already Booked"
        message={`${noSlot?.message ?? ''} This adds an extra appointment that overlaps the provider's existing bookings.`}
        confirmLabel="Double-book"
        cancelLabel="Go back"
        loading={start.isPending}
        onClose={() => setNoSlot(null)}
        onConfirm={() => noSlot && void book(noSlot.values, true, noSlot.collectionsAck)}
      />
    </Box>
  );
}
