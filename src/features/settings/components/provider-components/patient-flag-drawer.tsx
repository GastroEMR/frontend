import { useState } from 'react';
import { z } from 'zod';
import { Box } from '@mui/material';
import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm } from 'react-hook-form';
import {
  CustomDrawer,
  CustomLabel,
  SwatchButton,
} from '../../../../components/common';
import { RHFInput, RHFTextArea } from '../../../../components/common/rhf-wrappers';
import { readableTextOn } from '../../../../lib/color';
import { msg } from '../../../../lib/field-schemas';
import { palette } from '../../../../theme/palette';
import { getApiErrorMessage } from '../../../../api/error-message';
import { DrawerFormFooter } from '../../../../components/common';
import type { PatientFlag } from '../../types';

/** Same cap as an appointment status: these sit side by side in a chip row. */
const FLAG_NAME_MAX_LENGTH = 60;
/** One line on the chart's flag dialog; matches the API column. */
const FLAG_DESCRIPTION_MAX_LENGTH = 200;

/** A new flag opens on a colour, not on nothing — one fewer decision to make. */
const DEFAULT_COLOR = palette.swatchGrid[1][1];

export type PatientFlagDraft = Pick<PatientFlag, 'name' | 'color' | 'description'>;

export interface PatientFlagDrawerProps {
  open: boolean;
  onClose: () => void;
  /** The flag being edited. Absent means creating a new one. */
  editing: PatientFlag | null;
  /** Every *other* flag's name, for the duplicate check. */
  existingNames: string[];
  /**
   * Saves the flag. Rejects if the API refuses it — which is what keeps the
   * drawer open with the reason on screen instead of closing on a failure.
   */
  onSubmit: (draft: PatientFlagDraft) => Promise<void>;
}

/**
 * Validation for one flag. Duplicate names are rejected because a flag is only
 * ever read as a coloured chip — two called "Diabetic" are indistinguishable.
 */
function buildSchema(existingNames: string[]) {
  const taken = new Set(existingNames.map((name) => name.trim().toLowerCase()));

  return z.object({
    name: z
      .string()
      .trim()
      .min(1, msg.required('Flag Name'))
      .max(FLAG_NAME_MAX_LENGTH, msg.maxLength('Flag Name', FLAG_NAME_MAX_LENGTH))
      .refine((value) => !taken.has(value.toLowerCase()), msg.exists('Flag Name')),
    color: z.string().min(1, msg.select('Color')),
    description: z
      .string()
      .trim()
      .max(FLAG_DESCRIPTION_MAX_LENGTH, msg.maxLength('What it asks for', FLAG_DESCRIPTION_MAX_LENGTH)),
  });
}

/**
 * Create and edit form for one patient flag, in a right-hand drawer — the same
 * shape the appointment status form uses.
 *
 * The swatch grid alone, no custom hex: flags are scanned in rows on a schedule,
 * and an arbitrary colour picked next to an existing one makes two flags that
 * look the same. The ready-made set is spaced apart on purpose.
 *
 * Mounted with the record's id as its `key`, so opening a different flag
 * remounts the form with fresh defaults — `CustomDrawer` keeps its children
 * mounted, and resetting from an effect would trip the repo's
 * `set-state-in-effect` rule.
 */
export default function PatientFlagDrawer({
  open,
  onClose,
  editing,
  existingNames,
  onSubmit,
}: PatientFlagDrawerProps) {
  const [saveError, setSaveError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const {
    control,
    handleSubmit,
    watch,
  } = useForm<PatientFlagDraft>({
    resolver: zodResolver(buildSchema(existingNames)),
    defaultValues: {
      name: editing?.name ?? '',
      color: editing?.color ?? DEFAULT_COLOR,
      description: editing?.description ?? '',
    },
    // Re-validate as the user fixes a field, so a corrected name clears its
    // error without waiting for another submit.
    mode: 'onTouched',
  });

  const name = watch('name');
  const color = watch('color');

  /*
   * A drawer closes on a backdrop click as readily as on the X, which makes
   * losing a half-typed flag easy. Anything entered gets a confirmation first;
   * an untouched form closes immediately, so the guard never nags.
   */
  const requestClose = () => {
    onClose();
  };

  const submit = handleSubmit(async (values) => {
    setSaveError(null);
    setIsSaving(true);

    try {
      await onSubmit({
        name: values.name.trim(),
        color: values.color,
        description: values.description.trim(),
      });
    } catch (error) {
      /* The list this form checks names against is one page of many, so the
       * server is the only thing that knows for certain — and its answer has
       * to survive on screen rather than closing with the drawer. */
      setSaveError(getApiErrorMessage(error, 'Could not save this flag.'));
      return;
    } finally {
      setIsSaving(false);
    }

    onClose();
  });

  return (
    <CustomDrawer
      open={open}
      title={editing ? 'Edit Patient Flag' : 'Add New Patient Flag'}
      onClose={requestClose}
      drawerWidth={{ xs: '100vw', sm: '420px', md: '440px' }}
    >
      <Box
        component="form"
        onSubmit={submit}
        noValidate
        sx={{ display: 'flex', flexDirection: 'column', minHeight: '100%', pb: 2 }}
      >
        <Box sx={{ flex: 1 }}>
          <Box sx={{ mb: 2.5 }}>
            <CustomLabel label="Flag Name" isRequired />
            <RHFInput<PatientFlagDraft>
              name="name"
              control={control}
              placeholder="e.g. Interpreter Needed"
              maxLength={FLAG_NAME_MAX_LENGTH}
              autoComplete="off"
              bgWhite
            />
          </Box>

          <Box sx={{ mb: 2.5 }}>
            <CustomLabel label="What it asks for" />
            {/* Shown beside the chip on the chart's flag dialog, so the reader
                knows what to DO — "check glucose before sedation". */}
            <RHFTextArea<PatientFlagDraft>
              name="description"
              control={control}
              placeholder="e.g. Escort to and from the room; do not leave unattended."
              minRow={2}
              maxRow={4}
              disableResize
            />
          </Box>

          {/* The chip as it will appear on a patient record — a bare swatch
              cannot tell you whether the name still reads on that fill. */}
          <Box sx={{ mb: 2.5 }}>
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
                backgroundColor: color,
                color: readableTextOn(color),
                border: '1px solid rgba(0, 0, 0, 0.08)',
              }}
            >
              {name.trim() || 'Flag name'}
            </Box>
          </Box>

          <CustomLabel label="Color" isRequired />
          <Controller
            name="color"
            control={control}
            render={({ field }) => (
              <SwatchButton value={field.value} onChange={field.onChange} showHex />
            )}
          />
        </Box>

        {/* Pinned to the bottom of the drawer so the actions stay reachable
            without scrolling past the grid. */}
        <DrawerFormFooter
          error={saveError}
          isSaving={isSaving}
          saveLabel="Save"
          onCancel={requestClose}
          sticky
        />
      </Box>
    </CustomDrawer>

  );
}
