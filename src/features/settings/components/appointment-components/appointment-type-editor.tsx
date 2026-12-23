import { useState } from 'react';
import { Box, IconButton, Typography } from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useFieldArray, useForm } from 'react-hook-form';
import {
  SwatchButton,
  ConfirmationPopUp,
  CustomButton,
  CustomLabel,
  CustomMultiAutoComplete,
  CustomSelect,
  MaterialSymbol,
} from '../../../../components/common';
import { RHFInput, RHFSelect, RHFTextArea } from '../../../../components/common/rhf-wrappers';
import { palette } from '../../../../theme/palette';
import {
  APPOINTMENT_TITLE_MAX_LENGTH,
  DURATION_UNIT_OPTIONS,
} from '../../constants/appointment-constants/appointment-constants';
import { useCptSearch } from '../../hooks/appointment-hooks/appointment-use-cpt-search';
import type { AppointmentTypeDraft } from '../../hooks/appointment-hooks/appointment-use-types';
import type { AppointmentType, DurationUnit } from '../../types';
import {
  buildAppointmentTypeSchema,
  INSTRUCTIONS_MAX_LENGTH,
  type AppointmentTypeFormValues,
} from './appointment-type-schema';
import PermissionGate from '../../../auth/components/permission-gate';
import { DRAFT_ID } from '../../hooks/appointment-hooks/appointment-use-types';

export interface AppointmentTypeEditorProps {
  /** The type being edited. The pane renders nothing without one. */
  type: AppointmentType;
  /** Every *other* type's title, for the duplicate check. */
  existingTitles: string[];
  /** `{value: uuid, label: name}` — the providers the override picker offers. */
  providerOptions: { value: string; label: string }[];
  /** The server's answer to the last failed save, if any. */
  saveError?: string | null;
  isSaving?: boolean;
  onSave: (draft: AppointmentTypeDraft) => void;
  onDelete: (id: string) => void;
}

/** The section heading style shared by the three groups in this form. */
const FIELD_LABEL_SX = { fontSize: 13, fontWeight: 500, color: palette.text.primary };

/** One removable provider-override row. */
function RowShell({ children, onRemove, removeLabel }: {
  children: React.ReactNode;
  onRemove: () => void;
  removeLabel: string;
}) {
  return (
    <Box
      sx={{
        display: 'flex',
        alignItems: 'center',
        gap: 1.5,
        px: 1.5,
        py: 1,
        mb: 1,
        borderRadius: '8px',
        border: `1px solid ${palette.neutral['10']}`,
        backgroundColor: palette.background.default,
      }}
    >
      {children}
      <IconButton
        aria-label={removeLabel}
        onClick={onRemove}
        size="small"
        sx={{ color: palette.text.secondary, '&:hover': { color: palette.negative.main } }}
      >
        <CloseIcon sx={{ fontSize: 18 }} />
      </IconButton>
    </Box>
  );
}

/**
 * The right-hand pane: everything about one appointment type.
 *
 * Mounted with the selected type's id as its `key`, so switching types remounts
 * this form with fresh defaults. That is deliberate — resetting from an effect
 * would render the previous type's values once first, and trips the repo's
 * `set-state-in-effect` rule.
 */
export default function AppointmentTypeEditor({
  type,
  existingTitles,
  providerOptions,
  saveError,
  isSaving,
  onSave,
  onDelete,
}: AppointmentTypeEditorProps) {
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const isDraft = type.id === DRAFT_ID;
  /* The picker below the list. Held outside the form: they choose what to add,
   * they are not part of what gets saved. */
  const [providerToAdd, setProviderToAdd] = useState('');
  /** Anchor of the colour dropdown; open while non-null. */

  const {
    control,
    handleSubmit,
    getValues,
    watch,
    formState: { isDirty },
  } = useForm<AppointmentTypeFormValues>({
    resolver: zodResolver(buildAppointmentTypeSchema(existingTitles)),
    defaultValues: {
      title: type.title,
      color: type.color,
      duration: String(type.duration),
      durationUnit: type.durationUnit,
      providerDurations: type.providerDurations.map((override) => ({
        ...override,
        minutes: String(override.minutes),
      })),
      procedures: type.procedures,
      instructions: type.instructions,
    },
    // Re-validate as the user fixes a field, so a corrected title clears its
    // error without waiting for another submit.
    mode: 'onTouched',
  });

  const cpt = useCptSearch();
  const providerRows = useFieldArray({ control, name: 'providerDurations' });

  const instructions = watch('instructions');

  /** Providers not already overridden — offering one twice would make two rows. */
  const availableProviders = providerOptions.filter(
    (option) => !providerRows.fields.some((row) => row.providerId === option.value),
  );

  const submit = handleSubmit((values) => {
    onSave({
      title: values.title.trim(),
      color: values.color,
      duration: Number(values.duration),
      durationUnit: values.durationUnit as DurationUnit,
      providerDurations: values.providerDurations.map((override) => ({
        providerId: override.providerId,
        providerName: override.providerName,
        minutes: Number(override.minutes),
      })),
      procedures: values.procedures,
      instructions: values.instructions,
    });
  });

  return (
    <>
      <Box
        component="form"
        onSubmit={submit}
        noValidate
        sx={{ display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0 }}
      >
        {/* Header: the type's saved name, and the one destructive action */}
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 2,
            flexShrink: 0,
          }}
        >
          {/* The stored title, not the field's live value: this is a heading
              saying which record is open, and a heading that re-types itself as
              you edit the field below it is just noise. */}
          <Typography
            component="h2"
            sx={{ fontSize: 16, fontWeight: 600, color: palette.text.primary }}
          >
            {type.title || 'New appointment type'}
          </Typography>

          {/* Red but outlined, per the mockup: destructive enough to read as a
              warning without shouting from every screen. Opens the confirm
              pop-up rather than deleting outright. */}
          {/* Nothing to delete until it is saved — an unsaved type gets
              Cancel beside Save instead (KAN-1733). */}
          {!isDraft && (
          <PermissionGate permission="settings.manage_appointment_types">
            <CustomButton
              variant="danger"
              size="sm"
              icon={<MaterialSymbol name="delete" size={18} />}
              onClick={() => setIsDeleteOpen(true)}
              sx={{
                backgroundColor: 'transparent',
                color: palette.negative.main,
                border: `1px solid ${palette.negative.main}`,
                boxShadow: 'none',
                transform: 'none',
              }}
            >
              Delete
            </CustomButton>
          </PermissionGate>
          )}
        </Box>

        <Box sx={{ flex: 1, minHeight: 0, overflowY: 'auto', mt: 2.5, pr: 0.5 }}>
          {/* Colour and title on one row, colour first, matching the mockup:
              the swatch is small, so it earns its place beside the field rather
              than pushing everything below the fold. */}
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1.5, alignItems: 'flex-start' }}>
            <Box sx={{ flexShrink: 0 }}>
              <CustomLabel label="Color Code" />
              <Controller
                name="color"
                control={control}
                render={({ field }) => (
                  <SwatchButton value={field.value} onChange={field.onChange} aria-label="Pick a colour code" />
                )}
              />
            </Box>

            {/* Wraps under the swatch when the row is too narrow for both (a phone). */}
            <Box sx={{ flex: '1 1 220px', minWidth: 0 }}>
              <CustomLabel label="Appointment Type Title" isRequired />
              <RHFInput<AppointmentTypeFormValues>
                name="title"
                control={control}
                placeholder="Enter appointment type title"
                maxLength={APPOINTMENT_TITLE_MAX_LENGTH}
                autoComplete="off"
                bgWhite
              />
            </Box>
          </Box>

          <Box sx={{ mt: 2.5 }}>
            <CustomLabel label="Default Appointment Duration" isRequired />
            <Box sx={{ display: 'flex', gap: 1.5 }}>
              <Box sx={{ width: { xs: 'calc(50% - 6px)', sm: 96 }, flexShrink: 0 }}>
                <RHFInput<AppointmentTypeFormValues>
                  name="duration"
                  control={control}
                  placeholder="30"
                  // Digits only at the field, so the form cannot take input it is
                  // only going to reject.
                  isNumeric
                  maxLength={3}
                  bgWhite
                />
              </Box>
              <Box sx={{ width: { xs: 'calc(50% - 6px)', sm: 180 }, flexShrink: 0 }}>
                <RHFSelect<AppointmentTypeFormValues> enableDeselect={false}
                  name="durationUnit"
                  control={control}
                  placeholder="Select"
                  items={DURATION_UNIT_OPTIONS}
                  bgWhite
                />
              </Box>
            </Box>
          </Box>

          {/* ------------------------------------------- provider overrides */}
          <Box sx={{ mt: 3 }}>
            <Typography sx={FIELD_LABEL_SX}>Provider-specific duration</Typography>
            <Typography sx={{ mt: 0.5, mb: 1.5, fontSize: 13, color: palette.text.secondary }}>
              The same visit can take different providers different lengths of time. Anyone listed
              here overrides the default; everyone else uses it.
            </Typography>

            {providerRows.fields.map((row, index) => (
              <RowShell
                key={row.id}
                onRemove={() => providerRows.remove(index)}
                removeLabel={`Remove ${row.providerName}`}
              >
                <Typography sx={{ flex: 1, minWidth: 0, fontSize: 14 }}>
                  {row.providerName}
                </Typography>
                <Box sx={{ width: 96, flexShrink: 0 }}>
                  <RHFInput<AppointmentTypeFormValues>
                    name={`providerDurations.${index}.minutes`}
                    control={control}
                    placeholder="30"
                    isNumeric
                    maxLength={3}
                    bgWhite
                  />
                </Box>
                {/* The unit is fixed here rather than offered: an override is a
                    correction to the default, and letting it use a different
                    unit would make two rows incomparable at a glance. */}
                <Typography sx={{ fontSize: 13, color: palette.text.secondary, flexShrink: 0 }}>
                  minutes
                </Typography>
              </RowShell>
            ))}

            <Box sx={{ display: 'flex', gap: 1.5, alignItems: 'flex-start', mt: 1 }}>
              <Box sx={{ flex: 1, minWidth: 0 }}>
                <CustomSelect
                  name="provider-to-add"
                  placeholder="Select"
                  value={providerToAdd}
                  items={availableProviders}
                  onChange={(event) => setProviderToAdd(event.target.value)}
                  // Fifty-odd providers is a list to type into, not scroll.
                  searchable
                  searchPlaceholder="Search providers..."
                  isDisabled={availableProviders.length === 0}
                  bgWhite
                />
              </Box>
              <CustomButton
                variant="outline"
                disabled={!providerToAdd}
                onClick={() => {
                  const provider = providerOptions.find(
                    (option) => option.value === providerToAdd,
                  );
                  if (!provider) return;

                  providerRows.append({
                    providerId: provider.value,
                    providerName: provider.label,
                    // Seeded with the current default rather than blank: an
                    // override usually starts from the default and moves.
                    // Read at click time rather than watched — this row does not
                    // need to re-render when the default changes.
                    minutes: getValues('duration') || '30',
                  });
                  setProviderToAdd('');
                }}
              >
                Add
              </CustomButton>
            </Box>
          </Box>

          {/* ------------------------------------------------- billing codes */}
          <Box sx={{ mt: 3 }}>
            <CustomLabel label="Billing Codes (CPT)" />
            <Typography sx={{ mt: 0.5, mb: 1.5, fontSize: 13, color: palette.text.secondary }}>
              What a visit of this type normally bills. The booking screen prices these into the
              patient's estimated cost, so the patient knows what to expect before the visit.
            </Typography>
            <Controller
              name="procedures"
              control={control}
              render={({ field }) => (
                <CustomMultiAutoComplete
                  ariaLabel="Billing codes (CPT)"
                  options={cpt.options}
                  value={field.value}
                  loading={cpt.loading}
                  placeholder="Select"
                  onChange={field.onChange}
                  onInputChange={cpt.setQuery}
                  onLoadMore={cpt.loadMore}
                />
              )}
            />
          </Box>

          {/* ------------------------------------------------- instructions */}
          <Box sx={{ mt: 3 }}>
            <CustomLabel label="Instructions" />
            <Typography sx={{ mt: 0.5, mb: 1.5, fontSize: 13, color: palette.text.secondary }}>
              Emailed to the patient when an appointment of this type is booked.
            </Typography>
            <RHFTextArea<AppointmentTypeFormValues>
              name="instructions"
              control={control}
              placeholder="e.g. Clear liquids only the day before. Arrive 30 minutes early."
              minRow={4}
              maxRow={10}
              disableResize
            />
            <Typography sx={{ mt: 0.5, fontSize: 12, textAlign: 'right', color: palette.text.secondary }}>
              {instructions.length}/{INSTRUCTIONS_MAX_LENGTH}
            </Typography>
          </Box>
        </Box>

        {/* Pinned so Save stays reachable however long the list grows. */}
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'flex-end',
            gap: 2,
            pt: 2,
            mt: 1,
            flexShrink: 0,
            borderTop: `1px solid ${palette.divider}`,
          }}
        >
          {saveError && (
            <Typography sx={{ fontSize: 13, color: palette.negative.main }}>
              {saveError}
            </Typography>
          )}
          {isDraft && (
            <CustomButton variant="outline" onClick={() => onDelete(type.id)} disabled={isSaving}>
              Cancel
            </CustomButton>
          )}
          <PermissionGate permission="settings.manage_appointment_types">
            <CustomButton type="submit" disabled={!isDirty || isSaving}>
              Save
            </CustomButton>
          </PermissionGate>
        </Box>
      </Box>

      <ConfirmationPopUp
        open={isDeleteOpen}
        onClose={() => setIsDeleteOpen(false)}
        onConfirm={() => {
          onDelete(type.id);
          setIsDeleteOpen(false);
        }}
        confirmLabel="Delete"
        destructive
        title="Delete Appointment Type?"
        message="Are you sure you want to delete this appointment type? Appointments already booked under it are unaffected."
      />
    </>
  );
}
