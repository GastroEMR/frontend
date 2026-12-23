import { useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Box, Typography } from '@mui/material';
import {
  CustomAutoComplete,
  type AutoCompleteOption,
  CustomButton,
  CustomDialog,
  CustomLabel,
  CustomMultiSelect,
  LookupDeniedHint,
} from '../../../components/common';
import { RHFDatePicker, RHFInput, RHFSelect, RHFTextArea } from '../../../components/common/rhf-wrappers';
import { getApiErrorMessage } from '../../../api/error-message';
import { useDebouncedValue } from '../../../hooks/use-debounced-value';
import { applyServerFieldErrors } from '../../../lib/form-errors';
import { errorStyle } from '../../../components/common/custom-input/custom-input-styles';
import { palette } from '../../../theme/palette';
import { usePatientSearch } from '../../schedule/data/use-schedule-options';
import { isAutoTask, patientName, TASK_TYPE_LABELS } from '../constants/tasks-constants';
import { recipientKey, useRecipientOptions } from '../hooks/tasks-use-pickers';
import type { Task } from '../types';
import { TaskPriorityPicker } from './task-priority-chip';
import { emptyTaskForm, taskEditSchema, taskFormFrom, taskFormSchema, type TaskFormValues } from './task-form-schema';

export interface TaskFormDialogProps {
  /** Opened from a patient's chart: the task is for this patient, fixed. */
  patient?: AutoCompleteOption;
  open: boolean;
  onClose: () => void;
  /** The task being edited. Absent means sending a new one. */
  editing: Task | null;
  /** Rejects if the API refuses it, which keeps the dialog open with the reason. */
  onSubmit: (values: TaskFormValues) => Promise<void>;
}

const TYPE_ITEMS = (Object.keys(TASK_TYPE_LABELS) as (keyof typeof TASK_TYPE_LABELS)[]).map((value) => ({ value, label: TASK_TYPE_LABELS[value] }));

/** API field → form path, for the server's own rejections. */
const FIELD_PATHS: Record<string, keyof TaskFormValues> = {
  recipients: 'recipients', subject: 'subject', message: 'message', task_type: 'taskType',
  priority: 'priority', patient: 'patient', start_date: 'startDate', due_date: 'dueDate',
};

const errorTextSx = { ...errorStyle, fontSize: '12px', lineHeight: '1.2', letterSpacing: 'normal', fontWeight: 400 };

/**
 * Add and edit form for a task, as a modal (the medication dialog's shape).
 * Recipients are only asked for on a new task — sending to three people makes
 * three rows, and an existing row already has its recipient.
 */
export default function TaskFormDialog(props: TaskFormDialogProps) {
  return (
    <CustomDialog open={props.open} onClose={props.onClose} title={props.editing ? 'Edit Task' : 'Add Task'} width={{ xs: 'calc(100vw - 32px)', sm: 600 }}>
      {/* Mounted per opening, so a fresh task never inherits the last one's fields. */}
      {props.open && <TaskForm {...props} />}
    </CustomDialog>
  );
}

function TaskForm({ onClose, editing, onSubmit, patient }: TaskFormDialogProps) {
  const fixedFacts = Boolean(editing && isAutoTask(editing));
  const { options: recipientOptions, me } = useRecipientOptions(!editing);
  const [patientSearch, setPatientSearch] = useState('');
  const patients = usePatientSearch(useDebouncedValue(patientSearch, 300));
  const [saveError, setSaveError] = useState<string | null>(null);

  const pinnedPatient = editing?.patient
    ? { key: editing.patient.uuid, value: `${patientName(editing.patient)} — MRN ${editing.patient.mrn}` }
    : patient ?? null;
  const patientOptions = pinnedPatient && !patients.options.some((o) => o.key === pinnedPatient.key)
    ? [pinnedPatient, ...patients.options]
    : patients.options;

  const { control, handleSubmit, setError, setValue, getValues, formState: { isSubmitting } } = useForm<TaskFormValues>({
    // `isSubmitting` turns on the moment Send is pressed — before validation —
    // so the button is disabled before a second click can send a second task.
    resolver: zodResolver(editing ? taskEditSchema : taskFormSchema),
    defaultValues: editing ? taskFormFrom(editing) : { ...emptyTaskForm(), patient: patient?.key ?? '' },
    mode: 'onTouched',
  });
  const selected = useWatch({ control, name: 'recipients' });

  const addMe = () => {
    if (!me) return;
    const key = recipientKey(me);
    if (!getValues('recipients').includes(key)) setValue('recipients', [...getValues('recipients'), key], { shouldValidate: true });
  };

  const submit = handleSubmit(async (values) => {
    setSaveError(null);
    try {
      await onSubmit(values);
    } catch (error) {
      if (!applyServerFieldErrors(error, setError, (field) => FIELD_PATHS[field] ?? null)) {
        setSaveError(getApiErrorMessage(error, editing ? 'Could not save this task.' : 'Could not send this task.'));
      }
      return;
    }
    onClose();
  });

  const twoUp = { display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2, mb: 2 };

  const priorityField = (
    <Box>
      <CustomLabel label="Priority" isRequired />
      <Controller
        name="priority"
        control={control}
        render={({ field, fieldState }) => (
          <>
            <TaskPriorityPicker value={field.value} onChange={field.onChange} />
            {fieldState.error && <Typography sx={errorTextSx}>{fieldState.error.message}</Typography>}
          </>
        )}
      />
    </Box>
  );
  const dueField = (
    <Box>
      <CustomLabel label="Due Date" />
      <RHFDatePicker<TaskFormValues> name="dueDate" control={control} showClearIcon bgWhite />
    </Box>
  );

  return (
    <Box component="form" onSubmit={submit} noValidate>
      {!editing && (
        <Box sx={{ mb: 2 }}>
          <CustomLabel label="Recipients" isRequired />
          <Controller
            name="recipients"
            control={control}
            render={({ field, fieldState }) => (
              <Box sx={{ display: 'flex', gap: 1, alignItems: 'flex-start' }}>
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <CustomMultiSelect
                    placeholder="Select"
                    enableSearch
                    bgWhite
                    options={recipientOptions}
                    value={field.value}
                    onChange={field.onChange}
                    hasError={Boolean(fieldState.error)}
                    errorMessage={fieldState.error?.message}
                  />
                </Box>
                {me && (
                  <CustomButton variant="outline" onClick={addMe} disabled={selected.includes(recipientKey(me))}>
                    Me
                  </CustomButton>
                )}
              </Box>
            )}
          />
          {selected.length >= 2 && (
            <Typography sx={{ mt: 0.75, fontSize: 12, color: palette.text.secondary }}>
              Sends {selected.length} separate tasks — one each, so each has its own status and history.
            </Typography>
          )}
        </Box>
      )}

      {!fixedFacts && (
        <>
          <Box sx={{ mb: 2 }}>
            <CustomLabel label="Patient" isRequired />
            <Controller
              name="patient"
              control={control}
              render={({ field, fieldState }) => (
                <CustomAutoComplete
                  ariaLabel="Patient"
                  options={patientOptions}
                  value={field.value}
                  loading={patients.loading}
                  disabled={Boolean(patient)}
                  placeholder="Select"
                  onChange={field.onChange}
                  onInputChange={setPatientSearch}
                  hasError={Boolean(fieldState.error)}
                  errorMessage={fieldState.error?.message}
                />
              )}
            />
            {patients.denied && <LookupDeniedHint thing="patient search" />}
          </Box>

        </>
      )}

      <Box sx={{ mb: 2 }}>
        <CustomLabel label="Subject" isRequired />
        <RHFInput<TaskFormValues> name="subject" control={control} placeholder="Enter Subject" maxLength={200} autoComplete="off" bgWhite />
      </Box>

      <Box sx={{ mb: 2 }}>
        <CustomLabel label="Message" />
        <RHFTextArea<TaskFormValues> name="message" control={control} placeholder="Enter Message" minRow={3} maxRow={6} />
      </Box>

      {/* A system task's patient, type and start belong to the event that raised it. */}
      {fixedFacts ? (
        <Box sx={twoUp}>{priorityField}{dueField}</Box>
      ) : (
        <>
          <Box sx={twoUp}>
            <Box>
              <CustomLabel label="Type" isRequired />
              <RHFSelect<TaskFormValues> enableDeselect={false} name="taskType" control={control} placeholder="Select" items={TYPE_ITEMS} bgWhite />
            </Box>
            {priorityField}
          </Box>
          <Box sx={twoUp}>
            <Box>
              <CustomLabel label="Start Date" isRequired />
              <RHFDatePicker<TaskFormValues> name="startDate" control={control} bgWhite />
            </Box>
            {dueField}
          </Box>
        </>
      )}

      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 1.5, pt: 1 }}>
        {saveError && <Typography sx={{ ...errorTextSx, mr: 'auto' }}>{saveError}</Typography>}
        <CustomButton variant="outline" onClick={onClose} disabled={isSubmitting}>Cancel</CustomButton>
        <CustomButton type="submit" loading={isSubmitting}>{editing ? 'Save' : 'Send'}</CustomButton>
      </Box>
    </Box>
  );
}
