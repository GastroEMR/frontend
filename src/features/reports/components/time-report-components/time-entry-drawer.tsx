import { useEffect } from 'react';
import { Box, Typography } from '@mui/material';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm, useWatch } from 'react-hook-form';
import { CustomDrawer, CustomLabel, DrawerFormFooter } from '../../../../components/common';
import {
  RHFDateTimePicker,
  RHFInput,
  RHFSelect,
  RHFTextArea,
} from '../../../../components/common/rhf-wrappers';
import type { ManualEntry, PatchedShiftAdjust } from '../../../../sdk/schemas';
import SettingsFormSection from '../../../settings/components/settings-form-section';
import { formatDateTime } from '../../../../lib/formatters';
import { palette } from '../../../../theme/palette';
import { ADJUSTMENT_REASONS, reasonLabel, SHIFT_TYPES } from '../../constants/time-report-constants/time-report-constants';
import type { ReportRow } from '../../hooks/time-report-hooks/time-report-math';
import type { Employee } from '../../hooks/time-report-hooks/use-time-report';
import {
  addTimeEntrySchema,
  breakMinutesBetween,
  toAdjust,
  toManualEntry,
  type AddTimeEntryValues,
} from './add-time-entry-schema';
import { breakRowSx, formGridSx } from './time-report-styles';

interface Props {
  open: boolean;
  employees: Employee[];
  saving: boolean;
  /** Set to correct this shift instead of adding one. */
  editing?: ReportRow;
  onClose: () => void;
  onSave: (entry: ManualEntry) => Promise<unknown>;
  onAdjust: (uuid: string, data: PatchedShiftAdjust) => Promise<unknown>;
}

const defaults: AddTimeEntryValues = {
  employee: '',
  shiftType: 'regular',
  clockIn: '',
  clockOut: '',
  breakStart: '',
  breakEnd: '',
  totalBreakMinutes: '0',
  notes: '',
  reason: '',
  reasonNote: '',
};

/** Every field of an existing row, so Adjust opens on what is already recorded. */
const valuesOf = (row: ReportRow): AddTimeEntryValues => {
  // The window is only shown when it is the whole story. A shift with two
  // breaks would lose the second one; it falls back to the total, which the
  // server rewrites as one centred break of the same length.
  const [first, ...rest] = row.shift.breaks;
  const single = first?.end && rest.length === 0;
  const breakStart = single ? first.start.toISOString() : '';
  const breakEnd = single ? first.end!.toISOString() : '';
  return {
    employee: row.employee.uuid,
    shiftType: row.shiftType,
    clockIn: row.shift.start.toISOString(),
    clockOut: row.shift.end ? row.shift.end.toISOString() : '',
    breakStart,
    breakEnd,
    totalBreakMinutes: String(Math.round(row.breaks / 60_000)),
    notes: row.shift.notes,
    // Each correction gives its own reason; the last one is history, not a default.
    reason: '',
    reasonNote: '',
  };
};

/**
 * One shift written by hand — and, with `editing`, the very same form
 * correcting one that exists. Create and Adjust differ only in their wording,
 * their defaults and where they post, so a field can never go missing from one.
 *
 * Stays mounted (`CustomDrawer` keeps its children) and refills on open, the
 * way the settings drawers do, so the slide-in and slide-out both play.
 */
export default function TimeEntryDrawer({
  open,
  employees,
  saving,
  editing,
  onClose,
  onSave,
  onAdjust,
}: Props) {
  const { control, handleSubmit, setValue, reset } = useForm<AddTimeEntryValues>({
    resolver: zodResolver(addTimeEntrySchema),
    defaultValues: defaults,
  });
  const [breakStart, breakEnd, reason] = useWatch({ control, name: ['breakStart', 'breakEnd', 'reason'] });
  const derivedBreak = Boolean(breakStart && breakEnd);

  useEffect(() => {
    if (open) reset(editing ? valuesOf(editing) : defaults);
  }, [open, editing, reset]);

  // The window is the source of truth while it is set: the total follows it
  // rather than being a second number that can disagree.
  useEffect(() => {
    if (derivedBreak) {
      setValue('totalBreakMinutes', String(breakMinutesBetween(breakStart, breakEnd)));
    }
  }, [derivedBreak, breakStart, breakEnd, setValue]);

  const submit = handleSubmit((values) => {
    const saved = editing
      ? onAdjust(editing.shift.uuid, toAdjust(values))
      : onSave(toManualEntry(values));
    // A rejection is toasted by the hook; the drawer stays open on the form that caused it.
    return saved.then(onClose, () => undefined);
  });

  return (
    <CustomDrawer
      open={open}
      title={editing ? 'Adjust Time Entry' : 'Add Time Entry'}
      onClose={onClose}
      drawerWidth={{ xs: '100vw', sm: '92vw', md: '44rem' }}
    >
      <Box
        component="form"
        onSubmit={submit}
        noValidate
        sx={{ display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0, overflow: 'hidden' }}
      >
        {/* Scroller outside, stack inside — one box doing both makes the cards
            flex items, which shrink instead of scrolling. */}
        <Box sx={{ flex: 1, minHeight: 0, overflowY: 'auto', px: 0.25, mx: -0.25 }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5, pb: 1 }}>
            <SettingsFormSection title="Shift">
              <Box sx={formGridSx}>
                <Box>
                  <CustomLabel label="Employee" isRequired />
                  <RHFSelect<AddTimeEntryValues> enableDeselect={false}
                    name="employee"
                    control={control}
                    placeholder="Select"
                    searchable
                    isDisabled={Boolean(editing)}
                    items={employees.map((row) => ({ value: row.uuid, label: row.name }))}
                  />
                </Box>
                <Box>
                  <CustomLabel label="Shift Type" isRequired />
                  <RHFSelect<AddTimeEntryValues> enableDeselect={false}
                    name="shiftType"
                    control={control}
                    placeholder="Select"
                    items={SHIFT_TYPES}
                  />
                </Box>
                <Box>
                  <CustomLabel label="Clock In" isRequired />
                  <RHFDateTimePicker<AddTimeEntryValues> name="clockIn" control={control} disableFuture />
                </Box>
                <Box>
                  <CustomLabel label="Clock Out" isRequired />
                  <RHFDateTimePicker<AddTimeEntryValues> name="clockOut" control={control} disableFuture />
                </Box>
              </Box>
            </SettingsFormSection>

            {/* Three to a row: the two punches that define a break, and its total. */}
            <SettingsFormSection title="Break">
              <Box sx={breakRowSx}>
                <Box>
                  <CustomLabel label="Break Start (Optional)" />
                  <RHFDateTimePicker<AddTimeEntryValues> name="breakStart" control={control} fontSize="14px" />
                </Box>
                <Box>
                  <CustomLabel label="Break End (Optional)" />
                  <RHFDateTimePicker<AddTimeEntryValues> name="breakEnd" control={control} fontSize="14px" />
                </Box>
                <Box>
                  <CustomLabel label="Total Break (Minutes)" />
                  <RHFInput<AddTimeEntryValues>
                    name="totalBreakMinutes"
                    control={control}
                    placeholder="0"
                    isNumeric
                    disableField={derivedBreak}
                  />
                </Box>
              </Box>
            </SettingsFormSection>

            <SettingsFormSection title="Notes">
              <RHFTextArea<AddTimeEntryValues>
                name="notes"
                control={control}
                placeholder="Add any notes about this time entry..."
                minRow={3}
              />
            </SettingsFormSection>

            <SettingsFormSection title="Reason">
              <Box sx={formGridSx}>
                <Box>
                  <CustomLabel label={editing ? 'Reason for Correction' : 'Reason'} isRequired />
                  <RHFSelect<AddTimeEntryValues> enableDeselect={false}
                    name="reason"
                    control={control}
                    placeholder="Select"
                    items={ADJUSTMENT_REASONS}
                  />
                </Box>
                <Box>
                  <CustomLabel label="Reason Note" isRequired={reason === 'other'} />
                  <RHFInput<AddTimeEntryValues> name="reasonNote" control={control} placeholder="Add a note" />
                </Box>
              </Box>
            </SettingsFormSection>

            {/* The original punch and every change since, newest first (AC6). */}
            {editing && editing.corrections.length > 0 && (
              <SettingsFormSection title="Correction History">
                <Box component="ol" sx={{ m: 0, pl: 2.5, display: 'flex', flexDirection: 'column', gap: 1 }}>
                  {editing.corrections.map((c) => (
                    <Typography component="li" key={c.uuid} sx={{ fontSize: 13 }}>
                      {formatDateTime(c.corrected_at)} · {c.corrected_by_name || 'Unknown'} · {reasonLabel(c.reason)}
                      {c.reason_note && ` (${c.reason_note})`}
                      <Box component="span" sx={{ display: 'block', color: palette.text.secondary, fontSize: 12 }}>
                        Was: {formatDateTime(c.previous.clock_in)} – {c.previous.clock_out ? formatDateTime(c.previous.clock_out) : 'no clock out'}
                        {c.previous.notes && ` · Notes: ${c.previous.notes}`}
                      </Box>
                    </Typography>
                  ))}
                </Box>
              </SettingsFormSection>
            )}
          </Box>
        </Box>

        <DrawerFormFooter
          error={null}
          isSaving={saving}
          saveLabel={editing ? 'Save changes' : 'Create entry'}
          onCancel={onClose}
        />
      </Box>
    </CustomDrawer>
  );
}
