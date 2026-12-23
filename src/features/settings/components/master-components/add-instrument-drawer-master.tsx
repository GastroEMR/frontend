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
import { RHFDatePicker, RHFInput } from '../../../../components/common/rhf-wrappers';
import { palette } from '../../../../theme/palette';
import {
  buildAddInstrumentSchema,
  INSTRUMENT_NAME_MAX_LENGTH,
  SERIAL_NUMBER_MAX_LENGTH,
  type AddInstrumentValues,
} from './add-instrument-schema-master';

export type { AddInstrumentValues };

export interface AddInstrumentDrawerProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (values: AddInstrumentValues) => void;
  /** The parent's create/update request is in flight: lock the footer. */
  isSaving?: boolean;
  /** Serial numbers already on the list, so a duplicate is caught in the form. */
  existingSerials: string[];
  /** Values to open with. Present means editing; absent means creating. */
  initialValues?: AddInstrumentValues | null;
}

const EMPTY_VALUES: AddInstrumentValues = {
  name: '',
  dateInService: '',
  serialNumber: '',
  manufacturer: '',
  model: '',
};

/**
 * Create and edit form for the Instrument master list, in a right-hand drawer.
 *
 * Two fields per row where they pair naturally (name with its in-service date,
 * serial with its manufacturer), which keeps the form to one screen without
 * scrolling.
 */
export default function AddInstrumentDrawerMaster({
  open,
  onClose,
  onSubmit,
  isSaving = false,
  existingSerials,
  initialValues = null,
}: AddInstrumentDrawerProps) {
  const isEditing = initialValues !== null;

  const {
    control,
    handleSubmit,
    reset,
  } = useForm<AddInstrumentValues>({
    /*
     * The instrument being edited is excluded from the duplicate check —
     * otherwise saving a row without touching its serial would reject it
     * against itself.
     */
    resolver: zodResolver(
      buildAddInstrumentSchema(
        existingSerials.filter(
          (serial) =>
            serial.toLowerCase() !== (initialValues?.serialNumber ?? '').toLowerCase(),
        ),
      ),
    ),
    defaultValues: EMPTY_VALUES,
    mode: 'onTouched',
  });

  const formRef = useRef<HTMLFormElement>(null);

  /*
   * `CustomDrawer` keeps its children mounted, so the form is never remounted:
   * it has to be loaded on each open, or the previous instrument's values would
   * still be sitting in the fields. Focus follows for the same reason.
   */
  useEffect(() => {
    if (!open) return;

    reset(initialValues ?? EMPTY_VALUES);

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
      title={isEditing ? 'Edit Instrument' : 'Add Instrument'}
      onClose={closeAndReset}
      drawerWidth={{ xs: '100vw', sm: '520px', md: '560px' }}
    >
      <Box
        component="form"
        ref={formRef}
        onSubmit={submit}
        noValidate
        sx={{ display: 'flex', flexDirection: 'column', minHeight: '100%', pb: 2 }}
      >
        <Box sx={{ flex: 1 }}>

          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' },
              columnGap: 2,
              rowGap: 2.5,
            }}
          >
            <Box>
              <CustomLabel label="Name" isRequired />
              <RHFInput<AddInstrumentValues>
                name="name"
                control={control}
                placeholder="Instrument name"
                bgWhite
                maxLength={INSTRUMENT_NAME_MAX_LENGTH}
                autoComplete="off"
              />
            </Box>

            <Box>
              <CustomLabel label="Date in Service" />
              <RHFDatePicker<AddInstrumentValues> name="dateInService" control={control} />
            </Box>

            <Box>
              <CustomLabel label="Serial Number" isRequired />
              <RHFInput<AddInstrumentValues>
                name="serialNumber"
                control={control}
                placeholder="Serial number"
                bgWhite
                maxLength={SERIAL_NUMBER_MAX_LENGTH}
                autoComplete="off"
              />
            </Box>

            <Box>
              <CustomLabel label="Manufacturer" />
              <RHFInput<AddInstrumentValues>
                name="manufacturer"
                control={control}
                placeholder="Manufacturer"
                bgWhite
                autoComplete="off"
              />
            </Box>

            {/* Model spans the full width — the design gives it a row of
                its own. */}
            <Box sx={{ gridColumn: { sm: '1 / -1' } }}>
              <CustomLabel label="Model" />
              <RHFInput<AddInstrumentValues>
                name="model"
                control={control}
                placeholder="Model"
                bgWhite
                autoComplete="off"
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
