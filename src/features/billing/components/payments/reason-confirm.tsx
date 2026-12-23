import { useState, type ReactNode } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Box, Typography } from '@mui/material';
import { ConfirmationPopUp, CustomLabel } from '../../../../components/common';
import { RHFTextArea } from '../../../../components/common/rhf-wrappers';
import { apiMessage } from '../billing-format';
import { reasonSchema, type ReasonFormValues } from './payment-schema';

/**
 * A confirm that will not go without a reason — Cancel Invoice, Write Off,
 * Send to Agency (where the "reason" is the agency's name). Mount it only
 * while open; it awaits `onConfirm` and shows the API's refusal in place.
 */
export default function ReasonConfirm({ title, message, label, confirmLabel, destructive, onConfirm, onClose }: {
  title: string;
  message: ReactNode;
  /** The reason box's label, e.g. "Reason" or "Agency Name". */
  label: string;
  confirmLabel: string;
  destructive?: boolean;
  onConfirm: (reason: string) => Promise<void>;
  onClose: () => void;
}) {
  const [failure, setFailure] = useState<string | null>(null);
  const { control, handleSubmit, formState: { isSubmitting } } = useForm<ReasonFormValues>({
    resolver: zodResolver(reasonSchema(label)),
    defaultValues: { reason: '' },
  });

  const confirm = handleSubmit(async ({ reason }) => {
    setFailure(null);
    try {
      await onConfirm(reason);
      onClose();
    } catch (e) {
      setFailure(apiMessage(e));
    }
  });

  return (
    <ConfirmationPopUp
      open
      title={title}
      confirmLabel={confirmLabel}
      destructive={destructive}
      loading={isSubmitting}
      errorMessage={failure}
      onClose={onClose}
      onConfirm={() => void confirm()}
      message={(
        <Box sx={{ textAlign: 'left' }}>
          <Typography component="div" sx={{ fontSize: 14, mb: 1.5 }}>{message}</Typography>
          <CustomLabel label={label} isRequired />
          <RHFTextArea<ReasonFormValues> name="reason" control={control} placeholder={label} minRow={2} maxLength={255} />
        </Box>
      )}
    />
  );
}
