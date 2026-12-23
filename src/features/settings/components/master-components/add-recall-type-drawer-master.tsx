import { useEffect, useMemo, useRef } from 'react';
import { Box } from '@mui/material';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import {
  CustomButton,
  CustomDrawer,
  DialogFooter,
  CustomLabel,
} from '../../../../components/common';
import { RHFInput, RHFSelect } from '../../../../components/common/rhf-wrappers';
import { palette } from '../../../../theme/palette';
import { RECALL_UNIT_OPTIONS } from '../../constants/master-constants/master-constants';
import { useSettingsAvailabilityAppointmentTypesList } from '../../../../sdk/settings-appointment-types';
import {
  buildAddRecallTypeSchema,
  RECALL_NAME_MAX_LENGTH,
  type AddRecallTypeValues,
} from './add-recall-type-schema-master';

export type { AddRecallTypeValues };

export interface AddRecallTypeDrawerProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (values: AddRecallTypeValues) => void;
  /** The parent's create/update request is in flight: lock the footer. */
  isSaving?: boolean;
  /** Names already in the list, so a duplicate is caught in the form. */
  existingNames: string[];
  /** Values to open with. Present means editing; absent means creating. */
  initialValues?: AddRecallTypeValues | null;
}

const EMPTY_VALUES: AddRecallTypeValues = {
  name: '',
  description: '',
  activity: '',
  // Pre-filled to 1, matching the design — the commonest interval, and it means
  // the field is never invalid just for being untouched.
  timeframe: '1',
  unit: '',
};

/**
 * Create and edit form for the Recall Type master list, in a right-hand drawer.
 *
 * Timeframe and unit sit on one row because they are one value read together —
 * "3" and "months" mean nothing apart.
 */
export default function AddRecallTypeDrawerMaster({
  open,
  onClose,
  onSubmit,
  isSaving = false,
  existingNames,
  initialValues = null,
}: AddRecallTypeDrawerProps) {
  const isEditing = initialValues !== null;

  const {
    control,
    handleSubmit,
    reset,
  } = useForm<AddRecallTypeValues>({
    /*
     * The recall being edited is excluded from the duplicate check — otherwise
     * saving a row without touching its name would reject it against itself.
     */
    resolver: zodResolver(
      buildAddRecallTypeSchema(
        existingNames.filter(
          (name) => name.toLowerCase() !== (initialValues?.name ?? '').toLowerCase(),
        ),
      ),
    ),
    defaultValues: EMPTY_VALUES,
    mode: 'onTouched',
  });

  const formRef = useRef<HTMLFormElement>(null);

  /*
   * `CustomDrawer` keeps its children mounted, so the form is never remounted:
   * it has to be loaded on each open, or the previous recall's values would
   * still be sitting in the fields.
   */
  // Activity is an appointment type, stored by name (see `RecallType.activity`).
  // Fetched only once the drawer opens; an existing recall whose type has since
  // been renamed or deactivated still shows its saved value.
  const typesQuery = useSettingsAvailabilityAppointmentTypesList(
    { page_size: 200 },
    { query: { enabled: open, staleTime: 5 * 60 * 1000 } },
  );
  const activityOptions = useMemo(() => {
    const names = (typesQuery.data?.data.results ?? [])
      .filter((row) => row.is_active !== false)
      .map((row) => row.name);
    const saved = initialValues?.activity;
    if (saved && !names.includes(saved)) names.unshift(saved);
    return names.map((name) => ({ value: name, label: name }));
  }, [typesQuery.data, initialValues?.activity]);

  useEffect(() => {
    if (!open) return;

    reset(initialValues ?? EMPTY_VALUES);

    // One frame's delay: the drawer's own focus management runs as it opens and
    // would otherwise pull focus straight back off the field.
    const frame = requestAnimationFrame(() => {
      formRef.current?.querySelector<HTMLInputElement>('input[name="name"]')?.focus();
    });
    return () => cancelAnimationFrame(frame);
  }, [open, initialValues, reset]);

  const closeAndReset = () => {
    reset(initialValues ?? EMPTY_VALUES);
    onClose();
  };


  const submit = handleSubmit((values) => {
    onSubmit(values);
    closeAndReset();
  });

  return (
    <CustomDrawer
      open={open}
      title={isEditing ? 'Edit Recall Type' : 'Add Recall Type'}
      onClose={closeAndReset}
      drawerWidth={{ xs: '100vw', sm: '460px', md: '520px' }}
    >
      <Box
        component="form"
        ref={formRef}
        onSubmit={submit}
        noValidate
        sx={{ display: 'flex', flexDirection: 'column', minHeight: '100%', pb: 2 }}
      >
        <Box sx={{ flex: 1 }}>
          <Box sx={{ mb: 2.5 }}>
            <CustomLabel label="Name" isRequired />
            <RHFInput<AddRecallTypeValues>
              name="name"
              control={control}
              placeholder="Enter Name"
              bgWhite
              maxLength={RECALL_NAME_MAX_LENGTH}
              autoComplete="off"
            />
          </Box>

          <Box sx={{ mb: 2.5 }}>
            <CustomLabel label="Description" />
            <RHFInput<AddRecallTypeValues>
              name="description"
              control={control}
              placeholder="Enter Description"
              bgWhite
              autoComplete="off"
            />
          </Box>

          <Box sx={{ mb: 2.5 }}>
            <CustomLabel label="Activity" isRequired />
            <RHFSelect<AddRecallTypeValues> enableDeselect={false}
              name="activity"
              control={control}
              placeholder="Select"
              items={activityOptions}
              bgWhite
            />
          </Box>

          {/* One value in two controls, so they share a row. */}
          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' },
              columnGap: 2,
              rowGap: 2.5,
            }}
          >
            <Box>
              <CustomLabel label="Timeframe" isRequired />
              <RHFInput<AddRecallTypeValues>
                name="timeframe"
                control={control}
                placeholder="1"
                bgWhite
                // Digits only at the field, so the whole-number rule is
                // enforced before it can be broken rather than after.
                isNumeric
                maxLength={3}
                autoComplete="off"
              />
            </Box>

            <Box>
              <CustomLabel label="Unit" isRequired />
              <RHFSelect<AddRecallTypeValues> enableDeselect={false}
                name="unit"
                control={control}
                placeholder="Select"
                items={RECALL_UNIT_OPTIONS}
                bgWhite
              />
            </Box>
          </Box>
        </Box>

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
              <CustomButton variant="outline" onClick={closeAndReset} disabled={isSaving}>
                Cancel
              </CustomButton>
              <CustomButton type="submit" form={formId} loading={isSaving}>
                {isEditing ? 'Save' : 'Add'}
              </CustomButton>
            </Box>
          )}
        </DialogFooter>
      </Box>
    </CustomDrawer>

  );
}
