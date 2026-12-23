import { useState, type ReactNode } from 'react';
import { Box, Typography } from '@mui/material';
import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm } from 'react-hook-form';
import { CustomButton, CustomFileUpload, CustomLabel, DialogFooter, MaterialSymbol } from '../../../components/common';
import { RHFInput, RHFTextArea } from '../../../components/common/rhf-wrappers';
import { describeApiError } from '../../../lib/api-error';
import { useInvalidatingMutation } from '../../../hooks/use-invalidating-mutation';
import { getReferralsMailOutboundListQueryKey, useReferralsMailOutboundCreate } from '../../../sdk/referrals-mail';
import { palette } from '../../../theme/palette';
import { buttonMd } from './referral-control-styles';
import { createFormSx, drawerBodySx, drawerFootSx, drawerSectionBodySx, drawerSectionTitleSx } from './referral-create-drawer-styles';
import { MAX_EMAIL_ATTACHMENT_BYTES, MAX_EMAIL_FILES, SEND_EMAIL_DEFAULTS, sendEmailSchema, splitEmails, type SendEmailValues } from './referral-email-schema';
import { gridSx, sectionBodySx, sectionSx, sectionTitleSx } from './referral-process-view-styles';

/** Document Out → Email: recipients, subject, the message and any attachments; sent through the practice's email service. */
export default function ReferralSendEmailForm({
  channelRow,
  onClose,
  onSent,
}: {
  channelRow: ReactNode;
  onClose: () => void;
  onSent: (message: string, sentUuid?: string) => void;
}) {
  const send = useInvalidatingMutation(useReferralsMailOutboundCreate, getReferralsMailOutboundListQueryKey());
  const [error, setError] = useState('');
  const { control, handleSubmit } = useForm<SendEmailValues>({ resolver: zodResolver(sendEmailSchema), defaultValues: SEND_EMAIL_DEFAULTS });

  const submit = handleSubmit((values) => {
    setError('');
    send
      .mutateAsync({
        data: {
          to_emails: splitEmails(values.to),
          cc_emails: splitEmails(values.cc),
          subject: values.subject,
          body: values.body,
          files: values.files.map((item) => item.file),
        },
      })
      .then(({ data }) => {
        if (data.status === 'FAILED') setError(`The email was not sent — ${data.error}`);
        else onSent(`Email sent to ${data.to_emails.join(', ')}.`, data.uuid);
      })
      .catch((e) => setError(describeApiError(e, 'Could not send the email.')));
  });

  return (
    <Box component="form" noValidate sx={createFormSx} onSubmit={submit}>
      <Box sx={drawerBodySx}>
        {channelRow}
        <Box component="section" sx={sectionSx}>
          <Typography component="h3" sx={[sectionTitleSx, drawerSectionTitleSx] as object}>
            Send an email
          </Typography>
          <Box sx={[sectionBodySx, drawerSectionBodySx] as object}>
            <Box sx={gridSx(2)}>
              <Box>
                <CustomLabel label="To" isRequired />
                <RHFInput<SendEmailValues> name="to" control={control} placeholder="name@practice.example, …" />
              </Box>
              <Box>
                <CustomLabel label="Cc" />
                <RHFInput<SendEmailValues> name="cc" control={control} placeholder="Optional" />
              </Box>
            </Box>
            <Box>
              <CustomLabel label="Subject" />
              <RHFInput<SendEmailValues> name="subject" control={control} placeholder="e.g. Referral — patient name" maxLength={255} />
            </Box>
            <Box>
              <CustomLabel label="Message" />
              <RHFTextArea<SendEmailValues> name="body" control={control} placeholder="The referral letter" minRow={8} />
            </Box>
          </Box>
        </Box>
        <Box component="section" sx={sectionSx}>
          <Typography component="h3" sx={[sectionTitleSx, drawerSectionTitleSx] as object}>
            Attachments
          </Typography>
          <Box sx={[sectionBodySx, drawerSectionBodySx] as object}>
            <Controller
              name="files"
              control={control}
              render={({ field, fieldState }) => (
                <CustomFileUpload
                  type="drag-drop"
                  multiple
                  maxFiles={MAX_EMAIL_FILES}
                  maxFileSize={MAX_EMAIL_ATTACHMENT_BYTES}
                  files={field.value}
                  onFilesChange={field.onChange}
                  placeholder="Drag & drop files here, or click to select"
                  helperText={`Up to ${MAX_EMAIL_FILES} files, ${MAX_EMAIL_ATTACHMENT_BYTES / (1024 * 1024)} MB together.`}
                  hasError={Boolean(fieldState.error)}
                  errorMessage={fieldState.error?.message}
                />
              )}
            />
          </Box>
        </Box>
        {error ? (
          <Typography role="alert" sx={{ fontSize: 13, color: palette.negative.main }}>
            {error}
          </Typography>
        ) : null}
      </Box>
      <DialogFooter>
        {(formId) => (
          <Box sx={drawerFootSx}>
            <CustomButton variant="outline" size="md" sx={buttonMd} onClick={onClose}>
              Cancel
            </CustomButton>
            <CustomButton variant="primary" size="md" sx={buttonMd} type="submit" form={formId} loading={send.isPending} icon={<MaterialSymbol name="send" size={18} />}>
              Send email
            </CustomButton>
          </Box>
        )}
      </DialogFooter>
    </Box>
  );
}
