import { useState } from 'react';
import { Box, Typography } from '@mui/material';
import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { CustomButton, CustomCheckbox, CustomDialog, CustomLabel, MaterialSymbol } from '../../../components/common';
import { RHFInput, RHFSelect, RHFTextArea } from '../../../components/common/rhf-wrappers';
import { describeApiError } from '../../../lib/api-error';
import { toSelectItems } from '../../../lib/select-options';
import type { IncomingFax, IncomingFaxForward } from '../../../sdk/schemas';
import { palette } from '../../../theme/palette';
import { getSession } from '../../auth/auth-storage';
import { useFaxActions } from '../hooks/use-referral-faxes';
import { buttonMd, dialogWidth } from './referral-control-styles';
import { COVER_PAGE_OPTIONS, forwardDefaults, forwardSchema, type ForwardFormValues } from './referral-forward-schema';
import { actionsSx, dialogBodySx, ledeSx } from './referral-process-dialogs-styles';
import { gridSx } from './referral-process-view-styles';
import { RETRY_OPTIONS } from './referral-send-fax-schema';

/**
 * Forward Selected Fax, as on SRFax: the fax exactly as received, sent on to
 * another number with a reference, a retry count and — when asked — a cover
 * page (to, organization, from, subject, comments) in front.
 */
export default function ReferralForwardDialog({
  fax,
  onClose,
  onSent,
}: {
  fax: IncomingFax;
  onClose: () => void;
  onSent: (message: string) => void;
}) {
  const { forward, isForwarding } = useFaxActions();
  const [error, setError] = useState('');
  const { control, handleSubmit } = useForm<ForwardFormValues>({
    resolver: zodResolver(forwardSchema),
    defaultValues: forwardDefaults(getSession()?.full_name ?? ''),
  });
  const includeCover = useWatch({ control, name: 'includeCover' });
  const pages = fax.page_count ?? 0;

  const send = handleSubmit((values) => {
    setError('');
    forward(fax.uuid, {
      to_fax_number: values.toFaxNumber,
      reference: values.reference,
      retries: Number(values.retries),
      include_cover: values.includeCover,
      cover_page: values.coverPage as IncomingFaxForward['cover_page'],
      cover_to: values.coverTo,
      cover_organization: values.coverOrganization,
      cover_from: values.coverFrom,
      cover_subject: values.coverSubject,
      cover_comments: values.coverComments,
    })
      .then(() => onSent(`Fax forwarded to ${values.coverTo || values.toFaxNumber} — SRFax is sending it.`))
      .catch((e) => setError(describeApiError(e, 'Could not forward the fax.')));
  });

  return (
    <CustomDialog title="Forward selected fax" open onClose={onClose} width={dialogWidth("40rem")}>
      <Box component="form" noValidate onSubmit={send} sx={dialogBodySx}>
        <Typography sx={ledeSx}>
          SRFax forwards the fax it holds{pages ? ` (${pages} page${pages === 1 ? '' : 's'})` : ''}, behind its cover page when one is included.
        </Typography>

        <Box>
          <CustomLabel label="Destination fax number" isRequired />
          <RHFInput<ForwardFormValues> name="toFaxNumber" control={control} placeholder="(000) 000-0000" phone />
        </Box>
        <Box sx={gridSx(2)}>
          <Box>
            <CustomLabel label="Reference # (optional)" />
            <RHFInput<ForwardFormValues> name="reference" control={control} placeholder="e.g. REF-2026-1042" maxLength={64} />
          </Box>
          <Box>
            <CustomLabel label="# of retries" />
            <RHFSelect<ForwardFormValues> name="retries" control={control} placeholder="Select" items={toSelectItems(RETRY_OPTIONS)} />
          </Box>
        </Box>

        <Controller
          name="includeCover"
          control={control}
          render={({ field }) => (
            <CustomCheckbox label="Include cover page" checked={field.value} onChange={(checked) => field.onChange(checked)} />
          )}
        />
        {includeCover ? (
          <>
            <Box>
              <CustomLabel label="Select cover page" />
              <RHFSelect<ForwardFormValues> name="coverPage" control={control} placeholder="Select" items={toSelectItems(COVER_PAGE_OPTIONS)} />
            </Box>
            <Box sx={gridSx(2)}>
              <Box>
                <CustomLabel label="To name" />
                <RHFInput<ForwardFormValues> name="coverTo" control={control} placeholder="Recipient name" maxLength={150} />
              </Box>
              <Box>
                <CustomLabel label="Organization" />
                <RHFInput<ForwardFormValues> name="coverOrganization" control={control} placeholder="Practice or facility" maxLength={150} />
              </Box>
              <Box>
                <CustomLabel label="From" />
                <RHFInput<ForwardFormValues> name="coverFrom" control={control} placeholder="Your name" maxLength={150} />
              </Box>
              <Box>
                <CustomLabel label="Subject" />
                <RHFInput<ForwardFormValues> name="coverSubject" control={control} placeholder="e.g. Patient referral" maxLength={150} />
              </Box>
            </Box>
            <Box>
              <CustomLabel label="Comments" />
              <RHFTextArea<ForwardFormValues> name="coverComments" control={control} placeholder="Printed on the cover page" minRow={4} />
            </Box>
          </>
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
          <CustomButton
            variant="primary"
            size="md"
            sx={buttonMd}
            type="submit"
            loading={isForwarding}
            icon={<MaterialSymbol name="send" size={18} />}
          >
            Forward fax
          </CustomButton>
        </Box>
      </Box>
    </CustomDialog>
  );
}
