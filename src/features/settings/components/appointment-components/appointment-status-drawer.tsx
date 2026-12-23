import { Box, Typography } from '@mui/material';
import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm } from 'react-hook-form';
import {
  SwatchButton,
  CustomButton,
  CustomDrawer,
  DialogFooter,
  CustomLabel,
  MaterialSymbol,
} from '../../../../components/common';
import { RHFInput } from '../../../../components/common/rhf-wrappers';
import { contrastRatio, readableTextOn } from '../../../../lib/color';
import { palette } from '../../../../theme/palette';
import { ORIGINAL_STATUS_LABEL, STATUS_NAME_MAX_LENGTH } from '../../constants/appointment-constants/appointment-status-constants';
import type { AppointmentStatus, AppointmentStatusDraft } from '../../types';
import {
  buildAppointmentStatusSchema,
  type AppointmentStatusFormValues,
} from './appointment-status-schema';

export interface AppointmentStatusDrawerProps {
  open: boolean;
  onClose: () => void;
  /** The status being edited. Absent means creating a new one. */
  editing: AppointmentStatus | null;
  onSubmit: (draft: AppointmentStatusDraft) => void;
  /** The create/update request is in flight: lock the footer. */
  isSaving?: boolean;
  /** Absent while creating — there is nothing yet to delete. The tab confirms. */
  onDelete?: (status: AppointmentStatus) => void;
}

/** A new status opens on a colour, not on nothing — one fewer decision to make. */
const DEFAULT_BACKGROUND = '#f28b82';

/** WCAG AA for normal text. A status chip is small, so this is the bar. */
const MIN_CONTRAST = 4.5;

/** The two colours, each with its own swatch-grid popover. */
type Channel = 'backgroundColor' | 'textColor';

const CHANNELS: { id: Channel; label: string }[] = [
  { id: 'backgroundColor', label: 'Background' },
  { id: 'textColor', label: 'Font' },
];

/**
 * Create and edit form for one appointment status, in a right-hand drawer.
 *
 * Mounted with the record's id as its `key`, so opening a different status
 * remounts the form with fresh defaults. That is deliberate: `CustomDrawer`
 * keeps its children mounted, and resetting from an effect would both render
 * the previous status's values once first and trip the repo's
 * `set-state-in-effect` rule.
 */
export default function AppointmentStatusDrawer({
  open,
  onClose,
  editing,
  onSubmit,
  isSaving = false,
  onDelete,
}: AppointmentStatusDrawerProps) {
  /** Which colour's swatch popover is open, and what it is anchored to. */

  const { control, handleSubmit, setValue, watch } = useForm<AppointmentStatusFormValues>({
    resolver: zodResolver(buildAppointmentStatusSchema()),
    defaultValues: {
      name: editing?.name ?? '',
      backgroundColor: editing?.backgroundColor ?? DEFAULT_BACKGROUND,
      textColor: editing?.textColor ?? readableTextOn(DEFAULT_BACKGROUND),
    },
    // Re-validate as the user fixes a field, so a corrected name clears its
    // error without waiting for another submit.
    mode: 'onTouched',
  });

  const name = watch('name');
  const backgroundColor = watch('backgroundColor');
  const textColor = watch('textColor');

  const contrast = contrastRatio(backgroundColor, textColor);
  const isHardToRead = contrast < MIN_CONTRAST;

  const submit = handleSubmit((values) => {
    onSubmit({
      name: values.name.trim(),
      backgroundColor: values.backgroundColor,
      textColor: values.textColor,
    });
    onClose();
  });

  return (
      <CustomDrawer
        open={open}
        title={editing ? 'Edit Appointment Status' : 'New Appointment Status'}
        onClose={onClose}
        drawerWidth={{ xs: '100vw', sm: '420px', md: '440px' }}
      >
        <Box
          component="form"
          onSubmit={submit}
          noValidate
          sx={{ display: 'flex', flexDirection: 'column', minHeight: '100%', pb: 2 }}
        >
          <Box sx={{ flex: 1 }}>
            {/* Read-only: renaming never changes what the scheduler treats this status as. */}
            {editing && (
              <Box sx={{ mb: 2.5 }}>
                <CustomLabel label="Original Appointment Status" />
                <Typography sx={{ fontSize: 14, color: palette.text.primary }}>
                  {ORIGINAL_STATUS_LABEL[editing.systemCode as keyof typeof ORIGINAL_STATUS_LABEL] ?? '—'}
                </Typography>
              </Box>
            )}
            <Box sx={{ mb: 2.5 }}>
              <CustomLabel label="Status Name" isRequired />
              <RHFInput<AppointmentStatusFormValues>
                name="name"
                control={control}
                placeholder="e.g. Pending Confirmation"
                maxLength={STATUS_NAME_MAX_LENGTH}
                autoComplete="off"
                bgWhite
              />
            </Box>

            {/*
              A live preview at the size the chip is actually seen. Two swatches
              side by side cannot tell you whether a label will be legible on a
              fill; rendering the label on the fill can.
            */}
            <Box sx={{ mb: 2 }}>
              <CustomLabel label="Preview" />
              <Box
                sx={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  px: 1.5,
                  py: 0.5,
                  borderRadius: '999px',
                  fontSize: 13,
                  fontWeight: 500,
                  backgroundColor,
                  color: textColor,
                  border: '1px solid rgba(0, 0, 0, 0.08)',
                }}
              >
                {name.trim() || 'Status name'}
              </Box>

              {/*
                Measured, not guessed. A picker makes "white on yellow" as easy
                to choose as anything else, and it disappears on a calendar — so
                the pair is scored against WCAG AA and said out loud. A warning,
                not a block: a practice may have a house style, and this is
                their screen.
              */}
              <Typography
                sx={{
                  mt: 0.75,
                  fontSize: 12,
                  color: isHardToRead ? palette.warning['70'] : palette.text.secondary,
                }}
              >
                Contrast {contrast.toFixed(1)}:1
                {isHardToRead
                  ? ' — below the 4.5:1 needed for small text. This may be hard to read.'
                  : ' — comfortably readable.'}
              </Typography>
            </Box>

            <CustomLabel label="Color" isRequired />
            <Box sx={{ display: 'flex', gap: 1.5, mb: 1.5 }}>
              {CHANNELS.map((option) => (
                <Controller
                  key={option.id}
                  name={option.id}
                  control={control}
                  render={({ field }) => (
                    <Box>
                      <Typography sx={{ fontSize: 12, color: palette.text.secondary, mb: 0.5 }}>
                        {option.label}
                      </Typography>
                      <SwatchButton value={field.value} onChange={field.onChange} showHex />
                    </Box>
                  )}
                />
              ))}
            </Box>

            {/* One click to the legible answer, offered rather than applied:
                deriving the font colour silently would overwrite a deliberate
                choice every time the background moved. */}
            <CustomButton
              variant="text"
              onClick={() => setValue('textColor', readableTextOn(backgroundColor), {
                shouldDirty: true,
                shouldValidate: true,
              })}
            >
              Use the most readable font colour
            </CustomButton>
          </Box>

          {/* Pinned to the bottom of the drawer so the actions stay reachable
              without scrolling past the picker. */}
          <DialogFooter>
            {(formId) => (
              <Box
                sx={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 1.5,
                  pt: 2,
                  pb: 2,
                  backgroundColor: palette.background.default,
                  borderTop: `1px solid ${palette.divider}`,
                }}
              >
                <Box>
                  {editing && onDelete && (
                    <CustomButton
                      variant="outline"
                      icon={<MaterialSymbol name="delete" size={20} />}
                      onClick={() => {
                        onDelete(editing);
                        onClose();
                      }}
                    >
                      Delete
                    </CustomButton>
                  )}
                </Box>

                <Box sx={{ display: 'flex', gap: 1.5 }}>
                  <CustomButton variant="outline" onClick={onClose}>
                    Cancel
                  </CustomButton>
                  <CustomButton type="submit" form={formId} loading={isSaving}>
                    Save
                  </CustomButton>
                </Box>
              </Box>
            )}
          </DialogFooter>
        </Box>
      </CustomDrawer>
  );
}
