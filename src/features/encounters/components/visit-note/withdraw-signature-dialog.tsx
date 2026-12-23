import { Box, Typography } from '@mui/material';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import {
  CustomButton, CustomDialog, CustomLabel, compactDialogBodySx, compactDialogFooterSx, compactDialogSx,
} from '../../../../components/common';
import { RHFTextArea } from '../../../../components/common/rhf-wrappers';
import { palette } from '../../../../theme/palette';
import { UNLOCK_REASON_MAX, withdrawSignatureSchema, type WithdrawSignatureValues } from './withdraw-signature-schema';

/**
 * Withdraw Signature: a confirmation, and the reason it is unlocked — which the
 * server keeps in the audit log with who and when (KAN-831, KAN-817 AC4).
 * Stays open when the withdrawal fails, so the reason is not lost.
 */
export default function WithdrawSignatureDialog({
  signedName,
  isSaving,
  onClose,
  onWithdraw,
}: {
  signedName: string;
  isSaving: boolean;
  onClose: () => void;
  /** Resolves true once withdrawn. */
  onWithdraw: (reason: string) => Promise<boolean>;
}) {
  const { control, handleSubmit } = useForm<WithdrawSignatureValues>({
    resolver: zodResolver(withdrawSignatureSchema),
    defaultValues: { reason: '' },
  });
  const submit = handleSubmit(async ({ reason }) => {
    if (await onWithdraw(reason)) onClose();
  });

  return (
    <CustomDialog title="Withdraw Signature?" open onClose={onClose} width="34rem" overFlow="hidden" sx={compactDialogSx}>
      <Box component="form" onSubmit={submit} noValidate>
        <Box sx={compactDialogBodySx}>
          <Typography sx={{ fontSize: 13, color: palette.text.secondary, mb: 1.5 }}>
            The signature{signedName ? ` of ${signedName}` : ''} is withdrawn and the note becomes an editable draft
            again, back in the Unsigned list. It has to be signed again. The reason is kept in the audit log with your name and the time.
          </Typography>
          <CustomLabel label="Reason for Unlocking" isRequired />
          <RHFTextArea<WithdrawSignatureValues>
            name="reason"
            control={control}
            placeholder="e.g. Correction of an error"
            minRow={3}
            maxLength={UNLOCK_REASON_MAX}
          />
        </Box>
        <Box sx={compactDialogFooterSx}>
          <CustomButton variant="text" onClick={onClose}>Cancel</CustomButton>
          <CustomButton type="submit" variant="primary" loading={isSaving}>Withdraw Signature</CustomButton>
        </Box>
      </Box>
    </CustomDialog>
  );
}
