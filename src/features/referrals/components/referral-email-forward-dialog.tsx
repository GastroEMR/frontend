import { useState } from 'react';
import { Box, Typography } from '@mui/material';
import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm } from 'react-hook-form';
import { CustomButton, CustomCheckbox, CustomDialog, CustomLabel, MaterialSymbol } from '../../../components/common';
import { RHFInput, RHFTextArea } from '../../../components/common/rhf-wrappers';
import { describeApiError } from '../../../lib/api-error';
import type { IncomingEmail } from '../../../sdk/schemas';
import { palette } from '../../../theme/palette';
import { useEmailActions } from '../hooks/use-referral-emails';
import { buttonMd, dialogWidth } from './referral-control-styles';
import { forwardEmailSchema, splitEmails, type ForwardEmailValues } from './referral-email-schema';
import { actionsSx, dialogBodySx, ledeSx } from './referral-process-dialogs-styles';
import { gridSx } from './referral-process-view-styles';

/** Forward an emailed referral: the message quoted under a note, with its attachments. */
export default function ReferralEmailForwardDialog({
  email,
  onClose,
  onSent,
}: {
  email: IncomingEmail;
  onClose: () => void;
  onSent: (message: string) => void;
}) {
  const { forward, isForwarding } = useEmailActions();
  const [error, setError] = useState('');
  const { control, handleSubmit } = useForm<ForwardEmailValues>({
    resolver: zodResolver(forwardEmailSchema),
    defaultValues: { to: '', cc: '', subject: `Fwd: ${email.subject}`, note: '', includeAttachments: true },
  });
  const files = email.attachments.length;

  const send = handleSubmit((values) => {
    setError('');
    forward(email.uuid, {
      to_emails: splitEmails(values.to),
      cc_emails: splitEmails(values.cc),
      subject: values.subject,
      note: values.note,
      include_attachments: values.includeAttachments,
    })
      .then((row) => {
        if (row.status === 'FAILED') setError(`The email was not sent — ${row.error}`);
        else onSent(`Referral forwarded to ${row.to_emails.join(', ')}.`);
      })
      .catch((e) => setError(describeApiError(e, 'Could not forward the email.')));
  });

  return (
    <CustomDialog title="Forward referral" open onClose={onClose} width={dialogWidth('40rem')}>
      <Box component="form" noValidate onSubmit={send} sx={dialogBodySx}>
        <Typography sx={ledeSx}>
          The message from {email.from_email} is quoted under your note{files ? `, with its ${files} attachment${files === 1 ? '' : 's'}` : ''}.
        </Typography>
        <Box sx={gridSx(2)}>
          <Box>
            <CustomLabel label="To" isRequired />
            <RHFInput<ForwardEmailValues> name="to" control={control} placeholder="name@practice.example, …" />
          </Box>
          <Box>
            <CustomLabel label="Cc" />
            <RHFInput<ForwardEmailValues> name="cc" control={control} placeholder="Optional" />
          </Box>
        </Box>
        <Box>
          <CustomLabel label="Subject" />
          <RHFInput<ForwardEmailValues> name="subject" control={control} placeholder="Subject" maxLength={255} />
        </Box>
        <Box>
          <CustomLabel label="Note" />
          <RHFTextArea<ForwardEmailValues> name="note" control={control} placeholder="Written above the forwarded message" minRow={4} />
        </Box>
        {files ? (
          <Controller
            name="includeAttachments"
            control={control}
            render={({ field }) => (
              <CustomCheckbox label="Include the attachments" checked={field.value} onChange={(checked) => field.onChange(checked)} />
            )}
          />
        ) : null}
        {error ? (
          <Typography role="alert" sx={{ fontSize: 13, color: palette.negative.main }}>
            {error}
          </Typography>
        ) : null}
        <Box sx={actionsSx}>
          <CustomButton variant="outline" size="md" sx={buttonMd} onClick={onClose}>
            Cancel
          </CustomButton>
          <CustomButton variant="primary" size="md" sx={buttonMd} type="submit" loading={isForwarding} icon={<MaterialSymbol name="send" size={18} />}>
            Forward email
          </CustomButton>
        </Box>
      </Box>
    </CustomDialog>
  );
}
