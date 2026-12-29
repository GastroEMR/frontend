import { useState, type ReactNode } from 'react';
import { Box, Typography } from '@mui/material';
import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useFieldArray, useForm, useWatch } from 'react-hook-form';
import {
  CustomButton,
  CustomCheckbox,
  CustomFileUpload,
  CustomInput,
  CustomLabel,
  CustomRadio,
  DialogFooter,
  MaterialSymbol,
} from '../../../components/common';
import { RHFInput, RHFSelect, RHFTextArea } from '../../../components/common/rhf-wrappers';
import { describeApiError } from '../../../lib/api-error';
import { toSelectItems } from '../../../lib/select-options';
import { useInvalidatingMutation } from '../../../hooks/use-invalidating-mutation';
import {
  getReferralsFaxOutboundListQueryKey,
  useReferralsFaxOutboundCreate,
  useReferralsFaxOutboundSenderRetrieve,
} from '../../../sdk/referrals-fax';
import { palette } from '../../../theme/palette';
import { buttonMd, buttonSmIconOnly } from './referral-control-styles';
import {
  channelRowSx,
  createFormSx,
  drawerBodySx,
  drawerFootSx,
  drawerSectionBodySx,
  drawerSectionTitleSx,
} from './referral-create-drawer-styles';
import { gridSx, sectionBodySx, sectionSx, sectionTitleSx } from './referral-process-view-styles';
import type { FaxPageItem } from '../data/fax-pages-data';
import { HAS_FAX_PAGES, pagesLock } from '../hooks/use-fax-pages';
import ReferralFaxPageBuilder from './referral-fax-page-builder';
import {
  MAX_FILES,
  MAX_NUMBERS,
  RETRY_OPTIONS,
  SEND_ACCEPT,
  SEND_FAX_DEFAULTS,
  builtFaxSchema,
  sendFaxSchema,
  type SendFaxValues,
} from './referral-send-fax-schema';

const numberRowSx = { display: 'flex', alignItems: 'flex-start', gap: '8px', '& > :first-of-type': { flex: 1, minWidth: 0 } };

/**
 * Document Out → Fax: SRFax's Send a Fax, in the house components. Sender
 * (read-only, the practice's SRFax account), single or broadcast, the
 * destination numbers, reference and retries, an optional cover page, and the
 * attachments. One SRFax fax is queued per number.
 */
export default function ReferralSendFaxForm({
  channelRow,
  onClose,
  onSent,
}: {
  /** The drawer's Fax / Email switch, drawn first as on the other forms. */
  channelRow: ReactNode;
  onClose: () => void;
  onSent: (message: string, sentUuid?: string) => void;
}) {
  const sender = useReferralsFaxOutboundSenderRetrieve();
  const send = useInvalidatingMutation(useReferralsFaxOutboundCreate, getReferralsFaxOutboundListQueryKey());
  const [error, setError] = useState('');
  // The page builder's pages, in the order they go out. A design on the dummy data: empty on the real API.
  const [pages, setPages] = useState<FaxPageItem[]>([]);
  const { control, handleSubmit } = useForm<SendFaxValues>({
    resolver: zodResolver(pages.length ? builtFaxSchema : sendFaxSchema),
    defaultValues: SEND_FAX_DEFAULTS,
  });
  const numbers = useFieldArray({ control, name: 'numbers' });
  const [faxType, includeCover] = useWatch({ control, name: ['faxType', 'includeCover'] });
  const broadcast = faxType === 'BROADCAST';
  const setup = sender.data?.data;
  const maxMb = setup?.max_file_size_mb ?? 25;

  const submit = handleSubmit((values) => {
    setError('');
    const targets = broadcast ? values.numbers : values.numbers.slice(0, 1);
    if (pages.length) {
      // Built page by page: a design, so it says what would go out and sends nothing.
      const lock = pagesLock(pages);
      if (lock) setError(lock);
      else onSent(`Simulated: a fax of ${pages.length} page${pages.length === 1 ? '' : 's'} would go to ${targets.length} number${targets.length === 1 ? '' : 's'}, in the order shown. Nothing was sent.`);
      return;
    }
    send
      .mutateAsync({
        data: {
          fax_type: values.faxType,
          to_fax_numbers: targets.map((n) => n.value),
          reference: values.reference,
          retries: Number(values.retries),
          include_cover: values.includeCover,
          cover_to: values.coverTo,
          cover_subject: values.coverSubject,
          cover_comments: values.coverComments,
          files: values.files.map((item) => item.file),
        },
      })
      .then(({ data }) => {
        const failed = data?.failed ? `, ${data.failed} failed` : '';
        onSent(
          `Fax queued with SRFax to ${data?.queued ?? targets.length} number${targets.length === 1 ? '' : 's'}${failed}.`,
          data?.faxes[0]?.uuid,
        );
      })
      .catch((e) => setError(describeApiError(e, 'Could not send the fax.')));
  });

  return (
    <Box component="form" noValidate sx={createFormSx} onSubmit={submit}>
      <Box sx={drawerBodySx}>
        {channelRow}

        <Box component="section" sx={sectionSx}>
          <Typography component="h3" sx={[sectionTitleSx, drawerSectionTitleSx] as object}>
            Send a fax
          </Typography>
          <Box sx={[sectionBodySx, drawerSectionBodySx] as object}>
            <Box>
              <CustomLabel label="Sender" />
              <CustomInput
                name="sender"
                placeholder={sender.isLoading ? 'Loading…' : 'Not configured'}
                value={setup?.sender_email ?? ''}
                onChange={() => undefined}
                disableField
              />
              {setup && !setup.configured ? (
                <Typography sx={{ mt: '4px', fontSize: 12, color: palette.negative.main }}>
                  SRFax sending is not set up — SRFAX_CALLER_ID and SRFAX_SENDER_EMAIL are needed on the server.
                </Typography>
              ) : null}
            </Box>

            <Box>
              <CustomLabel label="Type of fax" />
              <Controller
                name="faxType"
                control={control}
                render={({ field }) => (
                  <Box sx={channelRowSx}>
                    <CustomRadio label="Single fax" checked={field.value === 'SINGLE'} onChange={() => field.onChange('SINGLE')} />
                    <CustomRadio label="Broadcast fax" checked={field.value === 'BROADCAST'} onChange={() => field.onChange('BROADCAST')} />
                  </Box>
                )}
              />
            </Box>

            <Box>
              <CustomLabel label={broadcast ? 'Destination fax numbers' : 'Destination fax number'} isRequired />
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {(broadcast ? numbers.fields : numbers.fields.slice(0, 1)).map((row, index) => (
                  <Box key={row.id} sx={numberRowSx}>
                    <RHFInput<SendFaxValues> name={`numbers.${index}.value`} control={control} placeholder="(000) 000-0000" phone />
                    {broadcast && numbers.fields.length > 1 ? (
                      <CustomButton
                        variant="outline"
                        size="sm"
                        sx={{ ...buttonSmIconOnly, height: 40, width: 40 }}
                        aria-label={`Remove number ${index + 1}`}
                        onClick={() => numbers.remove(index)}
                      >
                        <MaterialSymbol name="close" size={18} />
                      </CustomButton>
                    ) : null}
                  </Box>
                ))}
                {broadcast && numbers.fields.length < MAX_NUMBERS ? (
                  <Box>
                    <CustomButton
                      variant="text"
                      size="sm"
                      icon={<MaterialSymbol name="add" size={16} />}
                      onClick={() => numbers.append({ value: '' })}
                    >
                      Add number
                    </CustomButton>
                  </Box>
                ) : null}
              </Box>
            </Box>

            <Box sx={gridSx(2)}>
              <Box>
                <CustomLabel label="Reference # (optional)" />
                <RHFInput<SendFaxValues> name="reference" control={control} placeholder="e.g. REF-2026-1042" maxLength={64} />
              </Box>
              <Box>
                <CustomLabel label="# of retries" />
                <RHFSelect<SendFaxValues> name="retries" control={control} placeholder="Select" items={toSelectItems(RETRY_OPTIONS)} />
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
                <Box sx={gridSx(2)}>
                  <Box>
                    <CustomLabel label="To" />
                    <RHFInput<SendFaxValues> name="coverTo" control={control} placeholder="Recipient name" maxLength={150} />
                  </Box>
                  <Box>
                    <CustomLabel label="Subject" />
                    <RHFInput<SendFaxValues> name="coverSubject" control={control} placeholder="e.g. Patient referral" maxLength={150} />
                  </Box>
                </Box>
                <Box>
                  <CustomLabel label="Comments" />
                  <RHFTextArea<SendFaxValues> name="coverComments" control={control} placeholder="Printed on the cover page" minRow={3} />
                </Box>
              </>
            ) : null}
          </Box>
        </Box>

        {HAS_FAX_PAGES ? (
          <Box component="section" sx={sectionSx}>
            <Typography component="h3" sx={[sectionTitleSx, drawerSectionTitleSx] as object}>
              Pages
            </Typography>
            <Box sx={[sectionBodySx, drawerSectionBodySx] as object}>
              <ReferralFaxPageBuilder pages={pages} onChange={(next) => { setError(''); setPages(next); }} />
            </Box>
          </Box>
        ) : null}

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
                  accept={SEND_ACCEPT}
                  maxFiles={MAX_FILES}
                  maxFileSize={maxMb * 1024 * 1024}
                  files={field.value}
                  onFilesChange={field.onChange}
                  placeholder="Drag & drop files here, or click to select"
                  helperText={`PDF only — up to ${MAX_FILES} files, ${maxMb} MB each. Sent in this order, as one fax.`}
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
            <CustomButton
              variant="primary"
              size="md"
              sx={buttonMd}
              type="submit"
              form={formId}
              loading={send.isPending}
              disabled={setup ? !setup.configured : false}
              icon={<MaterialSymbol name="send" size={18} />}
            >
              Send fax
            </CustomButton>
          </Box>
        )}
      </DialogFooter>
    </Box>
  );
}
