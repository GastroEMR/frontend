import { Box, Typography } from '@mui/material';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm, useWatch } from 'react-hook-form';
import { CustomButton, CustomDialog, CustomLabel } from '../../../components/common';
import { RHFSelect, RHFTextArea } from '../../../components/common/rhf-wrappers';
import { REJECTION_REASONS } from '../data/leads-mock-data';
import { rejectActionsSx, rejectBodySx, rejectLeadLineSx } from './lead-reject-dialog-styles';
import { rejectLeadSchema, type RejectLeadValues } from './lead-reject-schema';

interface LeadRejectDialogProps {
  onCancel: () => void;
  onConfirm: (reason: string, note: string) => void;
}

/**
 * Reject lead — not a delete. The record stays as evidence somebody asked and
 * the practice decided not to take them, filed under a reason a report can
 * answer for, and it can be reopened at any time.
 */
export default function LeadRejectDialog({ onCancel, onConfirm }: LeadRejectDialogProps) {
  const { control, handleSubmit } = useForm<RejectLeadValues>({
    resolver: zodResolver(rejectLeadSchema),
    defaultValues: { reason: '', note: '' },
  });
  const reason = useWatch({ control, name: 'reason' });

  return (
    <CustomDialog title="Reject Lead?" open onClose={onCancel} width="28rem">
      <Box
        component="form"
        sx={rejectBodySx}
        onSubmit={handleSubmit((values) => onConfirm(values.reason, values.note.trim()))}
      >
        <Typography sx={rejectLeadLineSx}>
          Are you sure you want to reject this lead? It can be reopened at any time.
        </Typography>

        <Box>
          <CustomLabel label="Reason" isRequired />
          <RHFSelect<RejectLeadValues> enableDeselect={false}
            name="reason"
            control={control}
            placeholder="Select"
            items={REJECTION_REASONS.map((reason) => ({ value: reason, label: reason }))}
          />
        </Box>

        {reason === 'Other' && (
          <Box>
            <CustomLabel label="Reason details" isRequired />
            <RHFTextArea<RejectLeadValues> name="note" control={control} minRow={3} placeholder="Say why this lead is being rejected" />
          </Box>
        )}

        <Box sx={rejectActionsSx}>
          <CustomButton variant="outline" size="md" onClick={onCancel}>
            Cancel
          </CustomButton>
          <CustomButton variant="danger" size="md" type="submit">
            Reject Lead
          </CustomButton>
        </Box>
      </Box>
    </CustomDialog>
  );
}
