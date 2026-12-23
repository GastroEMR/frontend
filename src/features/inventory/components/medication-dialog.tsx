import { useEffect } from 'react';
import { Box } from '@mui/material';
import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm } from 'react-hook-form';
import { CustomButton, CustomDialog, CustomLabel, CustomSelect } from '../../../components/common';
import { RHFInput, RHFSelect } from '../../../components/common/rhf-wrappers';
import { SettingsToneChip } from '../../settings';
import { MEDICATION_UNIT_OPTIONS } from '../constants/inventory-constants';
import type { Medication } from '../types';
import { medicationSchema, type MedicationFormValues } from './medication-schema';

export interface MedicationDialogProps {
  open: boolean;
  onClose: () => void;
  /** The drug being edited. Absent means adding a new one. */
  editing: Medication | null;
  /** Resolves when saved; rejects with the API error, which keeps the dialog open. */
  onSubmit: (values: MedicationFormValues) => Promise<void>;
  /** What the Status select calls a switched-off drug. A patient's Orders line says "Discontinued". */
  inactiveLabel?: string;
}

const EMPTY_VALUES: MedicationFormValues = {
  name: '',
  strength: '',
  unit: '',
  category: '',
  isActive: true,
};

const valuesFrom = (row: Medication): MedicationFormValues => ({
  name: row.name,
  strength: row.strength === null ? '' : String(Number(row.strength)),
  unit: row.unit,
  category: row.category,
  isActive: row.isActive,
});

const statusItems = (inactive: string) => [
  { value: 'active', label: 'Active', child: <SettingsToneChip label="Active" tone="positive" /> },
  { value: 'inactive', label: inactive, child: <SettingsToneChip label={inactive} tone="negative" /> },
];

/** Two fields across on anything wider than a phone. */
const twoUp = {
  display: 'grid',
  gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))' },
  gap: 2,
  mb: 2,
};

/**
 * Add and edit form for one medication, in a centred dialog.
 *
 * A dialog rather than a right-hand drawer: this opens from the sheet the drug
 * is being added to, and a panel sliding in from the edge reads as navigating
 * away from the count somebody is halfway through.
 *
 * There is no "on hand" field on purpose: the quantity is whatever the count
 * sheet says it is, and a box for it here would let the list disagree with the
 * document that produced it.
 */
export default function MedicationDialog({
  open,
  onClose,
  editing,
  onSubmit,
  inactiveLabel = 'Inactive',
}: MedicationDialogProps) {
  const {
    control,
    handleSubmit,
    reset,
    formState: { isSubmitting },
  } = useForm<MedicationFormValues>({
    resolver: zodResolver(medicationSchema),
    defaultValues: editing ? valuesFrom(editing) : EMPTY_VALUES,
    mode: 'onTouched',
  });

  // `CustomDialog` keeps this component mounted while closed, so the form
  // instance survives close/reopen. Reseed on every open: blank for Add,
  // the record for Edit — including re-editing the same drug.
  useEffect(() => {
    if (open) reset(editing ? valuesFrom(editing) : EMPTY_VALUES);
  }, [open, editing, reset]);

  // Closes only once the API has accepted the row; a rejected save (a duplicate
  // name and strength, say) leaves the dialog open with the values intact.
  const submit = handleSubmit(async (values) => {
    try {
      await onSubmit(values);
      onClose();
    } catch {
      /* the page has already shown the error */
    }
  });

  return (
    <CustomDialog
      open={open}
      onClose={onClose}
      title={editing ? 'Edit Medication' : 'Add Medication'}
      width={{ xs: 'calc(100vw - 32px)', sm: 540 }}
    >
      <Box component="form" onSubmit={submit} noValidate>
        <Box sx={{ mb: 2 }}>
          <CustomLabel label="Medication Name" isRequired />
          <RHFInput<MedicationFormValues>
            name="name"
            control={control}
            placeholder="Enter Medication Name"
            autoComplete="off"
            bgWhite
          />
        </Box>

        <Box sx={twoUp}>
          <Box>
            {/* Not a unit of the same drug: a 2 mg vial and a 10 mg vial are
                separate lines, and the strength is what tells them apart. */}
            <CustomLabel label="Strength" />
            <RHFInput<MedicationFormValues>
              name="strength"
              control={control}
              placeholder="Enter Strength"
              isDecimal
              autoComplete="off"
              bgWhite
            />
          </Box>
          <Box>
            <CustomLabel label="Unit" isRequired />
            <RHFSelect<MedicationFormValues> enableDeselect={false}
              name="unit"
              control={control}
              placeholder="Select"
              items={MEDICATION_UNIT_OPTIONS}
              bgWhite
            />
          </Box>
        </Box>

        <Box sx={{ mb: 2 }}>
          {/* Free text: the practice files a drug under whatever it calls it,
              and a list of categories is a list nobody maintains. */}
          <CustomLabel label="Category" />
          <RHFInput<MedicationFormValues>
            name="category"
            control={control}
            placeholder="Enter Category"
            autoComplete="off"
            bgWhite
          />
        </Box>

        {/* Only on edit: a drug being added is being stocked, so the switch has
            one sensible answer and asking for it is a field nobody reads. */}
        {editing ? (
          <Box sx={{ mb: 1 }}>
            <CustomLabel label="Status" />
            <Controller
              name="isActive"
              control={control}
              render={({ field }) => (
                <CustomSelect
                  name="isActive"
                  placeholder="Select"
                  value={field.value ? 'active' : 'inactive'}
                  items={statusItems(inactiveLabel)}
                  showSelectedChild
                  onChange={(event) => field.onChange(event.target.value === 'active')}
                  bgWhite
                />
              )}
            />
          </Box>
        ) : null}

        <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1.5, pt: 1 }}>
          <CustomButton variant="outline" onClick={onClose}>
            Cancel
          </CustomButton>
          <CustomButton type="submit" loading={isSubmitting}>
            {editing ? 'Save' : 'Add'}
          </CustomButton>
        </Box>
      </Box>
    </CustomDialog>
  );
}
