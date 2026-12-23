import { Box, Typography } from '@mui/material';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { CustomButton, CustomDialog } from '../../../../components/common';
import { RHFDatePicker, RHFInput, RHFSelect, RHFTextArea } from '../../../../components/common/rhf-wrappers';
import { ALLERGY_SEVERITY_TONE, ALLERGY_STATUS_TONE, ALLERGY_TYPES, toItems } from '../../constants/patient-chart-constants';
import { useServerSubmit } from '../../hooks/use-server-submit';
import type { AllergyRow } from '../../types';
import FormField from '../patient-add-components/form-field';
import { allergyFormSchema, type AllergyFormValues } from './allergy-form-schema';
import { formGridTwoSx, vitalsDialogBodySx, vitalsDialogErrorSx, vitalsDialogFooterSx, vitalsDialogFormSx } from './patient-chart-styles';

const TYPE_ITEMS = toItems(ALLERGY_TYPES);
const SEVERITY_ITEMS = toItems(Object.keys(ALLERGY_SEVERITY_TONE));
const STATUS_ITEMS = toItems(Object.keys(ALLERGY_STATUS_TONE));
const wide = { gridColumn: '1 / -1' };

/** Add or edit one allergy: the allergen (free text), what kind, how bad, and whether it still applies. */
export default function AllergyFormDialog({
  initial,
  born,
  saving,
  onCancel,
  onSave,
}: {
  initial?: AllergyRow;
  /** The patient's ISO date of birth — the earliest allowed Onset Date. */
  born: string;
  saving: boolean;
  onCancel: () => void;
  /** Rejects with the API error, which lands under the field it names. */
  onSave: (values: AllergyFormValues) => Promise<unknown>;
}) {
  const { control, handleSubmit, setError, formState: { isDirty } } = useForm<AllergyFormValues>({
    resolver: zodResolver(allergyFormSchema(born)),
    defaultValues: initial ?? { allergen: '', type: '', severity: '', reaction: '', status: 'Active', onsetDate: '', note: '' },
    mode: 'onTouched',
  });
  const { submit, submitError } = useServerSubmit(
    handleSubmit, setError, onSave,
    { allergy_type: 'type', onset_date: 'onsetDate' },
    'Could not save the allergy.',
  );

  return (
    <CustomDialog title={initial ? 'Edit Allergy' : 'Add Allergy'} open onClose={onCancel} width="40rem" overFlow="hidden">
      <Box component="form" onSubmit={submit} noValidate sx={vitalsDialogFormSx}>
        <Box sx={vitalsDialogBodySx}>
          <Box sx={formGridTwoSx}>
            <FormField label="Allergy" required sx={wide}>
              <RHFInput<AllergyFormValues> name="allergen" control={control} placeholder="e.g., Penicillin, Peanuts, Latex" />
            </FormField>
            <FormField label="Type" required>
              <RHFSelect<AllergyFormValues> name="type" control={control} placeholder="Select" items={TYPE_ITEMS} enableDeselect={false} />
            </FormField>
            <FormField label="Severity" required>
              <RHFSelect<AllergyFormValues> name="severity" control={control} placeholder="Select" items={SEVERITY_ITEMS} enableDeselect={false} />
            </FormField>
            <FormField label="Reaction">
              <RHFInput<AllergyFormValues> name="reaction" control={control} placeholder="e.g., Hives, Anaphylaxis" />
            </FormField>
            <FormField label="Status" required>
              <RHFSelect<AllergyFormValues> name="status" control={control} placeholder="Select" items={STATUS_ITEMS} enableDeselect={false} />
            </FormField>
            <FormField label="Onset Date">
              <RHFDatePicker<AllergyFormValues> name="onsetDate" control={control} disableFuture />
            </FormField>
            <FormField label="Note" sx={wide}>
              <RHFTextArea<AllergyFormValues> name="note" control={control} placeholder="Add a note (optional)" minRow={3} />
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
            {initial ? 'Save Changes' : 'Add Allergy'}
          </CustomButton>
        </Box>
      </Box>
    </CustomDialog>
  );
}
