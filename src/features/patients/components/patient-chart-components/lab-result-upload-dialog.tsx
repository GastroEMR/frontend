import { Box, Typography } from '@mui/material';
import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm, useWatch } from 'react-hook-form';
import {
  CustomButton,
  CustomDialog,
  CustomFileUpload,
  CustomRadio,
  DOCUMENT_ACCEPT,
  DOCUMENT_MAX_BYTES,
  DOCUMENT_MAX_LABEL,
  DOCUMENT_TYPES_LABEL,
  TimePickerField,
} from '../../../../components/common';
import { RHFDatePicker, RHFSelect, RHFTextArea } from '../../../../components/common/rhf-wrappers';
import { useProviderOptions } from '../../../schedule';
import DescriptionOutlinedIcon from '@mui/icons-material/DescriptionOutlined';
import { palette } from '../../../../theme/palette';
import { useServerSubmit } from '../../hooks/use-server-submit';
import FormField from '../patient-add-components/form-field';
import { emptyLabResult, labResultFormSchema, type LabResultFormValues } from './lab-result-form-schema';
import { formGridTwoSx, vitalsDialogBodySx, vitalsDialogErrorSx, vitalsDialogFooterSx } from './patient-chart-styles';

const COPY = {
  lab: { title: 'Upload Lab Results', order: 'Associate result with existing lab order', none: 'Upload result without lab order', save: 'Save Lab Result', error: 'Could not save the lab result.' },
  order: { title: 'Upload Result', order: 'Associate result with existing order', none: 'Upload result without order', save: 'Save Result', error: 'Could not save the result.' },
};
const wide = { gridColumn: '1 / -1' };
// vitalsDialogFormSx with the whole viewport less the title and margins, not 70vh: the form fits without a scrollbar.
const formSx = { display: 'flex', flexDirection: 'column', gap: 2, pt: 0.5, maxHeight: 'calc(100vh - 10rem)' } as const;
const formGridThreeSx = { display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(3, 1fr)' }, gap: 2 };

/**
 * Upload Lab Results: the file, who reviewed it, when it was recorded and from
 * which lab — tied to an existing lab order or to none. `onSave` gets whether
 * Print & close was pressed and rejects with the API error.
 *
 * `kind="order"` is the plain Upload Result of another order (non-visit): no
 * lab, and the order is the one it was opened from.
 */
export default function LabResultUploadDialog({ kind = 'lab', orders, labs, initialOrderUuid, saving, onCancel, onSave }: {
  kind?: 'lab' | 'order';
  /** The lab orders it may be tied to. */
  orders: { value: string; label: string }[];
  /** Lab names already on the chart (the patient's preferred lab, the orders' labs). */
  labs: string[];
  /** Opened from one order: that order, preselected. */
  initialOrderUuid?: string;
  saving: boolean;
  onCancel: () => void;
  onSave: (values: LabResultFormValues, print: boolean) => Promise<unknown>;
}) {
  const copy = COPY[kind];
  const isLab = kind === 'lab';
  const canLink = isLab ? orders.length > 0 : !!initialOrderUuid;
  const modes = [{ value: 'order', label: copy.order }, { value: 'none', label: copy.none }] as const;
  const providers = useProviderOptions();
  const { control, handleSubmit, setError } = useForm<LabResultFormValues>({
    resolver: zodResolver(labResultFormSchema),
    defaultValues: { ...emptyLabResult(initialOrderUuid ?? '', labs[0] ?? ''), mode: canLink ? 'order' : 'none' },
    mode: 'onTouched',
  });
  const paths = { lab_order: 'labOrderUuid', reviewer: 'reviewerUuid', recorded_on: 'recordedDate', recorded_time: 'recordedTime', lab_name: 'labName' } as const;
  const save = useServerSubmit(handleSubmit, setError, (values) => onSave(values, false), paths, copy.error);
  const saveAndPrint = useServerSubmit(handleSubmit, setError, (values) => onSave(values, true), paths, copy.error);
  const mode = useWatch({ control, name: 'mode' });
  const submitError = save.submitError ?? saveAndPrint.submitError;

  return (
    <CustomDialog title={copy.title} open onClose={onCancel} width={isLab ? '40rem' : '44rem'} overFlow="hidden">
      <Box component="form" onSubmit={save.submit} noValidate sx={formSx}>
        {/* Compact enough to fit, so it never scrolls. */}
        <Box sx={{ ...vitalsDialogBodySx, overflowY: 'visible' }}>
          {!isLab && <Typography variant="body2" sx={{ fontWeight: 500 }}>Upload Option</Typography>}
          <Controller
            name="mode"
            control={control}
            render={({ field }) => (
              <Box
                role="radiogroup"
                aria-label="Result type"
                sx={isLab ? { display: 'flex', flexDirection: 'column', gap: 0.5, mb: 2 } : { display: 'flex', flexWrap: 'wrap', columnGap: 3, mb: 2 }}
              >
                {modes.map((option) => (
                  <CustomRadio
                    key={option.value}
                    name="mode"
                    value={option.value}
                    label={option.label}
                    checked={field.value === option.value}
                    disabled={option.value === 'order' && !canLink}
                    onChange={() => field.onChange(option.value)}
                  />
                ))}
              </Box>
            )}
          />
          <Box sx={isLab ? formGridTwoSx : formGridThreeSx}>
            <FormField label="Reviewer">
              <RHFSelect<LabResultFormValues> name="reviewerUuid" control={control} placeholder="Select" items={providers.options} />
            </FormField>
            {isLab && <Box sx={{ display: { xs: 'none', md: 'block' } }} />}
            <FormField label="Recorded Date" required>
              <RHFDatePicker<LabResultFormValues> name="recordedDate" control={control} disableFuture />
            </FormField>
            <FormField label="Recorded Time" required>
              <Controller
                name="recordedTime"
                control={control}
                render={({ field, fieldState }) => (
                  <TimePickerField value={field.value} onChange={field.onChange} hasError={!!fieldState.error} errorMessage={fieldState.error?.message} />
                )}
              />
            </FormField>
            {isLab && (
              <FormField label="Lab Name" sx={mode === 'order' ? undefined : wide}>
                <RHFSelect<LabResultFormValues> name="labName" control={control} placeholder="Select" items={labs.map((lab) => ({ value: lab, label: lab }))} />
              </FormField>
            )}
            {isLab && mode === 'order' && (
              <FormField label="Existing Lab Order" required>
                <RHFSelect<LabResultFormValues> enableDeselect={false} name="labOrderUuid" control={control} placeholder="Select" items={orders} />
              </FormField>
            )}
            <FormField label="Result File" required sx={wide}>
              <Controller
                name="file"
                control={control}
                render={({ field, fieldState }) => (
                  <CustomFileUpload
                    type="drag-drop"
                    size="sm"
                    icon={<DescriptionOutlinedIcon sx={{ fontSize: 22, color: palette.neutral['60'] }} />}
                    accept={DOCUMENT_ACCEPT}
                    multiple={false}
                    maxFiles={1}
                    maxFileSize={DOCUMENT_MAX_BYTES}
                    files={field.value ? [field.value] : []}
                    onFilesChange={(files) => field.onChange(files[0] ?? null)}
                    placeholder="Drop your document here, or click to browse"
                    helperText={`${DOCUMENT_TYPES_LABEL}, up to ${DOCUMENT_MAX_LABEL}.`}
                    hasError={!!fieldState.error}
                    errorMessage={fieldState.error?.message}
                  />
                )}
              />
            </FormField>
            <FormField label="Note" sx={wide}>
              <RHFTextArea<LabResultFormValues> name="note" control={control} placeholder="Enter note..." minRow={2} />
            </FormField>
          </Box>
          {submitError && (
            <Typography role="alert" sx={vitalsDialogErrorSx}>
              {submitError}
            </Typography>
          )}
        </Box>
        <Box sx={vitalsDialogFooterSx}>
          <CustomButton variant="outline" size="md" disabled={saving} onClick={() => void saveAndPrint.submit()}>
            Print &amp; close
          </CustomButton>
          <CustomButton size="md" type="submit" loading={saving}>
            {copy.save}
          </CustomButton>
        </Box>
      </Box>
    </CustomDialog>
  );
}
