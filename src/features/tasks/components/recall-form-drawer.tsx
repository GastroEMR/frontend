import { useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Box } from '@mui/material';
import { CustomAutoComplete, CustomDrawer, CustomLabel, CustomSelect, DrawerFormFooter, LookupDeniedHint, type AutoCompleteOption } from '../../../components/common';
import { RHFDatePicker, RHFSelect, RHFTextArea } from '../../../components/common/rhf-wrappers';
import { getApiErrorMessage } from '../../../api/error-message';
import { useDebouncedValue } from '../../../hooks/use-debounced-value';
import { applyServerFieldErrors } from '../../../lib/form-errors';
import { useSettingsMasterRecallTypesList } from '../../../sdk/settings-master-recall-types';
import { useLocationOptions, usePatientSearch, useProviderOptions } from '../../schedule/data/use-schedule-options';
import { patientName, recallInterval } from '../constants/tasks-constants';
import { defaultDueDate } from '../hooks/tasks-use-recalls';
import type { Recall } from '../types';
import { EMPTY_RECALL_FORM, recallFormSchema, type RecallFormValues } from './recall-form-schema';

export interface RecallFormDrawerProps {
  /** Opened from a patient's chart: the recall is for this patient, fixed. */
  patient?: AutoCompleteOption;
  open: boolean;
  onClose: () => void;
  /** The recall being edited. Absent means creating a new one. */
  editing: Recall | null;
  onSubmit: (values: RecallFormValues) => Promise<void>;
}

const FIELD_PATHS: Record<string, keyof RecallFormValues> = {
  patient: 'patient', provider: 'provider', location: 'location', recall_type: 'recallType', due_date: 'dueDate', note: 'note',
};

/**
 * Add and edit form for a recall (W9.1). Patient first; the rest wakes up
 * once one is chosen, and picking a recall type prefills the due date from
 * its interval.
 */
export default function RecallFormDrawer(props: RecallFormDrawerProps) {
  return (
    <CustomDrawer open={props.open} title={props.editing ? 'Edit Recall' : 'Add New Recall'} onClose={props.onClose} drawerWidth={{ xs: '100vw', sm: '460px', md: '520px' }}>
      {/* Mounted per opening (as the task dialog), so a new recall never inherits the last one's fields (KAN-2036). */}
      {props.open && <RecallForm {...props} />}
    </CustomDrawer>
  );
}

function RecallForm({ onClose, editing, onSubmit, patient: fixedPatient }: RecallFormDrawerProps) {
  const [patientSearch, setPatientSearch] = useState('');
  const patients = usePatientSearch(useDebouncedValue(patientSearch, 300), true);
  const providers = useProviderOptions(true);
  const locations = useLocationOptions(true);
  const types = useSettingsMasterRecallTypesList({ page_size: 200, status: 1 });
  const typeRows = types.data?.data.results ?? [];
  const [saveError, setSaveError] = useState<string | null>(null);

  const pinnedPatient = editing ? { key: editing.patient.uuid, value: `${patientName(editing.patient)} — MRN ${editing.patient.mrn}` } : fixedPatient ?? null;
  const patientOptions = pinnedPatient && !patients.options.some((o) => o.key === pinnedPatient.key) ? [pinnedPatient, ...patients.options] : patients.options;

  const { control, handleSubmit, setValue, setError, formState: { errors, isSubmitting } } = useForm<RecallFormValues>({
    resolver: zodResolver(recallFormSchema(Boolean(editing))),
    defaultValues: editing
      ? {
          patient: editing.patient.uuid,
          provider: editing.provider?.uuid ?? '',
          location: editing.location?.uuid ?? '',
          recallType: editing.recall_type.uuid,
          dueDate: editing.due_date,
          note: editing.note,
        }
      : { ...EMPTY_RECALL_FORM, patient: fixedPatient?.key ?? '' },
    mode: 'onTouched',
  });
  const patient = useWatch({ control, name: 'patient' });
  const gated = !patient;

  const submit = handleSubmit(async (values) => {
    setSaveError(null);
    try {
      await onSubmit(values);
    } catch (error) {
      if (!applyServerFieldErrors(error, setError, (field) => FIELD_PATHS[field] ?? null)) {
        setSaveError(getApiErrorMessage(error, 'Could not save this recall.'));
      }
      return;
    }
    onClose();
  });

  return (
    <Box component="form" onSubmit={submit} noValidate sx={{ display: 'flex', flexDirection: 'column', minHeight: '100%', pb: 2 }}>
      <Box sx={{ flex: 1 }}>
        <Box sx={{ mb: 2.5 }}>
          <CustomLabel label="Patient" isRequired />
          <Controller
            name="patient"
            control={control}
            render={({ field }) => (
              <CustomAutoComplete ariaLabel="Patient" options={patientOptions} value={field.value} loading={patients.loading} disabled={Boolean(editing || fixedPatient)} placeholder="Select" onChange={field.onChange} onInputChange={setPatientSearch} hasError={Boolean(errors.patient)} errorMessage={errors.patient?.message} />
            )}
          />
          {patients.denied && <LookupDeniedHint thing="patient search" />}
        </Box>

        <Box sx={{ mb: 2.5 }}>
          <CustomLabel label="Provider" isRequired />
          <RHFSelect<RecallFormValues> enableDeselect={false} name="provider" control={control} placeholder="Select" items={providers.options} isDisabled={gated} searchable bgWhite />
        </Box>

        <Box sx={{ mb: 2.5 }}>
          <CustomLabel label="Location" />
          <RHFSelect<RecallFormValues> name="location" control={control} placeholder="Select" items={locations.options} isDisabled={gated} enableDeselect bgWhite />
        </Box>

        <Box sx={{ mb: 2.5 }}>
          <CustomLabel label="Recall Type" isRequired />
          <Controller
            name="recallType"
            control={control}
            render={({ field, fieldState }) => (
              <CustomSelect enableDeselect={false}
                name="recallType"
                placeholder="Select"
                isDisabled={gated}
                searchable
                bgWhite
                items={typeRows.map((t) => ({ value: t.uuid, label: `${t.name} · ${recallInterval(t.timeframe, t.unit)}` }))}
                value={field.value}
                onChange={(e) => {
                  field.onChange(e.target.value);
                  if (!editing) setValue('dueDate', defaultDueDate(typeRows.find((t) => t.uuid === e.target.value)), { shouldValidate: true });
                }}
                hasError={Boolean(fieldState.error)}
                errorMessage={fieldState.error?.message}
              />
            )}
          />
        </Box>

        <Box sx={{ mb: 2.5 }}>
          <CustomLabel label="Due Date" isRequired />
          <RHFDatePicker<RecallFormValues> name="dueDate" control={control} disabled={gated} disablePast={!editing} bgWhite />
        </Box>

        <Box sx={{ mb: 2.5 }}>
          <CustomLabel label="Description" />
          <RHFTextArea<RecallFormValues> name="note" control={control} placeholder="Why the patient is due back" minRow={3} maxRow={6} isDisabled={gated} />
        </Box>
      </Box>

      <DrawerFormFooter error={saveError} isSaving={isSubmitting} saveLabel="Save" onCancel={onClose} sticky />
    </Box>
  );
}
