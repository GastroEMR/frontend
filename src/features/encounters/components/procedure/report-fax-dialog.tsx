import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Box, Typography } from '@mui/material';
import {
  CustomButton, CustomDialog, CustomLabel, MaterialSymbol, compactDialogBodySx, compactDialogFooterSx, compactDialogSx,
} from '../../../../components/common';
import { RHFInput, RHFTextArea } from '../../../../components/common/rhf-wrappers';
import { describeApiError } from '../../../../lib/api-error';
import { palette } from '../../../../theme/palette';
import { attachmentSx } from './report-form-styles';
import { REPORT_FAX_DEFAULTS, reportFaxSchema, type ReportFaxValues } from './report-fax-schema';

/**
 * Fax Report: the PDF Generate Report filed, sent through the practice's SRFax account (Document Out → Fax lists it after).
 * `onSend` queues the fax; a refusal stays in the dialog so the number can be fixed.
 */
export default function ReportFaxDialog({ title, attachment, onView, onClose, onSend }: {
  title: string;
  /** The generated report's name and time, shown as the file that goes out. */
  attachment: string;
  onView: () => void;
  onClose: () => void;
  onSend: (values: ReportFaxValues) => Promise<void>;
}) {
  const [error, setError] = useState('');
  const { control, handleSubmit, formState: { isSubmitting } } = useForm<ReportFaxValues>({
    resolver: zodResolver(reportFaxSchema),
    defaultValues: REPORT_FAX_DEFAULTS,
  });
  const submit = handleSubmit(async (values) => {
    setError('');
    try { await onSend(values); } catch (e) { setError(describeApiError(e, 'Could not send the fax.')); }
  });

  return (
    <CustomDialog title={`Fax ${title}`} open onClose={onClose} width="34rem" overFlow="hidden" sx={compactDialogSx}>
      <Box component="form" noValidate onSubmit={submit}>
        <Box sx={{ ...compactDialogBodySx, display: 'flex', flexDirection: 'column', gap: 1.5 }}>
          <Typography sx={{ fontSize: 13, color: palette.text.secondary }}>
            The generated report below is faxed — to the referring physician or the patient&apos;s PCP, say. Comments show with the fax under Referrals → Document Out.
          </Typography>
          <Box>
            <CustomLabel label="Attached Report" />
            <Box sx={attachmentSx}>
              <MaterialSymbol name="description" size={20} color={palette.neutral['40']} />
              <Typography sx={{ flex: 1, minWidth: 0, fontSize: 13, color: palette.text.primary, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{attachment}</Typography>
              <CustomButton variant="text" size="sm" onClick={onView}>View</CustomButton>
            </Box>
          </Box>
          <Box>
            <CustomLabel label="Fax Number" isRequired />
            <RHFInput<ReportFaxValues> name="faxNumber" control={control} placeholder="(000) 000-0000" phone ariaLabel="Fax Number" />
          </Box>
          <Box>
            <CustomLabel label="Comments" />
            <RHFTextArea<ReportFaxValues> name="coverComments" control={control} placeholder="Note to send with the report" minRow={3} ariaLabel="Comments" />
          </Box>
          {error && <Typography role="alert" sx={{ fontSize: 13, color: palette.negative.main }}>{error}</Typography>}
        </Box>
        <Box sx={compactDialogFooterSx}>
          <CustomButton variant="text" onClick={onClose}>Cancel</CustomButton>
          <CustomButton variant="primary" type="submit" loading={isSubmitting}>Send Fax</CustomButton>
        </Box>
      </Box>
    </CustomDialog>
  );
}
