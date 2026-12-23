import dayjs from '../../../../lib/dayjs';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Box, Typography } from '@mui/material';
import { CustomButton, CustomDialog, CustomLabel, DialogFooter, TimePickerField } from '../../../../components/common';
import { RHFDatePicker, RHFSelect, RHFTextArea } from '../../../../components/common/rhf-wrappers';
import { timezoneOptions } from '../../../../lib/timezones';
import type { PortalAppointment } from '../../../../sdk/schemas';
import { palette } from '../../../../theme/palette';
import {
  RESCHEDULE_NOTE_MAX,
  rescheduleRequestDefaults,
  rescheduleRequestSchema,
  type RescheduleRequestValues,
} from './reschedule-request-schema';
import { DATE_FORMAT, TIME_FORMAT } from '../../../../lib/formatters';

const TIMEZONE_OPTIONS = timezoneOptions();

// Two columns on a tablet and up, one on a phone.
const pairSx = { display: 'grid', gap: 2, gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(2, minmax(0, 1fr))' } };

/**
 * "Request a new time" — the patient says which days and which part of the
 * day suit them, on their own clock (the browser's zone unless they pick
 * another). The clinic picks the slot and confirms it.
 */
export default function RescheduleRequestDialog({ appointment: a, sending, onClose, onSubmit }: {
  appointment: PortalAppointment;
  sending: boolean;
  onClose: () => void;
  onSubmit: (values: RescheduleRequestValues) => void;
}) {
  const { control, handleSubmit } = useForm<RescheduleRequestValues>({
    resolver: zodResolver(rescheduleRequestSchema),
    defaultValues: rescheduleRequestDefaults(),
  });
  const fromDate = useWatch({ control, name: 'fromDate' });

  return (
    <CustomDialog open title="Request a new time" width={{ xs: '92vw', sm: 608 }} onClose={() => { if (!sending) onClose(); }}>
      <Box component="form" noValidate onSubmit={handleSubmit(onSubmit)} sx={{ display: 'grid', gap: 2, pt: 1 }}>
        <Typography sx={{ fontSize: 14, lineHeight: 1.6, color: palette.text.secondary }}>
          Your {dayjs(a.start_datetime).format(`dddd, ${DATE_FORMAT} · ${TIME_FORMAT}`)} visit with {a.provider.name} keeps its
          time until the clinic confirms a new one. Tell us the days and times that work for you.
        </Typography>

        <Box sx={pairSx}>
          <Box>
            <CustomLabel label="From Date" isRequired />
            <RHFDatePicker<RescheduleRequestValues> name="fromDate" control={control} label="From Date" disablePast showClearIcon={false} />
          </Box>
          <Box>
            <CustomLabel label="To Date" isRequired />
            <RHFDatePicker<RescheduleRequestValues>
              name="toDate"
              control={control}
              label="To Date"
              minDate={fromDate ? dayjs(fromDate) : undefined}
              disablePast
              showClearIcon={false}
            />
          </Box>
        </Box>

        <Box sx={pairSx}>
          {(['startTime', 'endTime'] as const).map((name) => (
            <Box key={name}>
              <CustomLabel label={name === 'startTime' ? 'Start Time' : 'End Time'} isRequired />
              <Controller
                name={name}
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
          ))}
        </Box>

        {/* Hidden for now — still submitted with its default (the browser's zone). */}
        <Box sx={{ display: 'none' }}>
          <CustomLabel label="Time Zone" isRequired />
          <RHFSelect<RescheduleRequestValues> enableDeselect={false} name="timezone" control={control} placeholder="Select" items={TIMEZONE_OPTIONS} />
        </Box>

        <Box>
          <CustomLabel label="Note" />
          <RHFTextArea<RescheduleRequestValues>
            name="note"
            control={control}
            placeholder="Anything the clinic should know (optional)"
            minRow={3}
            maxLength={RESCHEDULE_NOTE_MAX}
          />
        </Box>

        <DialogFooter>
          {(formId) => (
            <>
              <CustomButton variant="outline" disabled={sending} onClick={onClose}>Keep Current Time</CustomButton>
              <CustomButton type="submit" form={formId} variant="primary" loading={sending}>Request Reschedule</CustomButton>
            </>
          )}
        </DialogFooter>
      </Box>
    </CustomDialog>
  );
}
