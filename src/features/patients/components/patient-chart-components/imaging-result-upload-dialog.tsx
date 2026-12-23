import { Box, Typography } from '@mui/material';
import DescriptionOutlinedIcon from '@mui/icons-material/DescriptionOutlined';
import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm } from 'react-hook-form';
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
import { RHFDatePicker, RHFInput, RHFSelect, RHFTextArea } from '../../../../components/common/rhf-wrappers';
import { useProviderOptions } from '../../../schedule';
import { toItems } from '../../constants/patient-chart-constants';
import { IMAGING_MODALITIES } from '../../data/orders-mock';
import type { ImagingOrder } from '../../hooks/use-patient-imaging-orders';
import { useServerSubmit } from '../../hooks/use-server-submit';
import FormField from '../patient-add-components/form-field';
import { emptyImagingResult, imagingResultFormSchema, type ImagingResultFormValues } from './imaging-result-form-schema';
import { vitalsDialogBodySx, vitalsDialogErrorSx, vitalsDialogFooterSx, vitalsDialogFormSx } from './patient-chart-styles';

const MODES = [
  { value: 'order', label: 'Associate result with existing order' },
  { value: 'none', label: 'Upload result without order' },
] as const;
const MODALITY_ITEMS = toItems(IMAGING_MODALITIES);
// Six tracks: thirds for Reviewer / Date / Time, halves for Type / Name.
const gridSx = { display: 'grid', gridTemplateColumns: { xs: '1fr', md: 'repeat(6, 1fr)' }, columnGap: 2, rowGap: 2 };
const third = { gridColumn: { md: 'span 2' } };
const half = { gridColumn: { md: 'span 3' } };
const wide = { gridColumn: '1 / -1' };

/**
 * Upload Imaging Results: the file, who reviewed it and when, and the study —
 * tied to the order it was opened from or to none. `onSave` gets whether
 * Print & close was pressed and rejects with the API error.
 */
export default function ImagingResultUploadDialog({ order, saving, onCancel, onSave }: {
  /** The order it was opened from; without one only "without order" is possible. */
  order?: ImagingOrder;
  saving: boolean;
  onCancel: () => void;
  onSave: (values: ImagingResultFormValues, print: boolean) => Promise<unknown>;
}) {
  const providers = useProviderOptions();
  const { control, handleSubmit, setError } = useForm<ImagingResultFormValues>({
    resolver: zodResolver(imagingResultFormSchema),
    defaultValues: emptyImagingResult(order),
    mode: 'onTouched',
  });
  const paths = { modality: 'modality', body_part: 'bodyPart', provider: 'reviewerUuid', notes: 'note', name: 'file' } as const;
  const save = useServerSubmit(handleSubmit, setError, (values) => onSave(values, false), paths, 'Could not save the imaging result.');
  const saveAndPrint = useServerSubmit(handleSubmit, setError, (values) => onSave(values, true), paths, 'Could not save the imaging result.');
  const submitError = save.submitError ?? saveAndPrint.submitError;

  return (
    // No 70vh cap and no scroll anywhere: the compact form shows at once.
    <CustomDialog title="Upload Imaging Results" open onClose={onCancel} width="44rem" overFlow="hidden">
      <Box component="form" onSubmit={save.submit} noValidate sx={{ ...(vitalsDialogFormSx as object), maxHeight: 'none' }}>
        <Box sx={{ ...(vitalsDialogBodySx as object), overflowY: 'visible' }}>
          <Typography variant="body2" sx={{ fontWeight: 500 }}>Upload Option</Typography>
          <Controller
            name="mode"
            control={control}
            render={({ field }) => (
              <Box role="radiogroup" aria-label="Upload option" sx={{ display: 'flex', flexWrap: 'wrap', columnGap: 3, mb: 1.5 }}>
                {MODES.map((option) => (
                  <CustomRadio
                    key={option.value}
                    name="mode"
                    value={option.value}
                    label={option.label}
                    checked={field.value === option.value}
                    disabled={option.value === 'order' && !order}
                    onChange={() => field.onChange(option.value)}
                  />
                ))}
              </Box>
            )}
          />
          <Box sx={gridSx}>
            <FormField label="Reviewer" sx={third}>
              <RHFSelect<ImagingResultFormValues> name="reviewerUuid" control={control} placeholder="Select" items={providers.options} />
            </FormField>
            <FormField label="Recorded Date" sx={third}>
              <RHFDatePicker<ImagingResultFormValues> name="recordedDate" control={control} disableFuture />
            </FormField>
            <FormField label="Recorded Time" sx={third}>
              <Controller
                name="recordedTime"
                control={control}
                render={({ field, fieldState }) => (
                  <TimePickerField value={field.value} onChange={field.onChange} hasError={!!fieldState.error} errorMessage={fieldState.error?.message} />
                )}
              />
            </FormField>
            <FormField label="Imaging Type" required sx={half}>
              <RHFSelect<ImagingResultFormValues> enableDeselect={false} name="modality" control={control} placeholder="Select" items={MODALITY_ITEMS} />
            </FormField>
            <FormField label="Imaging Name" required sx={half}>
              <RHFInput<ImagingResultFormValues> name="bodyPart" control={control} placeholder="e.g. Abdomen and Pelvis" />
            </FormField>
            <FormField label="Result File" required sx={wide}>
              <Controller
                name="file"
                control={control}
                render={({ field, fieldState }) => (
                  <CustomFileUpload
                    type="drag-drop"
                    // The compact drop zone of the design; once a file is picked it shrinks to a
                    // one-line strip so the file row fits and the buttons are not clipped.
                    size={field.value ? 'sm' : 'md'}
                    icon={<DescriptionOutlinedIcon sx={{ fontSize: 24, color: 'text.secondary' }} />}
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
              <RHFTextArea<ImagingResultFormValues> name="note" control={control} placeholder="Enter note..." minRow={3} />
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
            Save Result
          </CustomButton>
        </Box>
      </Box>
    </CustomDialog>
  );
}
