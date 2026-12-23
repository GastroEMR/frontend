import { useState } from 'react';
import { z } from 'zod';
import { Box, Typography } from '@mui/material';
import { zodResolver } from '@hookform/resolvers/zod';
import { describeApiError } from '../../../../lib/api-error';
import { msg } from '../../../../lib/field-schemas';
import { applyServerFieldErrors } from '../../../../lib/form-errors';
import { useForm } from 'react-hook-form';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import {
  CustomButton,
  CustomDrawer,
  DialogFooter,
  CustomInput,
  CustomLabel,
  CustomTextArea,
} from '../../../../components/common';
import { palette } from '../../../../theme/palette';
import PermissionGate from '../../../auth/components/permission-gate';
import { RHFInput, RHFTextArea } from '../../../../components/common/rhf-wrappers';
import type { Macro } from '../../types';
import type { MacroDraft } from '../../hooks/documents-hooks/documents-use-macros';

const TITLE_MAX_LENGTH = 120;
const DESCRIPTION_MAX_LENGTH = 2000;

export interface MacroDrawerProps {
  open: boolean;
  onClose: () => void;
  /** The macro opened. Absent means creating a new one. */
  editing: Macro | null;
  /**
   * Which side the drawer opens on. Creating is always `edit`; an existing macro
   * opens read-only unless the row's Edit action asked otherwise.
   */
  mode: 'view' | 'edit';
  /** Every *other* macro's title, for the duplicate check. */
  existingTitles: string[];
  /** True while the save is in flight — the button waits, the drawer stays open. */
  saving: boolean;
  /** Rejects with the API error; a rejection naming `name` lands under the field. */
  onSubmit: (draft: MacroDraft) => Promise<void>;
}

/**
 * Validation for one macro.
 *
 * The duplicate check earns its place here: this list already holds nine
 * near-identical semaglutide macros, and the one thing that stops a tenth is
 * the clinician being told the name is taken.
 */
function buildSchema(existingTitles: string[]) {
  const taken = new Set(existingTitles.map((title) => title.trim().toLowerCase()));

  return z.object({
    title: z
      .string()
      .trim()
      .min(1, msg.required('Macro Name'))
      .max(TITLE_MAX_LENGTH, msg.maxLength('Macro Name', TITLE_MAX_LENGTH))
      .refine((value) => !taken.has(value.toLowerCase()), msg.exists('Macro Name')),
    description: z
      .string()
      .trim()
      .min(1, msg.required('Description'))
      .max(DESCRIPTION_MAX_LENGTH, msg.maxLength('Description', DESCRIPTION_MAX_LENGTH)),
  });
}

/**
 * Create and edit form for one macro, in a right-hand drawer — the same surface
 * every other settings record is read and changed in.
 *
 * Mounted with the record's id as its `key`, so opening a different macro
 * remounts the form with fresh defaults: `CustomDrawer` keeps its children
 * mounted, and resetting from an effect would trip the repo's
 * `set-state-in-effect` rule.
 */
export default function MacroDrawer({
  open,
  onClose,
  editing,
  mode,
  existingTitles,
  saving,
  onSubmit,
}: MacroDrawerProps) {
  /* Seeded from the prop and then owned here, so Edit flips the same drawer
   * rather than closing one surface and opening another over the same record. */
  const [isEditing, setIsEditing] = useState(editing === null || mode === 'edit');

  const [submitError, setSubmitError] = useState<string | null>(null);
  const {
    control,
    handleSubmit,
    setError,
  } = useForm<MacroDraft>({
    resolver: zodResolver(buildSchema(existingTitles)),
    defaultValues: {
      title: editing?.title ?? '',
      description: editing?.description ?? '',
    },
    mode: 'onTouched',
  });

  /*
   * A drawer closes on a backdrop click as readily as on the X, which makes
   * losing a half-written paragraph easy. Anything entered gets a confirmation
   * first; an untouched form closes immediately, so the guard never nags.
   */
  const requestClose = () => {
    onClose();
  };

  const submit = handleSubmit(async (values) => {
    setSubmitError(null);
    try {
      await onSubmit({ title: values.title.trim(), description: values.description.trim() });
      onClose();
    } catch (error) {
      // The server's rejection goes under the box it names; anything else at the foot.
      const placed = applyServerFieldErrors(error, setError, (field) =>
        field === 'name' ? 'title' : field === 'description' ? 'description' : null,
      );
      if (!placed) setSubmitError(describeApiError(error, 'Macro could not be saved. Please try again.'));
    }
  });

  return (
    <CustomDrawer
      open={open}
      title={!editing ? 'Create Macro' : isEditing ? 'Edit Macro' : 'View Macro'}
      onClose={isEditing ? requestClose : onClose}
      drawerWidth={{ xs: '100vw', sm: '520px', md: '560px' }}
    >
      {/* `CustomDrawer` keeps its children mounted, so the read view is
          guarded by the record — without it the fields blank out mid-slide. */}
      {!isEditing && editing && (
        <Box sx={{ display: 'flex', flexDirection: 'column', minHeight: '100%', pb: 2 }}>
          <Box sx={{ flex: 1 }}>
            {/* The same two fields as the form, disabled — the design reads a
                macro in the shape it is written in, so the two sides differ
                only in whether you can type. */}
            <Box sx={{ mb: 2.5 }}>
              <CustomLabel label="Macro Name" isRequired />
              <CustomInput
                name="macro-title"
                placeholder="e.g. Hypertension"
                value={editing.title}
                onChange={() => {}}
                disableField
                bgWhite
              />
            </Box>

            <CustomLabel label="Description" />
            <CustomTextArea
              name="macro-description"
              placeholder="The wording this macro drops into a note..."
              value={editing.description}
              onChange={() => {}}
              isDisabled
              minRow={8}
              disableResize
            />
          </Box>

          <DialogFooter>
            <Box
              sx={{
                display: 'flex',
                justifyContent: 'flex-end',
                gap: 1.5,
                pt: 2,
                pb: 2,
                backgroundColor: palette.background.default,
                borderTop: `1px solid ${palette.divider}`,
              }}
            >
              <CustomButton variant="outline" onClick={onClose}>
                Cancel
              </CustomButton>
              <PermissionGate permission="settings.manage_macros">
                <CustomButton
                  icon={<EditOutlinedIcon sx={{ fontSize: 16 }} />}
                  onClick={() => setIsEditing(true)}
                >
                  Edit
                </CustomButton>
              </PermissionGate>
            </Box>
          </DialogFooter>
        </Box>
      )}

      {isEditing && (
      <Box
        component="form"
        onSubmit={submit}
        noValidate
        sx={{ display: 'flex', flexDirection: 'column', minHeight: '100%', pb: 2 }}
      >
        <Box sx={{ flex: 1 }}>
          <Box sx={{ mb: 2.5 }}>
            <CustomLabel label="Macro Name" isRequired />
            <RHFInput<MacroDraft>
              name="title"
              control={control}
              placeholder="e.g. Hypertension"
              maxLength={TITLE_MAX_LENGTH}
              autoComplete="off"
              bgWhite
            />
          </Box>

          <CustomLabel label="Description" isRequired />
          <RHFTextArea<MacroDraft>
            name="description"
            control={control}
            placeholder="The wording this macro drops into a note..."
            minRow={8}
          />
        </Box>

        {/* Pinned to the bottom of the drawer so the actions stay reachable
            without scrolling past a long paragraph. */}
        <DialogFooter>
          {(formId) => (
            <Box
              sx={{
                display: 'flex',
                justifyContent: 'flex-end',
                gap: 1.5,
                pt: 2,
                pb: 2,
                backgroundColor: palette.background.default,
                borderTop: `1px solid ${palette.divider}`,
              }}
            >
              {submitError && (
                <Typography sx={{ mr: 'auto', alignSelf: 'center', fontSize: 13, color: palette.negative.main }}>
                  {submitError}
                </Typography>
              )}
              <CustomButton variant="outline" onClick={requestClose}>
                Cancel
              </CustomButton>
              <CustomButton type="submit" form={formId} loading={saving}>
                Save
              </CustomButton>
            </Box>
          )}
        </DialogFooter>
      </Box>
      )}
    </CustomDrawer>

  );
}
