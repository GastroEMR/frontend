import { useState } from 'react';
import { Box } from '@mui/material';
import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm } from 'react-hook-form';
import dayjs from '../../../../lib/dayjs';
import {
  ConfirmationPopUp,
  CustomButton,
  CustomLabel,
  CustomMultiSelect,
  DatePickerField,
  TimePickerField,
} from '../../../../components/common';
import { RHFInput, RHFSelect } from '../../../../components/common/rhf-wrappers';
import { msg } from '../../../../lib/field-schemas';
import { DATE_FORMAT, toIsoDate } from '../../../../lib/formatters';
import { palette } from '../../../../theme/palette';
import {
  BLOCK_DAY_TITLE_MAX_LENGTH,
  WEEKDAYS,
  WHOLE_DAY_END,
  WHOLE_DAY_START,
} from '../../constants/appointment-constants/availability-constants';
import { useAppointmentBlockDays } from '../../hooks/appointment-hooks/appointment-use-block-days';
import { useActiveLocationOptions } from '../../hooks/practice-hooks/practice-use-location-options';
import { useAppointmentTypeOptions } from '../../../schedule';
import type { BlockDay } from '../../types';
import BlockDaysTable from './block-days-table';
import { buildBlockDaySchema, type BlockDayFormValues } from './block-day-schema';
import PermissionGate from '../../../auth/components/permission-gate';

/** A blank form: a whole day, undated, so only the title and dates are needed. */
const EMPTY_VALUES: BlockDayFormValues = {
  title: '',
  startDate: '',
  endDate: '',
  startTime: WHOLE_DAY_START,
  endTime: WHOLE_DAY_END,
  locationId: '',
  appointmentTypeIds: [],
  daysOfWeek: [],
};

const DAY_OPTIONS = WEEKDAYS.map(({ id, label }) => ({ key: id, value: label }));

/**
 * The Block Days tab: one row to add a block, and every block already set.
 *
 * The form sits above the list rather than in a drawer. Blocking time is a
 * repetitive job — leave, then a conference, then a closure — and a surface that
 * has to be opened and closed per entry turns one task into several.
 */
export default function AvailabilityBlockDaysTab({ providerId }: { providerId: string }) {
  const { groups, editingId, setEditingId, handleSubmit: persist, handleDelete, isLoading, isSaving, snackbar } =
    useAppointmentBlockDays(providerId);

  const [deleting, setDeleting] = useState<BlockDay | null>(null);
  // The Day Slots pickers' own lists, so a block names what a slot can.
  const { items: locationOptions } = useActiveLocationOptions();
  const { options: appointmentTypeOptions } = useAppointmentTypeOptions();
  const typeOptions = appointmentTypeOptions.map((option) => ({ key: option.value, value: option.label }));

  const { control, handleSubmit, reset, setError } = useForm<BlockDayFormValues>({
    resolver: zodResolver(buildBlockDaySchema()),
    defaultValues: EMPTY_VALUES,
    // Re-validate as the user fixes a field, so a corrected date clears its
    // error without waiting for another submit.
    mode: 'onTouched',
  });

  const submit = handleSubmit(async (values) => {
    /*
     * Only when adding: a new block into the past silences nothing that could
     * still be booked. Editing a historical block is history-keeping, so the
     * rule steps aside — mirroring the API, which rejects a past start only on
     * create. Checked here rather than in the schema because the resolver is
     * built once at mount and edit mode toggles afterwards.
     */
    if (!editingId && values.startDate < dayjs().format('YYYY-MM-DD')) {
      setError('startDate', { message: msg.notPast('Start Date') });
      return;
    }

    const fieldErrors = await persist({
      title: values.title.trim(),
      startDate: values.startDate,
      endDate: values.endDate,
      startTime: values.startTime,
      endTime: values.endTime,
      locationId: values.locationId,
      appointmentTypeIds: values.appointmentTypeIds,
      daysOfWeek: values.daysOfWeek,
    });

    // A server rejection stays on the field it names (`end_time` -> endTime),
    // with what was typed still in place to be corrected.
    const rejected = Object.entries(fieldErrors);
    rejected.forEach(([field, message]) => {
      const name = field.replace(/_(\w)/g, (_, c: string) => c.toUpperCase());
      setError(name as keyof BlockDayFormValues, { message });
    });

    // Cleared only once saved: after an add the row is ready for the next
    // entry, and after an edit the form drops back out of edit mode.
    if (rejected.length === 0) reset(EMPTY_VALUES);
  });

  /*
   * Edit loads the row into the same form. `reset` rather than per-field writes
   * so the dirty and touched state resets with the values — otherwise the first
   * edit would leave every later add pre-marked as touched.
   */
  const handleEdit = (block: BlockDay) => {
    setEditingId(block.id);
    reset({
      title: block.title,
      startDate: block.startDate,
      endDate: block.endDate,
      startTime: block.startTime,
      endTime: block.endTime,
      locationId: block.locationId,
      appointmentTypeIds: block.appointmentTypeIds,
      daysOfWeek: block.daysOfWeek,
    });
  };

  const cancelEdit = () => {
    setEditingId(null);
    reset(EMPTY_VALUES);
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0 }}>
      <Box
        component="form"
        onSubmit={submit}
        noValidate
        sx={{
          flexShrink: 0,
          display: 'grid',
          // Stacks on narrow screens: five controls plus a button on one line
          // leaves each of them too small to use.
          gridTemplateColumns: {
            xs: '1fr',
            sm: 'repeat(2, 1fr)',
            // 175px floor on the four date and time fields: at the 130 they
            // used to bottom out at, `MM-DD-YYYY` and `hh:mm aa` both truncate.
            lg: 'minmax(180px, 2fr) repeat(4, minmax(175px, 1fr)) auto',
          },
          gap: 1.5,
          alignItems: 'start',
          p: 2,
          mb: 2,
          borderRadius: '10px',
          border: `1px solid ${palette.neutral['10']}`,
          backgroundColor: palette.neutral['05'],
        }}
      >
        <Box>
          <CustomLabel label="Title" isRequired />
          <RHFInput<BlockDayFormValues>
            name="title"
            control={control}
            placeholder="Enter Title"
            maxLength={BLOCK_DAY_TITLE_MAX_LENGTH}
            autoComplete="off"
            bgWhite
          />
        </Box>

        <Box>
          <CustomLabel label="Start Date" isRequired />
          <Controller
            name="startDate"
            control={control}
            render={({ field, fieldState }) => (
              <DatePickerField
                name={field.name}
                value={field.value ? dayjs(field.value) : null}
                format={DATE_FORMAT}
                fontSize="14px"
                // Required, so there is no valid cleared state — Cancel resets
                // the form. Dropping the button buys back the width its
                // adornment reserved whether or not it was visible.
                showClearIcon={false}
                // A new block starts today or later; editing history is exempt.
                minDate={editingId ? undefined : dayjs()}
                onChange={(next) => field.onChange(toIsoDate(next))}
                hasError={!!fieldState.error}
                errorMessage={fieldState.error?.message}
                bgWhite
              />
            )}
          />
        </Box>

        <Box>
          <CustomLabel label="End Date" isRequired />
          <Controller
            name="endDate"
            control={control}
            render={({ field, fieldState }) => (
              <DatePickerField
                name={field.name}
                value={field.value ? dayjs(field.value) : null}
                format={DATE_FORMAT}
                fontSize="14px"
                // Required, so there is no valid cleared state — Cancel resets
                // the form. Dropping the button buys back the width its
                // adornment reserved whether or not it was visible.
                showClearIcon={false}
                minDate={editingId ? undefined : dayjs()}
                onChange={(next) => field.onChange(toIsoDate(next))}
                hasError={!!fieldState.error}
                errorMessage={fieldState.error?.message}
                bgWhite
              />
            )}
          />
        </Box>

        <Box>
          <CustomLabel label="Start Time" isRequired />
          <Controller
            name="startTime"
            control={control}
            render={({ field, fieldState }) => (
              <TimePickerField
                value={field.value}
                onChange={field.onChange}
                fontSize="14px"
                showClearIcon={false}
                hasError={!!fieldState.error}
                errorMessage={fieldState.error?.message}
              />
            )}
          />
        </Box>

        <Box>
          <CustomLabel label="End Time" isRequired />
          <Controller
            name="endTime"
            control={control}
            render={({ field, fieldState }) => (
              <TimePickerField
                value={field.value}
                onChange={field.onChange}
                fontSize="14px"
                showClearIcon={false}
                hasError={!!fieldState.error}
                errorMessage={fieldState.error?.message}
              />
            )}
          />
        </Box>

        {/* Second row on wide screens: where, for which visits and on which days. */}
        <Box sx={{ gridColumn: { lg: '1' } }}>
          <CustomLabel label="Location" isRequired />
          <RHFSelect<BlockDayFormValues>
            name="locationId"
            control={control}
            placeholder="Select"
            items={locationOptions}
            searchable
            searchPlaceholder="Search locations..."
            bgWhite
            height={45}
            fontSize="14px"
          />
        </Box>

        <Box sx={{ gridColumn: { lg: '2 / span 2' } }}>
          <CustomLabel label="Appointment Type" isRequired />
          <Controller
            name="appointmentTypeIds"
            control={control}
            render={({ field, fieldState }) => (
              // No `bgWhite`: on this component it means "inherit", which is the panel's grey.
              <CustomMultiSelect
                placeholder="Select"
                value={field.value}
                options={typeOptions}
                onChange={field.onChange}
                enableSearch
                hasError={!!fieldState.error}
                errorMessage={fieldState.error?.message}
                height={45}
                fontSize="14px"
              />
            )}
          />
        </Box>

        <Box sx={{ gridColumn: { lg: '4 / span 2' } }}>
          <CustomLabel label="Days" isRequired />
          <Controller
            name="daysOfWeek"
            control={control}
            render={({ field, fieldState }) => (
              <CustomMultiSelect
                placeholder="Select"
                value={field.value}
                options={DAY_OPTIONS}
                // The server stores them in week order.
                onChange={field.onChange}
                hasError={!!fieldState.error}
                errorMessage={fieldState.error?.message}
                height={45}
                fontSize="14px"
              />
            )}
          />
        </Box>

        {/* Aligned to the controls rather than their labels — `mt` clears the
            label row so the button sits on the inputs' baseline. */}
        <Box sx={{ display: 'flex', gap: 1, mt: { lg: '26px' } }}>
          {editingId && (
            <CustomButton variant="outline" onClick={cancelEdit} disabled={isSaving}>
              Cancel
            </CustomButton>
          )}
          <PermissionGate permission="settings.edit_availability">
            <CustomButton type="submit" loading={isSaving}>
              {editingId ? 'Save' : 'Add'}
            </CustomButton>
          </PermissionGate>
        </Box>
      </Box>

      <Box sx={{ flex: 1, minHeight: 0, overflowY: 'auto', pr: 0.5 }}>
        <BlockDaysTable
          groups={groups}
          loading={isLoading}
          editingId={editingId}
          onEdit={handleEdit}
          onDelete={setDeleting}
        />
      </Box>

      <ConfirmationPopUp
        open={deleting !== null}
        onClose={() => setDeleting(null)}
        onConfirm={() => {
          if (deleting) handleDelete(deleting.id);
          setDeleting(null);
        }}
        confirmLabel="Delete"
        destructive
        title="Delete Block?"
        message="Are you sure you want to delete this block? This provider becomes bookable again for those dates."
      />
      {snackbar}
    </Box>
  );
}
