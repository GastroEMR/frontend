import { useState } from 'react';
import { Box, IconButton, Typography } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import dayjs from '../../../../lib/dayjs';
import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useFieldArray, useForm, useWatch, type Control, type UseFormSetValue } from 'react-hook-form';
import { CustomButton, CustomDialog, CustomLabel, CustomMultiAutoComplete, CustomSelect, TimePickerField } from '../../../../components/common';
import { RHFDatePicker, RHFInput, RHFSelect, RHFTextArea } from '../../../../components/common/rhf-wrappers';
import { useDebouncedValue } from '../../../../hooks/use-debounced-value';
import { useIndicationSearch } from '../../../schedule';
import { LAB_TEST_OPTIONS, OTHER_LAB_TEST } from '../../constants/patient-chart-constants';
import { usePatientAppointmentOptions } from '../../hooks/use-patient-appointments';
import { useServerSubmit } from '../../hooks/use-server-submit';
import type { LabOrder } from '../../types';
import FormField from '../patient-add-components/form-field';
import {
  emptyLabOrderEntry,
  fromLabOrder,
  labOrderFormSchema,
  pickLabTest,
  type LabOrderEntry,
  type LabOrderFormValues,
} from './lab-order-form-schema';
import {
  labBodySx,
  labDetailsPaneSx,
  labDialogSx,
  labDotSx,
  labEntryDeleteSx,
  labEntryHeadSx,
  labEntrySx,
  labFooterSx,
  labFormSx,
  labHintSx,
  labIcdBoxSx,
  labIcdHintSx,
  labIcdLabelSx,
  labTestsHeadSx,
  labTestsListSx,
  labTestsPaneSx,
} from './lab-order-form-styles';
import { vitalsDialogErrorSx } from './patient-chart-styles';

const TEST_ITEMS = [...LAB_TEST_OPTIONS.map((t) => ({ value: t.id, label: t.name })), { value: OTHER_LAB_TEST, label: 'Other' }];

/**
 * Place or edit a lab order: its name, one or more tests (picked from the
 * list, or typed under "Other") each with ICD codes, and the instructions and
 * when it was recorded in the left pane. `onSave` rejects with the API error.
 */
export default function LabOrderFormDialog({
  patientUuid,
  initial,
  saving,
  onCancel,
  onSave,
}: {
  patientUuid: string;
  initial?: LabOrder;
  saving: boolean;
  onCancel: () => void;
  onSave: (values: LabOrderFormValues) => Promise<unknown>;
}) {
  const appointments = usePatientAppointmentOptions(patientUuid);
  const { control, handleSubmit, setError, setValue } = useForm<LabOrderFormValues>({
    resolver: zodResolver(labOrderFormSchema),
    defaultValues: initial
      ? fromLabOrder(initial)
      : {
          name: '',
          appointmentId: '',
          entries: [emptyLabOrderEntry()],
          instructions: '',
          recordedDate: dayjs().format('YYYY-MM-DD'),
          recordedTime: dayjs().format('HH:mm'),
        },
    mode: 'onTouched',
  });
  const { submit, submitError } = useServerSubmit(
    handleSubmit, setError, onSave,
    { appointment: 'appointmentId', recorded_on: 'recordedDate', recorded_time: 'recordedTime', tests: 'entries' },
    'Could not save the lab order.',
  );
  const { fields, append, remove } = useFieldArray({ control, name: 'entries' });

  return (
    <CustomDialog title={initial ? 'Edit Lab Order' : 'Add Lab Order'} open onClose={onCancel} width="69rem" overFlow="hidden" sx={labDialogSx}>
      <Box component="form" onSubmit={submit} noValidate sx={labFormSx}>
        <Box sx={labBodySx}>
          <Box sx={labDetailsPaneSx}>
            <FormField label="Lab Order Name" required>
              <RHFInput<LabOrderFormValues> name="name" control={control} placeholder="e.g. Annual Wellness Labs" />
            </FormField>
            <FormField label="Appointment">
              <RHFSelect<LabOrderFormValues> name="appointmentId" control={control} placeholder="Select" items={appointments} />
            </FormField>
            <FormField label="Instructions" required>
              <RHFTextArea<LabOrderFormValues> name="instructions" control={control} placeholder="Enter Instructions" minRow={7} />
            </FormField>
            <FormField label="Recorded Date" required>
              <RHFDatePicker<LabOrderFormValues> name="recordedDate" control={control} disableFuture />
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
          </Box>

          <Box sx={labTestsPaneSx}>
            <Box sx={labTestsHeadSx}>
              <span>Tests ({fields.length})</span>
              <CustomButton size="sm" icon={<AddIcon sx={{ fontSize: 16 }} />} onClick={() => append(emptyLabOrderEntry())}>
                Add more
              </CustomButton>
            </Box>
            <Box sx={labTestsListSx}>
              {fields.map((field, index) => (
                <EntryCard
                  key={field.id}
                  index={index}
                  control={control}
                  setValue={setValue}
                  onRemove={fields.length > 1 ? () => remove(index) : undefined}
                />
              ))}
            </Box>
          </Box>
        </Box>

        <Box sx={labFooterSx}>
          {submitError && (
            <Typography role="alert" sx={vitalsDialogErrorSx}>
              {submitError}
            </Typography>
          )}
          <CustomButton variant="outline" size="md" onClick={onCancel} disabled={saving}>
            Cancel
          </CustomButton>
          <CustomButton size="md" type="submit" loading={saving}>
            {initial ? 'Save Changes' : 'Order'}
          </CustomButton>
        </Box>
      </Box>
    </CustomDialog>
  );
}

function EntryCard({
  index,
  control,
  setValue,
  onRemove,
}: {
  index: number;
  control: Control<LabOrderFormValues>;
  setValue: UseFormSetValue<LabOrderFormValues>;
  onRemove?: () => void;
}) {
  const entry = useWatch({ control, name: `entries.${index}` }) as LabOrderEntry;
  const other = entry.testKey === OTHER_LAB_TEST;
  const number = index + 1;
  // The ICD-10 master, active codes only, favorites first — the Diagnosis dialog's search.
  const [icdSearch, setIcdSearch] = useState('');
  const icd = useIndicationSearch(useDebouncedValue(icdSearch, 300));

  return (
    <Box sx={labEntrySx}>
      <Box sx={labEntryHeadSx}>
        <span>Test {number}</span>
        {onRemove && (
          <IconButton size="small" aria-label={`Remove test ${number}`} onClick={onRemove} sx={labEntryDeleteSx}>
            <DeleteOutlineIcon sx={{ fontSize: 20 }} />
          </IconButton>
        )}
      </Box>

      <FormField label="Test" required>
        <Controller
          name={`entries.${index}.testKey`}
          control={control}
          render={({ field, fieldState }) => (
            <CustomSelect enableDeselect={false}
              name={field.name}
              placeholder="Select"
              searchable
              items={TEST_ITEMS}
              value={field.value}
              onChange={(e) => {
                // Name / description first, then the key through the field so it re-validates and its error clears (KAN-1942).
                const next = pickLabTest(entry, e.target.value);
                setValue(`entries.${index}.testName`, next.testName);
                setValue(`entries.${index}.testDescription`, next.testDescription);
                field.onChange(next.testKey);
              }}
              hasError={!!fieldState.error}
              errorMessage={fieldState.error?.message}
            />
          )}
        />
        {entry.testKey && !other && entry.testDescription && <Typography sx={labHintSx}>{entry.testDescription}</Typography>}
      </FormField>

      {other && (
        <>
          <FormField label="Test Name" required>
            <RHFInput<LabOrderFormValues> name={`entries.${index}.testName`} control={control} placeholder="Enter test name" />
          </FormField>
          <FormField label="Test Description">
            <RHFTextArea<LabOrderFormValues> name={`entries.${index}.testDescription`} control={control} placeholder="Enter test description" minRow={2} />
          </FormField>
        </>
      )}

      <Controller
        name={`entries.${index}.icds`}
        control={control}
        render={({ field, fieldState }) => {
          const error = fieldState.error?.message;
          return (
            <Box sx={labIcdBoxSx(!!error)}>
              <Box sx={labIcdLabelSx}>
                <Box sx={labDotSx} />
                <CustomLabel label="ICD Codes" isRequired style={{ marginBottom: 0 }} />
              </Box>
              <CustomMultiAutoComplete
                ariaLabel="ICD Codes"
                placeholder="Select"
                options={icd.options}
                loading={icd.loading}
                value={field.value}
                onInputChange={setIcdSearch}
                onLoadMore={icd.loadMore}
                onChange={field.onChange}
                hasError={!!error}
              />
              {(error || field.value.length === 0) && (
                <Typography sx={labIcdHintSx(!!error)}>{error ?? 'No ICD codes selected yet (required)'}</Typography>
              )}
            </Box>
          );
        }}
      />
    </Box>
  );
}
