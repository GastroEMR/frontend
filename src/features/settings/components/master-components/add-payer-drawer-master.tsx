import { useEffect, useRef } from 'react';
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
import SettingsStateSelect from '../settings-state-select';
import { PAYER_TYPE_OPTIONS } from '../../constants/master-constants/master-constants';
import {
  buildAddPayerSchema,
  PAYER_ID_MAX_LENGTH,
  PAYER_NAME_MAX_LENGTH,
  type AddPayerValues,
} from './add-payer-schema-master';

export type { AddPayerValues };

export interface AddPayerDrawerProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (values: AddPayerValues) => void;
  /** The parent's create/update request is in flight: lock the footer. */
  isSaving?: boolean;
  /**
   * Values to open with. Present means editing an existing payer: the drawer
   * relabels itself and prefills. Absent means creating.
   */
  initialValues?: AddPayerValues | null;
}

const EMPTY_VALUES: AddPayerValues = { name: '', payerId: '', type: '', addressLine1: '', addressLine2: '', city: '', state: '', zip: '' };

/**
 * Create and edit form for the Payer master list, in a right-hand drawer.
 *
 * Matches the other master forms: same validation stack, no discard guard,
 * same pinned footer, so the four Master create flows behave identically.
 */
export default function AddPayerDrawerMaster({
  open,
  onClose,
  onSubmit,
  isSaving = false,
  initialValues = null,
}: AddPayerDrawerProps) {
  const isEditing = initialValues !== null;

  const {
    control,
    handleSubmit,
    reset,
  } = useForm<AddPayerValues>({
    resolver: zodResolver(buildAddPayerSchema()),
    defaultValues: EMPTY_VALUES,
    // Re-validate as the user fixes a field, so a corrected id clears its error
    // without waiting for another submit.
    mode: 'onTouched',
  });

  const formRef = useRef<HTMLFormElement>(null);

  /*
   * `CustomDrawer` keeps its children mounted, so the form is never remounted:
   * it has to be loaded on each open, or the previous payer's values would still
   * be sitting in the fields. Focus follows for the same reason — `autoFocus`
   * fires once at mount and never again.
   */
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

  /** The single exit path — every close runs through here. */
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
      title={isEditing ? 'Edit Payer' : 'Add Payer'}
      onClose={closeAndReset}
      drawerWidth={{ xs: '100vw', sm: '440px', md: '480px' }}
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
            <CustomLabel label="Payer Name" isRequired />
            <RHFInput<AddPayerValues>
              name="name"
              control={control}
              placeholder="Enter Payer Name"
              bgWhite
              maxLength={PAYER_NAME_MAX_LENGTH}
              autoComplete="off"
            />
          </Box>

          <Box sx={{ mb: 2.5 }}>
            <CustomLabel label="Payer ID" isRequired />
            <RHFInput<AddPayerValues>
              name="payerId"
              control={control}
              placeholder="Enter Payer ID"
              bgWhite
              maxLength={PAYER_ID_MAX_LENGTH}
              autoComplete="off"
            />
          </Box>

          <Box sx={{ mb: 2.5 }}>
            <CustomLabel label="Payer Type" isRequired />
            <RHFSelect<AddPayerValues> enableDeselect={false}
              name="type"
              control={control}
              placeholder="Select"
              items={PAYER_TYPE_OPTIONS}
              bgWhite
            />
          </Box>

          {/* Printed in the CMS-1500 carrier block, where a paper claim is mailed. */}
          <Box sx={{ mb: 2.5 }}>
            <CustomLabel label="Claims Address Line 1" />
            <RHFInput<AddPayerValues> name="addressLine1" control={control} placeholder="Street Address" bgWhite autoComplete="off" />
          </Box>
          <Box sx={{ mb: 2.5 }}>
            <CustomLabel label="Claims Address Line 2" />
            <RHFInput<AddPayerValues> name="addressLine2" control={control} placeholder="Suite, PO Box, etc." bgWhite autoComplete="off" />
          </Box>
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '2fr 1fr 1fr' }, columnGap: 2, rowGap: 2.5 }}>
            <Box>
              <CustomLabel label="City" />
              <RHFInput<AddPayerValues> name="city" control={control} placeholder="City" bgWhite autoComplete="off" />
            </Box>
            <Box>
              <CustomLabel label="State" />
              <SettingsStateSelect<AddPayerValues> name="state" control={control} />
            </Box>
            <Box>
              <CustomLabel label="ZIP" />
              <RHFInput<AddPayerValues> name="zip" control={control} placeholder="ZIP" bgWhite zipCode autoComplete="off" />
            </Box>
          </Box>
        </Box>

        {/* Pinned to the bottom of the drawer so the actions stay reachable
            without scrolling once more fields are added to this form. */}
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
