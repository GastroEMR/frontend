import { Box, Typography } from '@mui/material';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { CustomButton, CustomDialog } from '../../../../components/common';
import { RHFInput, RHFTextArea } from '../../../../components/common/rhf-wrappers';
import { useServerSubmit } from '../../hooks/use-server-submit';
import type { MedicationRow } from '../../types';
import FormField from '../patient-add-components/form-field';
import { medicationFormSchema, type MedicationFormValues } from './medication-form-schema';
import { formGridTwoSx, vitalsDialogBodySx, vitalsDialogErrorSx, vitalsDialogFooterSx, vitalsDialogFormSx } from './patient-chart-styles';

const wide = { gridColumn: '1 / -1' };

/** Add or edit one medication typed on the chart: what, how much, which route, how often. */
export default function MedicationFormDialog({
  initial,
  saving,
  onCancel,
  onSave,
}: {
  initial?: MedicationRow;
  saving: boolean;
  onCancel: () => void;
  /** Rejects with the API error, which lands under the field it names. */
  onSave: (values: MedicationFormValues) => Promise<unknown>;
}) {
  const { control, handleSubmit, setError, formState: { isDirty } } = useForm<MedicationFormValues>({
    resolver: zodResolver(medicationFormSchema),
    defaultValues: initial
      ? { name: initial.name, dose: initial.dose, route: initial.route, frequency: initial.frequency, note: initial.note }
      : { name: '', dose: '', route: '', frequency: '', note: '' },
    mode: 'onTouched',
  });
  const { submit, submitError } = useServerSubmit(handleSubmit, setError, onSave, {}, 'Could not save the medication.');

  return (
    <CustomDialog title={initial ? 'Edit Medication' : 'Add Medication'} open onClose={onCancel} width="40rem" overFlow="hidden">
      <Box component="form" onSubmit={submit} noValidate sx={vitalsDialogFormSx}>
        <Box sx={vitalsDialogBodySx}>
          <Box sx={formGridTwoSx}>
            <FormField label="Medication" required sx={wide}>
              <RHFInput<MedicationFormValues> name="name" control={control} placeholder="e.g., Omeprazole" />
            </FormField>
            <FormField label="Dose">
              <RHFInput<MedicationFormValues> name="dose" control={control} placeholder="e.g., 20 mg" />
            </FormField>
            <FormField label="Route">
              <RHFInput<MedicationFormValues> name="route" control={control} placeholder="e.g., Oral" />
            </FormField>
            <FormField label="Frequency" sx={wide}>
              <RHFInput<MedicationFormValues> name="frequency" control={control} placeholder="e.g., Once daily" />
            </FormField>
            <FormField label="Note" sx={wide}>
              <RHFTextArea<MedicationFormValues> name="note" control={control} placeholder="Add a note (optional)" minRow={3} />
            </FormField>
          </Box>
        </Box>
        <Box sx={vitalsDialogFooterSx}>
          {submitError && (
            <Typography role="alert" sx={vitalsDialogErrorSx}>
              {submitError}
            </Typography>
          )}
          <CustomButton variant="outline" size="md" onClick={onCancel} disabled={saving}>
            Cancel
          </CustomButton>
          <CustomButton size="md" type="submit" loading={saving} disabled={!!initial && !isDirty}>
            {initial ? 'Save Changes' : 'Add Medication'}
          </CustomButton>
        </Box>
      </Box>
    </CustomDialog>
  );
}
