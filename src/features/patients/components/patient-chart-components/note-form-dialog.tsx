import { Box } from '@mui/material';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { CustomButton, CustomDialog } from '../../../../components/common';
import { RHFSelect, RHFTextArea } from '../../../../components/common/rhf-wrappers';
import { toSelectItems } from '../../../../lib/select-options';
import { ALERT_PRIORITIES, ALERT_VISIBLE_AT } from '../../constants/patient-chart-constants';
import FormField from '../patient-add-components/form-field';
import { formGridTwoSx } from './patient-chart-styles';
import { emptyNoteValues, noteFormSchema, type NoteFormValues } from './note-form-schema';

/** Add or edit a note; the alert variant also asks its priority and where it shows. Active/inactive is switched from the list. */
export default function NoteFormDialog({
  title,
  alert,
  initial,
  saving,
  onCancel,
  onSave,
}: {
  title: string;
  alert?: boolean;
  initial?: Partial<NoteFormValues>;
  saving: boolean;
  onCancel: () => void;
  onSave: (values: NoteFormValues) => void;
}) {
  const { control, handleSubmit } = useForm<NoteFormValues>({
    resolver: zodResolver(noteFormSchema),
    // A plain note has no priority field; the schema still wants one.
    defaultValues: emptyNoteValues(alert ? initial : { priority: 'Low', ...initial }),
  });

  return (
    <CustomDialog title={title} open onClose={onCancel} width="34rem">
      <Box component="form" onSubmit={handleSubmit(onSave)} sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 0.5 }}>
        {alert && (
          <Box sx={formGridTwoSx}>
            <FormField label="Priority" required>
              <RHFSelect<NoteFormValues> enableDeselect={false} name="priority" control={control} placeholder="Select" items={toSelectItems(ALERT_PRIORITIES)} />
            </FormField>
            <FormField label="Visible At">
              <RHFSelect<NoteFormValues> name="visibleAt" control={control} placeholder="Select" items={toSelectItems(ALERT_VISIBLE_AT)} />
            </FormField>
          </Box>
        )}
        <FormField label="Note" required>
          <RHFTextArea<NoteFormValues> name="text" control={control} minRow={4} placeholder="Enter a description…" autoFocus={!alert} />
        </FormField>
        <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1, pt: 0.5 }}>
          <CustomButton variant="outline" size="md" onClick={onCancel}>
            Cancel
          </CustomButton>
          <CustomButton size="md" type="submit" loading={saving}>
            {initial?.text ? 'Save' : 'Add'}
          </CustomButton>
        </Box>
      </Box>
    </CustomDialog>
  );
}
