import type { ReactNode } from 'react';
import { Box, Typography } from '@mui/material';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm, useWatch } from 'react-hook-form';
import { CustomButton, CustomDialog } from '../../../../components/common';
import { RHFDatePicker, RHFInput, RHFSelect, RHFTextArea } from '../../../../components/common/rhf-wrappers';
import { BLANK, CONDITION_STATUS_TONE, asksDrinking, asksSmoking, toItems, SOCIAL_QUESTIONS, SURGICAL_FACILITIES, SURGICAL_PROCEDURES } from '../../constants/patient-chart-constants';
import { useServerSubmit } from '../../hooks/use-server-submit';
import FormField from '../patient-add-components/form-field';
import {
  buildMedicalHistorySchema,
  buildSocialHistorySchema,
  buildSurgicalHistorySchema,
  type MedicalHistoryValues,
  type SocialHistoryValues,
  type SurgicalHistoryValues,
} from './history-form-schemas';
import { fieldEmptySx, fieldLabelSx, fieldValueSx, formGridTwoSx, vitalsDialogBodySx, vitalsDialogErrorSx, vitalsDialogFooterSx, vitalsDialogFormSx } from './patient-chart-styles';

const STATUS_ITEMS = toItems(Object.keys(CONDITION_STATUS_TONE));
const QUESTION_ITEMS = toItems(Object.keys(SOCIAL_QUESTIONS));
const PROCEDURE_ITEMS = toItems(SURGICAL_PROCEDURES);
const FACILITY_ITEMS = toItems(SURGICAL_FACILITIES);

interface DialogProps<T> {
  initial?: T;
  /** The patient's ISO date of birth (`''` when unknown); dates before it are refused. */
  born?: string;
  saving: boolean;
  onCancel: () => void;
  /** Rejects with the API error, which lands under the field it names. */
  onSave: (values: T) => Promise<unknown>;
}

/** One dialog shell for all three tabs: title, a two-column form, Cancel / Save. */
function HistoryDialog({
  title,
  saveLabel,
  saving,
  submitError,
  onCancel,
  onSubmit,
  children,
}: {
  title: string;
  saveLabel: string;
  saving: boolean;
  submitError: string | null;
  onCancel: () => void;
  onSubmit: () => void;
  children: ReactNode;
}) {
  return (
    // Esc is Cancel — except mid-save, when Cancel is shut too.
    <CustomDialog title={title} open onClose={onCancel} width="40rem" overFlow="hidden" closeOnEscape={!saving}>
      <Box component="form" onSubmit={onSubmit} noValidate sx={vitalsDialogFormSx}>
        <Box sx={vitalsDialogBodySx}>
          <Box sx={formGridTwoSx}>{children}</Box>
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
            {saveLabel}
          </CustomButton>
        </Box>
      </Box>
    </CustomDialog>
  );
}

const wide = { gridColumn: '1 / -1' };

export function MedicalHistoryDialog({ initial, born = '', saving, onCancel, onSave }: DialogProps<MedicalHistoryValues>) {
  const { control, handleSubmit, setError } = useForm<MedicalHistoryValues>({ resolver: zodResolver(buildMedicalHistorySchema(born)), defaultValues: initial ?? { condition: '', status: '', onsetDate: '', resolvedDate: '', note: '' }, mode: 'onTouched' });
  const status = useWatch({ control, name: 'status' });
  const { submit, submitError } = useServerSubmit(handleSubmit, setError, onSave, { onset_date: 'onsetDate', resolved_date: 'resolvedDate' });
  return (
    <HistoryDialog title={initial ? 'Edit Condition' : 'Add Condition'} saveLabel={initial ? 'Save Changes' : 'Add Condition'} saving={saving} submitError={submitError} onCancel={onCancel} onSubmit={submit}>
      <FormField label="Condition" required sx={wide}>
        <RHFInput<MedicalHistoryValues> name="condition" control={control} placeholder="e.g. Hypothyroidism" maxLength={200} />
      </FormField>
      <FormField label="Status" required>
        <RHFSelect<MedicalHistoryValues> name="status" control={control} placeholder="Select" items={STATUS_ITEMS} enableDeselect={false} />
      </FormField>
      <FormField label="Onset Date">
        <RHFDatePicker<MedicalHistoryValues> name="onsetDate" control={control} disableFuture />
      </FormField>
      {status === 'Resolved' && (
        <FormField label="Resolved Date" required>
          <RHFDatePicker<MedicalHistoryValues> name="resolvedDate" control={control} disableFuture />
        </FormField>
      )}
      <FormField label="Note" sx={wide}>
        <RHFTextArea<MedicalHistoryValues> name="note" control={control} placeholder="Add a note (optional)" minRow={3} maxLength={500} />
      </FormField>
    </HistoryDialog>
  );
}

export function SurgicalHistoryDialog({ initial, born = '', saving, onCancel, onSave }: DialogProps<SurgicalHistoryValues>) {
  // A name typed under "Other" is stored as the procedure, so a name off the list reopens as "Other" + that name.
  const listed = !initial || SURGICAL_PROCEDURES.includes(initial.procedure);
  const defaultValues = initial
    ? { ...initial, procedure: listed ? initial.procedure : 'Other', otherProcedure: listed ? '' : initial.procedure }
    : { procedure: '', otherProcedure: '', date: '', surgeon: '', facility: '', note: '' };
  const { control, handleSubmit, setError } = useForm<SurgicalHistoryValues>({ resolver: zodResolver(buildSurgicalHistorySchema(born)), defaultValues, mode: 'onTouched' });
  const procedure = useWatch({ control, name: 'procedure' });
  const { submit, submitError } = useServerSubmit(
    handleSubmit, setError, onSave,
    { procedure_date: 'date' },
  );
  return (
    <HistoryDialog title={initial ? 'Edit Procedure' : 'Add Procedure'} saveLabel={initial ? 'Save Changes' : 'Add Procedure'} saving={saving} submitError={submitError} onCancel={onCancel} onSubmit={submit}>
      <FormField label="Procedure" required sx={wide}>
        <RHFSelect<SurgicalHistoryValues> name="procedure" control={control} placeholder="Select" items={PROCEDURE_ITEMS} searchable enableDeselect={false} />
      </FormField>
      {procedure === 'Other' && (
        <FormField label="Specify Procedure" required sx={wide}>
          <RHFInput<SurgicalHistoryValues> name="otherProcedure" control={control} placeholder="Enter procedure" maxLength={200} />
        </FormField>
      )}
      <FormField label="Date" required>
        <RHFDatePicker<SurgicalHistoryValues> name="date" control={control} disableFuture />
      </FormField>
      <FormField label="Surgeon">
        <RHFInput<SurgicalHistoryValues> name="surgeon" control={control} placeholder="Surgeon name" maxLength={100} />
      </FormField>
      <FormField label="Facility">
        <RHFSelect<SurgicalHistoryValues> name="facility" control={control} placeholder="Select" items={FACILITY_ITEMS} />
      </FormField>
      <FormField label="Note" sx={wide}>
        <RHFTextArea<SurgicalHistoryValues> name="note" control={control} placeholder="Add a note (optional)" minRow={3} maxLength={500} />
      </FormField>
    </HistoryDialog>
  );
}

/**
 * Record (or change) the answer to one social question. Editing keeps the
 * question fixed; recording a new answer replaces the question's current one.
 */
export function SocialHistoryDialog({ initial, born = '', saving, onCancel, onSave }: DialogProps<SocialHistoryValues>) {
  const { control, handleSubmit, setError } = useForm<SocialHistoryValues>({ resolver: zodResolver(buildSocialHistorySchema(born)), defaultValues: initial ?? { problemType: '', response: '', detail: '', packsPerDay: '', yearsSmoked: '', drinksPerWeek: '' }, mode: 'onTouched' });
  const [problemType, response] = useWatch({ control, name: ['problemType', 'response'] });
  const editing = !!initial?.response;
  const { submit, submitError } = useServerSubmit(
    handleSubmit, setError, onSave,
    { problem_type: 'problemType', packs_per_day: 'packsPerDay', years_smoked: 'yearsSmoked', drinks_per_week: 'drinksPerWeek' },
  );
  return (
    <HistoryDialog title={editing ? 'Edit Answer' : 'Record Answer'} saveLabel={editing ? 'Save Changes' : 'Record Answer'} saving={saving} submitError={submitError} onCancel={onCancel} onSubmit={submit}>
      <FormField label="Problem Type" required>
        <RHFSelect<SocialHistoryValues>
          name="problemType"
          control={control}
          placeholder="Select"
          items={QUESTION_ITEMS}
          isDisabled={!!initial?.problemType}
          enableDeselect={false}
        />
      </FormField>
      <FormField label="Response" required>
        <RHFSelect<SocialHistoryValues>
          name="response"
          control={control}
          placeholder="Select"
          items={toItems(SOCIAL_QUESTIONS[problemType] ?? [])}
          isDisabled={!problemType}
          enableDeselect={false}
        />
      </FormField>
      {asksSmoking(problemType, response) && (
        <>
          <FormField label="Packs per Day" required>
            <RHFInput<SocialHistoryValues> name="packsPerDay" control={control} placeholder="e.g. 1.5" isDecimal maxLength={5} />
          </FormField>
          <FormField label="Years Smoked" required>
            <RHFInput<SocialHistoryValues> name="yearsSmoked" control={control} placeholder="e.g. 20" isNumeric maxLength={3} />
          </FormField>
        </>
      )}
      {asksDrinking(problemType, response) && (
        <FormField label="Drinks per Week">
          <RHFInput<SocialHistoryValues> name="drinksPerWeek" control={control} placeholder="e.g. 6" isNumeric maxLength={3} />
        </FormField>
      )}
      <FormField label="Detail" required={response === 'Other'} sx={wide}>
        <RHFTextArea<SocialHistoryValues> name="detail" control={control} placeholder={response === 'Other' ? 'Specify' : 'Add detail (optional)'} minRow={3} maxLength={500} />
      </FormField>
    </HistoryDialog>
  );
}

export interface ViewField {
  label: string;
  value?: ReactNode;
  wide?: boolean;
}

/** Read-only view of one history entry; blank values read —. */
export function HistoryViewDialog({ title, fields, onClose }: { title: string; fields: ViewField[]; onClose: () => void }) {
  return (
    <CustomDialog title={title} open onClose={onClose} width="40rem" closeOnEscape>
      <Box sx={formGridTwoSx}>
        {fields.map((field) => {
          const empty = field.value === undefined || field.value === '' || field.value === BLANK;
          return (
            <Box key={field.label} sx={field.wide ? wide : undefined}>
              <Typography sx={fieldLabelSx}>{field.label}</Typography>
              <Typography component="div" sx={empty ? fieldEmptySx : fieldValueSx}>
                {empty ? BLANK : field.value}
              </Typography>
            </Box>
          );
        })}
      </Box>
      <Box sx={{ ...vitalsDialogFooterSx, pt: 2 }}>
        <CustomButton variant="outline" size="md" onClick={onClose}>
          Close
        </CustomButton>
      </Box>
    </CustomDialog>
  );
}
