import { useState, type ReactNode } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';
import { Box, Divider, Typography } from '@mui/material';
import LockOutlinedIcon from '@mui/icons-material/LockOutlined';
import dayjs from '../../../lib/dayjs';
import {
  CustomButton,
  CustomDrawer,
  DialogFooter,
  CustomLabel,
  CustomSelect,
  CustomTextArea,
  DatePickerField,
  TimePickerField,
  UserAvatar,
} from '../../../components/common';
import { describeApiError } from '../../../lib/api-error';
import { DATE_FORMAT, formatDate, formatPhone, toIsoDate } from '../../../lib/formatters';
import { palette } from '../../../theme/palette';
import PermissionGate from '../../auth/components/permission-gate';
import { useSchedulingWaitlistBookCreate } from '../../../sdk/scheduling-waitlist';
import type { PatchedWaitlistEntry, Slot } from '../../../sdk/schemas';
import { invalidateScheduling } from '../data/scheduling-cache';
import { useAppointmentTypeOptions, useLocationOptions, useProviderOptions } from '../data/use-schedule-options';
import { useWindowSlots } from '../data/use-window-slots';
import { windowFromApi, windowToApi } from '../data/waitlist-time';
import { waitlistSchema, type WaitlistFormValues } from '../validation/waitlist-schema';
import type { WaitlistRow } from '../types';
import WaitlistSlotList from './waitlist-slot-list';
import { PRIORITY_OPTIONS } from '../constants/filter-options';
import { MSG } from '../constants/messages';


interface WaitlistEntryDialogProps {
  entry: WaitlistRow | null;
  onClose: () => void;
  onSave: (data: PatchedWaitlistEntry) => Promise<void>;
  /** Saved (and, with a slot picked, booked — the entry left the list). */
  onDone: (message: string) => void;
  onError: (message: string) => void;
}

/**
 * Editing a standing request — and, when a slot in its window suits, booking
 * it: the entry becomes an appointment and leaves the list. The patient is
 * fixed; the wrong person is a different request. Opens as a side drawer
 * from the wait-list row (or its Edit button).
 */
export default function WaitlistEntryDialog({ entry, ...props }: WaitlistEntryDialogProps) {
  return (
    <CustomDrawer
      open={Boolean(entry)}
      onClose={props.onClose}
      title="Edit Wait List Entry"
      drawerWidth={{ xs: '100vw', sm: '90vw', md: '680px' }}
      contentSx={{ display: 'flex', flexDirection: 'column' }}
    >
      {entry && <EntryForm entry={entry} {...props} />}
    </CustomDrawer>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Box>
      <Typography sx={{ fontSize: 15, fontWeight: 600, color: palette.text.primary, mb: 1.5 }}>{title}</Typography>
      {children}
    </Box>
  );
}

function Fact({ label, value }: { label: string; value: ReactNode }) {
  return (
    <Box sx={{ minWidth: 0 }}>
      <Typography sx={{ fontSize: 12, color: palette.text.secondary }}>{label}</Typography>
      <Typography component="div" sx={{ fontSize: 14, fontWeight: 500, color: palette.text.primary }}>{value || '—'}</Typography>
    </Box>
  );
}

const twoCols = { display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2 } as const;

function EntryForm({ entry, onClose, onSave, onDone, onError }: WaitlistEntryDialogProps & { entry: WaitlistRow }) {
  const queryClient = useQueryClient();
  // KAN-1969: the same list the booking form's "Add to wait list" offers —
  // bookable providers — plus whoever the entry already names, so an entry
  // saved against a provider who has since stopped being bookable still reads.
  const providers = useProviderOptions(true, 'bookable');
  const current = entry.provider;
  const providerItems = current && !providers.options.some((o) => o.value === current.uuid)
    ? [{ value: current.uuid, label: current.name }, ...providers.options]
    : providers.options;
  const types = useAppointmentTypeOptions();
  const locations = useLocationOptions();
  const book = useSchedulingWaitlistBookCreate();
  const [picked, setPicked] = useState<Slot | null>(null);
  // Stored in UTC; the form works on the app's clock.
  const stored = windowFromApi(entry);
  const { control, handleSubmit, formState: { errors, isSubmitting } } = useForm<WaitlistFormValues>({
    resolver: zodResolver(waitlistSchema),
    defaultValues: {
      appointmentType: entry.appointment_type.uuid,
      provider: entry.provider?.uuid ?? '',
      location: entry.location?.uuid ?? '',
      priority: entry.priority ?? 'routine',
      availableFrom: stored.from,
      availableTo: stored.to,
      preferredStart: stored.start,
      preferredEnd: stored.end,
      note: entry.note ?? '',
    },
    mode: 'onTouched',
  });
  const [appointmentType, provider, location, availableFrom, availableTo, preferredStart, preferredEnd] = useWatch({
    control,
    name: ['appointmentType', 'provider', 'location', 'availableFrom', 'availableTo', 'preferredStart', 'preferredEnd'],
  });
  const offer = useWindowSlots({
    providers: [provider], appointmentTypes: appointmentType ? [appointmentType] : [], location, from: availableFrom, to: availableTo, earliest: preferredStart, latest: preferredEnd,
  });
  // A pick that the edited window no longer offers is not a pick.
  const pick = picked && offer.days.some((day) => day.slots.some((slot) => slot.start_datetime === picked.start_datetime)) ? picked : null;

  const age = entry.patient.dob ? dayjs().diff(entry.patient.dob, 'year') : null;
  const waitingDays = dayjs().diff(entry.created_at, 'day');
  const [first, ...rest] = entry.patient.name.split(' ');
  const typeItems = types.options.map((o) => {
    const minutes = types.byUuid[o.value]?.default_duration_minutes;
    return { value: o.value, label: minutes ? `${o.label} · ${minutes} minute` : o.label };
  });
  const hhmm = (time: string) => dayjs(`2000-01-01T${time}`).format('h:mm A');
  const hours = [preferredStart && `from ${hhmm(preferredStart)}`, preferredEnd && `until ${hhmm(preferredEnd)}`].filter(Boolean).join(' ');
  const windowText = `Offer any day between ${dayjs(availableFrom).format(DATE_FORMAT)} and ${dayjs(availableTo).format(DATE_FORMAT)}, ${hours || 'any time of day'}.`;

  const submit = handleSubmit(async (values) => {
    try {
      await onSave({
        appointment_type: values.appointmentType,
        provider: values.provider || null,
        location: values.location || null,
        priority: values.priority,
        ...windowToApi({
          from: values.availableFrom, to: values.availableTo, start: values.preferredStart, end: values.preferredEnd,
        }),
        note: values.note,
      });
    } catch (error) {
      onError(describeApiError(error, 'The entry could not be saved.'));
      return; // no booking rides on an unsaved entry
    }
    if (!pick) {
      onDone(MSG.waitlistUpdated);
      return;
    }
    try {
      await book.mutateAsync({
        uuid: entry.uuid,
        data: {
          start_datetime: pick.start_datetime,
          end_datetime: pick.end_datetime,
          timezone: offer.timezone,
          provider: values.provider || null,
          // Where the picked slot is — the provider's availability for that time.
          location: pick.location,
        },
      });
      void invalidateScheduling(queryClient);
      onDone(MSG.waitlistBooked);
    } catch (error) {
      onError(describeApiError(error, 'The slot could not be booked. Pick another time.'));
    }
  });

  const labelled = (label: string, required: boolean, node: ReactNode, hint?: string) => (
    <Box>
      <CustomLabel label={label} isRequired={required} />
      {node}
      {hint && <Typography sx={{ fontSize: 12, color: palette.text.secondary, mt: 0.5 }}>{hint}</Typography>}
    </Box>
  );
  const dateField = (name: 'availableFrom' | 'availableTo', label: string) => (
    <Controller name={name} control={control} render={({ field }) =>
      labelled(label, true, <DatePickerField value={field.value ? dayjs(field.value) : null} onChange={(d) => field.onChange(toIsoDate(d))} onError={(message) => { if (message) field.onChange('Invalid Date'); }} hasError={Boolean(errors[name])} errorMessage={errors[name]?.message} bgWhite fontSize="14px" />)} />
  );
  const timeField = (name: 'preferredStart' | 'preferredEnd', label: string) => (
    <Controller name={name} control={control} render={({ field }) =>
      labelled(label, false, <TimePickerField value={field.value} onChange={field.onChange} hasError={Boolean(errors[name])} errorMessage={errors[name]?.message} fontSize="14px" showClearIcon={false} />)} />
  );

  return (
    <Box component="form" onSubmit={submit} noValidate sx={{ display: 'flex', flexDirection: 'column', gap: 2.5, flex: 1 }}>
      <Section title="Who is waiting">
        <Box sx={{ border: `1px solid ${palette.neutral['10']}`, borderRadius: '12px', p: 2, backgroundColor: palette.secondary['10'] }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, flexWrap: 'wrap' }}>
            <UserAvatar firstName={first} lastName={rest.join(' ')} size={40} />
            <Box sx={{ flex: 1, minWidth: 160 }}>
              <Typography sx={{ fontSize: 15, fontWeight: 700, color: palette.text.primary }}>{entry.patient.name}</Typography>
              <Typography sx={{ fontSize: 12, color: palette.text.secondary }}>
                MRN {entry.patient.mrn}{age !== null ? ` · ${age} yrs` : ''}
              </Typography>
            </Box>
            <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5, px: 1.25, py: 0.5, borderRadius: '999px', border: `1px solid ${palette.neutral['10']}`, backgroundColor: palette.solid.white, fontSize: 12, color: palette.text.secondary }}>
              <LockOutlinedIcon sx={{ fontSize: 14 }} /> Patient cannot be changed
            </Box>
          </Box>
          <Divider sx={{ my: 1.5 }} />
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr 1fr', sm: 'repeat(3, 1fr)' }, gap: 2 }}>
            <Fact label="DOB" value={entry.patient.dob ? formatDate(entry.patient.dob) : null} />
            <Fact label="MRN" value={entry.patient.mrn} />
            <Fact label="Phone" value={entry.patient.phone ? formatPhone(entry.patient.phone) : null} />
            <Fact
              label="Waiting since"
              value={<>{dayjs(entry.created_at).format(DATE_FORMAT)} <Box component="span" sx={{ fontWeight: 400, color: palette.text.secondary }}>({waitingDays} days)</Box></>}
            />
          </Box>
        </Box>
      </Section>

      <Divider />
      <Section title="What they are waiting for">
        <Box sx={twoCols}>
          <Controller name="appointmentType" control={control} render={({ field }) =>
            labelled('Activity', true, <CustomSelect enableDeselect={false} name="appointmentType" placeholder="Select" value={field.value} items={typeItems} onChange={(e) => field.onChange(e.target.value)} hasError={Boolean(errors.appointmentType)} errorMessage={errors.appointmentType?.message} bgWhite />)} />
          <Controller name="provider" control={control} render={({ field }) =>
            labelled('Provider', true, <CustomSelect enableDeselect={false} name="provider" placeholder="Select" value={field.value} items={providerItems} onChange={(e) => field.onChange(e.target.value)} hasError={Boolean(errors.provider)} errorMessage={errors.provider?.message} bgWhite />)} />
          <Controller name="location" control={control} render={({ field }) =>
            labelled('Location', true, <CustomSelect enableDeselect={false} name="location" placeholder="Select" value={field.value} items={locations.options} searchable searchPlaceholder="Search locations..." onChange={(e) => field.onChange(e.target.value)} hasError={Boolean(errors.location)} errorMessage={errors.location?.message} bgWhite />)} />
          <Controller name="priority" control={control} render={({ field }) =>
            labelled('Priority', true, <CustomSelect enableDeselect={false} name="priority" placeholder="Select" value={field.value} items={PRIORITY_OPTIONS} onChange={(e) => field.onChange(e.target.value)} bgWhite />, 'Urgent requests are offered a free slot first')} />
        </Box>
      </Section>

      <Divider />
      <Section title="When they can come">
        <Box sx={twoCols}>
          {dateField('availableFrom', 'First date they can come')}
          {dateField('availableTo', 'Last date they can come')}
          {timeField('preferredStart', 'Earliest time')}
          {timeField('preferredEnd', 'Latest time')}
        </Box>

        <Box sx={{ mt: 2.5 }}>
          <WaitlistSlotList offer={offer} hasProvider={Boolean(provider)} hasLocation={Boolean(location)} picked={pick} onPick={setPicked} windowText={windowText} />
        </Box>
      </Section>

      <Divider />
      <Section title="Other">
        <Controller name="note" control={control} render={({ field }) =>
          labelled('Note', false, <CustomTextArea name="note" placeholder="Anything the desk should know when offering a slot" value={field.value} onChange={field.onChange} minRow={2} maxRow={4} hasError={Boolean(errors.note)} errorMessage={errors.note?.message} />)} />
      </Section>

      <DialogFooter>
        {(formId) => (
          <Box
            sx={{
              display: 'flex',
              justifyContent: 'flex-end',
              gap: 1.5,
              py: 1.5,
              borderTop: `1px solid ${palette.neutral['10']}`,
              // Phones: the two buttons share the row at equal width (CustomButton is <div><button/></div>).
              '& > div, & > span': { flex: { xs: '1 1 0', sm: '0 0 auto' }, display: 'flex' },
              '& > span > span': { flex: 1, display: 'flex' },
              '& > span > span > div': { flex: 1 },
              '& button': { width: { xs: '100%', sm: 'auto' } },
            }}
          >
            <CustomButton variant="outline" onClick={onClose} disabled={isSubmitting}>Cancel</CustomButton>
            <PermissionGate permission={pick ? 'schedule.book_from_waitlist' : 'schedule.edit_waitlist_entry'}>
              <CustomButton variant="primary" type="submit" form={formId} loading={isSubmitting}>
                {pick ? 'Save & Book' : 'Save Changes'}
              </CustomButton>
            </PermissionGate>
          </Box>
        )}
      </DialogFooter>
    </Box>
  );
}
