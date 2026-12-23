import { useEffect, useState } from 'react';
import { Box, Typography } from '@mui/material';
import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { CustomButton, CustomDialog, TimePickerField } from '../../../../components/common';
import { RHFDatePicker, RHFInput } from '../../../../components/common/rhf-wrappers';
import { describeApiError } from '../../../../lib/api-error';
import { applyServerFieldErrors } from '../../../../lib/form-errors';
import type { VitalRow } from '../../types';
import FormField from '../patient-add-components/form-field';
import { formGridTwoSx, vitalsDialogBodySx, vitalsDialogErrorSx, vitalsDialogFooterSx, vitalsDialogFormSx } from './patient-chart-styles';
import { bmiFrom, emptyVitalsValues, fromVitalRow, hasAnyVital, NO_VITALS, VITAL_FIELD_PATHS, vitalsFormSchema, type VitalsFormValues } from './vitals-form-schema';

const MEASURES: { value: keyof VitalsFormValues; note: keyof VitalsFormValues; label: string; unit?: string; placeholder: string; decimal?: boolean; integer?: boolean; maxLength?: number; readOnly?: boolean }[] = [
  { value: 'height', note: 'heightNote', label: 'Height', unit: 'in', placeholder: 'e.g. 68', decimal: true },
  { value: 'weight', note: 'weightNote', label: 'Weight', unit: 'lb', placeholder: 'e.g. 165', decimal: true },
  { value: 'bmi', note: 'bmiNote', label: 'BMI', unit: 'kg/m²', placeholder: 'From height and weight', decimal: true, readOnly: true },
  { value: 'bloodPressure', note: 'bloodPressureNote', label: 'Blood Pressure', unit: 'mmHg', placeholder: 'e.g. 118/76', maxLength: 7 },
  { value: 'pulse', note: 'pulseNote', label: 'Pulse', unit: 'bpm', placeholder: 'Beats per minute', integer: true },
  { value: 'temperature', note: 'temperatureNote', label: 'Temperature', unit: '°F', placeholder: 'e.g. 98.6', decimal: true },
  { value: 'respiratoryRate', note: 'respiratoryRateNote', label: 'Respiratory Rate', unit: '/min', placeholder: 'Breaths per minute', integer: true },
  { value: 'pain', note: 'painNote', label: 'Pain Score', placeholder: '0 to 10', integer: true },
];

/** Add or edit one set of vitals: when, then every stored measurement, each with a note. */
export default function VitalsFormDialog({
  initial,
  saving,
  onCancel,
  onSave,
}: {
  initial?: VitalRow;
  saving: boolean;
  onCancel: () => void;
  /** Rejects with the API error, which lands under the field it names. */
  onSave: (values: VitalsFormValues) => Promise<unknown>;
}) {
  const [submitError, setSubmitError] = useState<string | null>(null);
  const { control, handleSubmit, setError, setValue, getFieldState } = useForm<VitalsFormValues>({
    resolver: zodResolver(vitalsFormSchema),
    defaultValues: initial ? fromVitalRow(initial) : emptyVitalsValues(),
    // Range messages show while typing, not after leaving the field.
    mode: 'onChange',
  });

  // BMI is computed, never typed (KAN-1737): it follows Height and Weight, and clears when
  // either is cleared. A saved BMI is left alone until one of them is edited.
  const [height, weight] = useWatch({ control, name: ['height', 'weight'] });
  useEffect(() => {
    const bmi = bmiFrom(height, weight);
    if (bmi || getFieldState('height').isDirty || getFieldState('weight').isDirty) {
      setValue('bmi', bmi, { shouldValidate: true });
    }
  }, [height, weight, setValue, getFieldState]);

  const submit = handleSubmit(async (values) => {
    if (!hasAnyVital(values)) {
      setSubmitError(NO_VITALS);
      return;
    }
    setSubmitError(null);
    try {
      await onSave(values);
    } catch (error) {
      const allPlaced = applyServerFieldErrors(error, setError, (field) => VITAL_FIELD_PATHS[field] ?? null);
      setSubmitError(allPlaced ? null : describeApiError(error, 'Could not save the vitals.'));
    }
  });

  return (
    <CustomDialog title={initial ? 'Edit Vitals' : 'Add Vitals'} open onClose={onCancel} width="40rem" overFlow="hidden">
      <Box component="form" onSubmit={submit} noValidate sx={vitalsDialogFormSx}>
        <Box sx={vitalsDialogBodySx}>
          <Box sx={formGridTwoSx}>
            <FormField label="Date" required>
              <RHFDatePicker<VitalsFormValues> name="recordedOn" control={control} disableFuture />
            </FormField>
            <FormField label="Time">
              <Controller
                name="recordedTime"
                control={control}
                render={({ field, fieldState }) => (
                  <TimePickerField value={field.value} onChange={field.onChange} hasError={!!fieldState.error} errorMessage={fieldState.error?.message} />
                )}
              />
            </FormField>
            {MEASURES.map((measure) => (
              <Box key={measure.value} sx={{ display: 'contents' }}>
                <FormField label={measure.unit ? `${measure.label} (${measure.unit})` : measure.label}>
                  <RHFInput<VitalsFormValues>
                    name={measure.value}
                    control={control}
                    placeholder={measure.placeholder}
                    isDecimal={measure.decimal}
                    isNumeric={measure.integer}
                    maxLength={measure.maxLength}
                    disableField={measure.readOnly}
                  />
                </FormField>
                <FormField label={`${measure.label} Note`}>
                  <RHFInput<VitalsFormValues> name={measure.note} control={control} placeholder="Add a note (optional)" maxLength={500} />
                </FormField>
              </Box>
            ))}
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
            {initial ? 'Save Changes' : 'Add Vital'}
          </CustomButton>
        </Box>
      </Box>
    </CustomDialog>
  );
}
