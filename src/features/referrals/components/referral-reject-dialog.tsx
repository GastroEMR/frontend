import { Box } from '@mui/material';
import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm, useWatch } from 'react-hook-form';
import {
  CustomButton,
  CustomCheckbox,
  CustomDialog,
  CustomLabel,
  MaterialSymbol,
} from '../../../components/common';
import { RHFSelect, RHFTextArea } from '../../../components/common/rhf-wrappers';
import { REJECTION_REASONS } from '../data/referrals-mock-data';
import { buttonMd, buttonSm, dialogWidth } from './referral-control-styles';
import {
  rejectActionsSx,
  rejectAlertSx,
  rejectBodySx,
} from './referral-reject-dialog-styles';
import { rejectSchema, type RejectFormValues } from './referral-reject-schema';

interface ReferralRejectDialogProps {
  /** The checkbox offering to tell the sender ("Notify the sender by fax at …"),
   *  on by default. Absent when there is no sender to tell. */
  senderLabel?: string;
  onCancel: () => void;
  onConfirm: (reason: string, note: string, notifySender: boolean) => void;
}

/**
 * Reject a fax or an email (a referral is only one kind of either). The warning leads because rejecting notifies the sender
 * and cannot be undone from this screen — a rule stated before the form asks
 * for the reason it will transmit.
 */
export default function ReferralRejectDialog({ senderLabel, onCancel, onConfirm }: ReferralRejectDialogProps) {
  const { control, handleSubmit } = useForm<RejectFormValues>({
    resolver: zodResolver(rejectSchema),
    defaultValues: { reason: '', note: '', notifySender: Boolean(senderLabel) },
  });
  const notifySender = useWatch({ control, name: 'notifySender' });
  const notifiesSender = Boolean(senderLabel) && notifySender;

  return (
    <CustomDialog title="Reject Document?" open onClose={onCancel} width={dialogWidth("34rem")}>
      <Box
        component="form"
        sx={rejectBodySx}
        onSubmit={handleSubmit((values) => onConfirm(values.reason, values.note, values.notifySender))}
      >
        <Box sx={rejectAlertSx}>
          <MaterialSymbol name="warning" size={18} />
          <p>
            {notifiesSender
              ? 'Are you sure you want to reject this document? The sending practice is notified with the reason given here. Rejecting cannot be undone from this screen.'
              : 'Are you sure you want to reject this document? The reason is recorded; the sender is not notified. Rejecting cannot be undone from this screen.'}
          </p>
        </Box>

        {senderLabel ? (
          <Controller
            name="notifySender"
            control={control}
            render={({ field }) => (
              <CustomCheckbox
                label={senderLabel}
                checked={field.value}
                onChange={(checked) => field.onChange(checked)}
              />
            )}
          />
        ) : null}

        <Box>
          <CustomLabel label="Reason" />
          <RHFSelect<RejectFormValues>
            name="reason"
            control={control}
            placeholder="Select"
            items={REJECTION_REASONS.map((reason) => ({ value: reason, label: reason }))}
          />
        </Box>

        <Box>
          <CustomLabel label={notifiesSender ? 'Note to sender' : 'Note'} />
          <RHFTextArea<RejectFormValues>
            name="note"
            control={control}
            placeholder=""
            minRow={3}
          />
        </Box>

        <Box sx={rejectActionsSx}>
          <CustomButton variant="outline" size="sm" sx={buttonSm} onClick={onCancel}>
            Cancel
          </CustomButton>
          <CustomButton variant="danger" size="md" sx={buttonMd} type="submit">
            Reject document
          </CustomButton>
        </Box>
      </Box>
    </CustomDialog>
  );
}
