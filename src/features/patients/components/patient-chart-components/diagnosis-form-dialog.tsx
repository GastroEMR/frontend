import { useEffect, useState } from 'react';
import { Box, Typography } from '@mui/material';
import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { CustomAutoComplete, CustomButton, CustomDialog } from '../../../../components/common';
import { RHFDatePicker, RHFSelect, RHFTextArea } from '../../../../components/common/rhf-wrappers';
import { useDebouncedValue } from '../../../../hooks/use-debounced-value';
import { useIndicationSearch } from '../../../schedule';
import { DIAGNOSIS_STATUS_TONE, DIAGNOSIS_TYPES, toItems } from '../../constants/patient-chart-constants';
import { useServerSubmit } from '../../hooks/use-server-submit';
import type { DiagnosisRow } from '../../types';
import FormField from '../patient-add-components/form-field';
import { diagnosisFormSchema, diagnosisLabel, type DiagnosisFormValues } from './diagnosis-form-schema';
import { formGridTwoSx, vitalsDialogBodySx, vitalsDialogErrorSx, vitalsDialogFooterSx, vitalsDialogFormSx } from './patient-chart-styles';

const TYPE_ITEMS = toItems(DIAGNOSIS_TYPES);
const STATUS_ITEMS = toItems(Object.keys(DIAGNOSIS_STATUS_TONE));
const wide = { gridColumn: '1 / -1' };

/** Add or edit one diagnosis: an ICD-10 code picked from the coding master (favorites first), plus its course. */
export default function DiagnosisFormDialog({
  initial,
  saving,
  onCancel,
  onSave,
}: {
  initial?: DiagnosisRow;
  saving: boolean;
  onCancel: () => void;
  /** Rejects with the API error, which lands under the field it names. */
  onSave: (values: DiagnosisFormValues) => Promise<unknown>;
}) {
  const [search, setSearch] = useState('');
  const icd = useIndicationSearch(useDebouncedValue(search, 300));
  const { control, handleSubmit, setError, setValue } = useForm<DiagnosisFormValues>({
    resolver: zodResolver(diagnosisFormSchema),
    defaultValues: initial ?? { icdUuid: '', type: '', status: 'Active', onsetDate: '', resolveDate: '', note: '' },
    mode: 'onTouched',
  });
  const status = useWatch({ control, name: 'status' });
  useEffect(() => {
    if (status !== 'Historical') setValue('resolveDate', '');
  }, [status, setValue]);
  const { submit, submitError } = useServerSubmit(
    handleSubmit, setError, onSave,
    { icd: 'icdUuid', diagnosis_type: 'type', onset_date: 'onsetDate', resolve_date: 'resolveDate' },
    'Could not save the diagnosis.',
  );

  return (
    <CustomDialog title={initial ? 'Edit Diagnosis' : 'Add Diagnosis'} open onClose={onCancel} width="40rem" overFlow="hidden">
      <Box component="form" onSubmit={submit} noValidate sx={vitalsDialogFormSx}>
        <Box sx={vitalsDialogBodySx}>
          <Box sx={formGridTwoSx}>
            <FormField label="Diagnosis" required sx={wide}>
              <Controller
                name="icdUuid"
                control={control}
                render={({ field, fieldState }) => (
                  <CustomAutoComplete
                    ariaLabel="Diagnosis"
                    options={icd.options}
                    value={field.value}
                    initialOption={initial ? { key: initial.icdUuid, value: diagnosisLabel(initial), chip: initial.code } : null}
                    loading={icd.loading}
                    placeholder="Select"
                    noOptionsText="No diagnoses match"
                    onInputChange={setSearch}
                    onLoadMore={icd.loadMore}
                    onChange={field.onChange}
                    hasError={!!fieldState.error}
                    errorMessage={fieldState.error?.message}
                  />
                )}
              />
            </FormField>
            <FormField label="Type" required>
              <RHFSelect<DiagnosisFormValues> enableDeselect={false} name="type" control={control} placeholder="Select" items={TYPE_ITEMS} />
            </FormField>
            <FormField label="Status" required>
              <RHFSelect<DiagnosisFormValues> enableDeselect={false} name="status" control={control} placeholder="Select" items={STATUS_ITEMS} />
            </FormField>
            <FormField label="Onset Date" required>
              <RHFDatePicker<DiagnosisFormValues> name="onsetDate" control={control} disableFuture />
            </FormField>
            {status === 'Historical' && (
              <FormField label="Resolve Date" required>
                {/* No minDate: the picker would answer an early date with a bare "Invalid date."; the schema names the rule (KAN-2042). */}
                <RHFDatePicker<DiagnosisFormValues> name="resolveDate" control={control} disableFuture />
              </FormField>
            )}
            <FormField label="Note" sx={wide}>
              <RHFTextArea<DiagnosisFormValues> name="note" control={control} placeholder="Add a note (optional)" minRow={3} />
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
          <CustomButton size="md" type="submit" loading={saving}>
            {initial ? 'Save Changes' : 'Add Diagnosis'}
          </CustomButton>
        </Box>
      </Box>
    </CustomDialog>
  );
}
