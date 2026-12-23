import { useState } from 'react';
import { Box, Typography } from '@mui/material';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm, useWatch } from 'react-hook-form';
import type { Path } from 'react-hook-form';
import { CustomDrawer, CustomLabel } from '../../../../components/common';
import { RHFInput, RHFSelect, RHFTextArea } from '../../../../components/common/rhf-wrappers';
import { applyServerFieldErrors } from '../../../../lib/form-errors';
import { palette } from '../../../../theme/palette';
import {
  ROLE_NAME_MAX_LENGTH,
  ROLE_TYPE_OPTIONS,
} from '../../constants/practice-constants/role-constants';
import { usePrefillOnOpen } from '../../hooks/practice-hooks/practice-use-prefill';
import { describeApiError } from '../../../../lib/api-error';
import type { PracticeRole, RoleType } from '../../types';
import SettingsFormSection from '../settings-form-section';
import { DrawerFormFooter } from '../../../../components/common';
import { buildRoleSchema, type RoleFormValues } from './role-form-schema';

export interface RoleDrawerProps {
  open: boolean;
  onClose: () => void;
  /** The role being edited, or null to create one. */
  editing?: PracticeRole | null;
  /** Every *other* role's name, for the duplicate check. */
  existingNames: string[];
  /**
   * True while the permission catalog is still loading, on a *create*.
   *
   * A new role's codes are seeded from it, so saving without it would make a
   * role that grants nothing whatever type was chosen. Blocks Save rather than
   * blocking the drawer: the fields are fine to fill in meanwhile.
   */
  isSeedPending?: boolean;
  /**
   * Persists the role. The drawer stays open until this resolves, so a
   * rejection — a name taken since the list loaded — is shown against the form
   * that caused it rather than disappearing with it.
   */
  onSave: (values: RoleFormValues) => Promise<unknown>;
}

/** The API's field names, as paths into this form. A rename, nothing more. */
const FIELD_PATHS: Record<string, Path<RoleFormValues>> = {
  name: 'name',
  type: 'type',
  description: 'description',
};

const EMPTY_VALUES: RoleFormValues = { name: '', type: '', description: '' };

const valuesFrom = (role: PracticeRole): RoleFormValues => ({
  name: role.name,
  type: role.type,
  description: role.description,
});

/** What each type grants on day one, said in the form rather than discovered. */
const TYPE_HINTS: Record<RoleType, string> = {
  clinical: 'Starts able to read everywhere, and to work in the clinical modules.',
  staff: 'Starts able to view, but not to change anything.',
};

/**
 * Create and edit form for one role's record — name, type, description.
 *
 * Not its permissions: those are 203 toggles across three panes, which is the
 * editor page, not a drawer. This is the half that was missing, and what the
 * list's Edit used to answer with "coming soon".
 */
export default function RoleDrawer({
  open,
  onClose,
  editing = null,
  existingNames,
  isSeedPending = false,
  onSave,
}: RoleDrawerProps) {
  const [isSaving, setIsSaving] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const {
    control,
    handleSubmit,
    reset,
    setError,
    formState: { isDirty },
  } = useForm<RoleFormValues>({
    resolver: zodResolver(buildRoleSchema(existingNames)),
    defaultValues: EMPTY_VALUES,
    // Re-validate as the name is corrected, so a fixed duplicate clears its
    // error without waiting for another submit.
    mode: 'onTouched',
  });

  usePrefillOnOpen(open, editing, isDirty, reset, valuesFrom, EMPTY_VALUES, () =>
    setSubmitError(null),
  );

  const type = useWatch({ control, name: 'type' }) as RoleType | '';

  const requestClose = () => {
    setSubmitError(null);
    onClose();
  };

  const submit = handleSubmit(async (values) => {
    setSubmitError(null);
    setIsSaving(true);
    try {
      await onSave(values);
      onClose();
    } catch (error) {
      const allPlaced = applyServerFieldErrors(
        error,
        setError,
        (field) => FIELD_PATHS[field] ?? null,
      );
      setSubmitError(
        allPlaced ? null : describeApiError(error, 'This role could not be saved. Please try again.'),
      );
    } finally {
      setIsSaving(false);
    }
  });

  return (
    <CustomDrawer
      open={open}
      title={editing ? 'Edit Role' : 'Add Role'}
      onClose={requestClose}
      // Narrow: three fields. The wide drawers in here are wide because they
      // carry two-up rows of forty fields, and this is not one of them.
      drawerWidth={{ xs: '100vw', sm: '92vw', md: '34rem' }}
    >
      <Box
        component="form"
        onSubmit={submit}
        noValidate
        sx={{
          display: 'flex',
          flexDirection: 'column',
          height: '100%',
          minHeight: 0,
          overflow: 'hidden',
        }}
      >
        <Box sx={{ flex: 1, minHeight: 0, overflowY: 'auto', px: 0.25, mx: -0.25 }}>
          <SettingsFormSection title="Role Details">
            <Box sx={{ mb: 2 }}>
              <CustomLabel label="Role Name" isRequired />
              <RHFInput<RoleFormValues>
                name="name"
                control={control}
                placeholder="e.g. Billing Specialist"
                maxLength={ROLE_NAME_MAX_LENGTH}
                autoComplete="off"
                bgWhite
              />
            </Box>

            <Box sx={{ mb: 2 }}>
              <CustomLabel label="Role Type" isRequired />
              <RHFSelect<RoleFormValues> enableDeselect={false}
                name="type"
                control={control}
                placeholder="Select"
                items={ROLE_TYPE_OPTIONS}
                bgWhite
                fontSize="14px"
              />
              {/*
                What the type actually does, next to the control that does it.
                On an existing role it says nothing, because changing the type
                deliberately leaves the granted permissions alone — rewriting
                what a configured role can do from a dropdown would be the most
                destructive thing on this screen.
              */}
              {type && (
                <Typography sx={{ mt: 0.5, fontSize: 12, color: palette.text.secondary }}>
                  {editing
                    ? 'Changing the type does not change what this role already grants.'
                    : TYPE_HINTS[type]}
                </Typography>
              )}
            </Box>

            <Box>
              <CustomLabel label="Description" />
              <RHFTextArea<RoleFormValues>
                name="description"
                control={control}
                placeholder="Who this role is for, and what it is meant to reach."
                minRow={3}
                maxRow={6}
                disableResize
              />
            </Box>
          </SettingsFormSection>

          {!editing && (
            <Typography sx={{ px: 0.5, py: 1.5, fontSize: 12.5, color: palette.text.secondary }}>
              You can change every permission afterwards from Manage Permissions.
            </Typography>
          )}
        </Box>

        <DrawerFormFooter
          error={submitError}
          isSaving={isSaving}
          saveLabel={editing ? 'Save changes' : 'Add Role'}
          saveDisabled={isSeedPending}
          onCancel={requestClose}
        />
      </Box>
    </CustomDrawer>
  );
}
