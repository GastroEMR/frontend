import { useState } from 'react';
import { Box, Typography } from '@mui/material';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm, useWatch } from 'react-hook-form';
import { CustomButton, CustomDialog, CustomLabel, MaterialSymbol } from '../../../components/common';
import { RHFInput, RHFSelect, RHFTextArea } from '../../../components/common/rhf-wrappers';
import { describeApiError } from '../../../lib/api-error';
import { formatPhone } from '../../../lib/formatters';
import { toSelectItems } from '../../../lib/select-options';
import type { SentFax } from '../../../sdk/schemas';
import { palette } from '../../../theme/palette';
import { localNumber, useSentFaxActions } from '../hooks/use-sent-faxes';
import { buttonMd, dialogWidth } from './referral-control-styles';
import { bannerSx } from './referral-fax-styles';
import { actionsSx, dialogBodySx, ledeSx } from './referral-process-dialogs-styles';
import { numberChanged, resendDefaults, resendSchema, type ResendFormValues } from './referral-resend-schema';
import { RETRY_OPTIONS } from './referral-send-fax-schema';

/**
 * Resend a fax that was not delivered: the same pages, as a new sent fax
 * linked back to this one, to the same number or a corrected one, with more
 * redials for a busy line. The failed fax stays on record as it is.
 */
export default function ReferralResendDialog({
  fax,
  onClose,
  onSent,
}: {
  fax: SentFax;
  onClose: () => void;
  onSent: (resent: SentFax, message: string) => void;
}) {
  const { resend, isResending } = useSentFaxActions();
  const [error, setError] = useState('');
  const { control, handleSubmit } = useForm<ResendFormValues>({
    resolver: zodResolver(resendSchema),
    defaultValues: resendDefaults(fax),
  });
  const typed = useWatch({ control, name: 'toFaxNumber' });
  const changed = localNumber(typed).length === 10 && numberChanged(fax, typed);
  const pages = fax.page_count ?? 0;

  const send = handleSubmit((values) => {
    setError('');
    resend(fax.uuid, { to_fax_number: values.toFaxNumber, retries: Number(values.retries), note: values.note })
      .then((resent) => onSent(resent, `Fax resent to ${formatPhone(localNumber(resent.to_number))} — SRFax is sending it.`))
      .catch((e) => setError(describeApiError(e, 'Could not resend the fax.')));
  });

  return (
    <CustomDialog title="Resend fax" open onClose={onClose} width={dialogWidth('36rem')}>
      <Box component="form" noValidate onSubmit={send} sx={dialogBodySx}>
        <Typography sx={ledeSx}>
          The same {pages ? `${pages} page${pages === 1 ? '' : 's'}` : 'pages'} go out again as a new fax. Last time:{' '}
          {fax.error || 'SRFax gave no reason.'}
        </Typography>

        <Box>
          <CustomLabel label="Fax number" isRequired />
          <RHFInput<ResendFormValues> name="toFaxNumber" control={control} placeholder="(000) 000-0000" phone />
        </Box>
        {changed ? (
          <Box role="status" sx={{ ...bannerSx('warning'), m: 0 }}>
            <MaterialSymbol name="warning" size={16} />
            <span>
              This goes to a different number than before ({formatPhone(localNumber(fax.to_number))}). Check it — the fax may
              carry patient information.
            </span>
          </Box>
        ) : null}
        <Box>
          <CustomLabel label="# of retries" />
          <RHFSelect<ResendFormValues> name="retries" control={control} placeholder="Select" items={toSelectItems(RETRY_OPTIONS)} />
        </Box>
        <Box>
          <CustomLabel label="Comments (optional)" />
          <RHFTextArea<ResendFormValues> name="note" control={control} placeholder="Kept with the fax in Document Out" minRow={3} />
        </Box>

        {error ? (
          <Typography role="alert" sx={{ fontSize: 13, color: palette.negative.main }}>
            {error}
          </Typography>
        ) : null}
        <Box sx={actionsSx}>
          <CustomButton variant="outline" size="md" sx={buttonMd} onClick={onClose}>
            Cancel
          </CustomButton>
          <CustomButton
            variant="primary"
            size="md"
            sx={buttonMd}
            type="submit"
            loading={isResending}
            icon={<MaterialSymbol name="send" size={18} />}
          >
            Resend fax
          </CustomButton>
        </Box>
      </Box>
    </CustomDialog>
  );
}
