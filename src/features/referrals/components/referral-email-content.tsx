import { useState } from 'react';
import { Box, Typography } from '@mui/material';
import { useQueryClient } from '@tanstack/react-query';
import { CustomButton, MaterialSymbol, documentBlobQuery, documentSignedUrlQuery } from '../../../components/common';
import { describeApiError } from '../../../lib/api-error';
import { formatBytes } from '../../../lib/formatters';
import { printPdfBlob } from '../../../lib/print-to-pdf';
import type { Attachment } from '../../../sdk/schemas';
import { palette } from '../../../theme/palette';
import { buttonSm } from './referral-control-styles';
import { backLinkSx, docsLeadSx, docsSx, letterSx, mailBarSx, mailSubjectSx } from './referral-document-pane-styles';
import { PdfViewer } from './referral-fax-pane';

const attachmentRowSx = {
  display: 'flex',
  alignItems: 'center',
  gap: '10px',
  p: '8px 10px',
  border: `1px solid ${palette.neutral['10']}`,
  borderRadius: '6px',
  fontSize: 13,
  color: palette.secondary['100'],
  '& .meta': { fontSize: 11, color: palette.secondary['70'] },
  '& .name': { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
};

const isPdf = (attachment: Attachment) => attachment.content_type === 'application/pdf';

/**
 * An email as the desk reads it — received or sent: the subject, the text,
 * and its attachments. A PDF opens in the viewer in place; anything else
 * downloads. The bytes only ever come through `contentUrl`.
 */
export default function ReferralEmailContent({
  subject,
  text,
  attachments,
  contentUrl,
  onError,
}: {
  subject: string;
  text: string;
  attachments: readonly Attachment[];
  contentUrl: (index: number) => string;
  onError: (message: string) => void;
}) {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState<Attachment | null>(null);
  const [busy, setBusy] = useState(false);

  const run = (work: Promise<unknown>, fallback: string) => {
    setBusy(true);
    work.catch((e) => onError(describeApiError(e, fallback))).finally(() => setBusy(false));
  };
  const download = (attachment: Attachment) =>
    run(
      queryClient.fetchQuery(documentSignedUrlQuery(contentUrl(attachment.index))).then(({ url }) => window.location.assign(url)),
      'Could not download the attachment.',
    );
  const print = (attachment: Attachment) =>
    run(
      queryClient.fetchQuery(documentBlobQuery(contentUrl(attachment.index))).then((blob) => printPdfBlob(blob, attachment.name)),
      'Could not print the attachment.',
    );

  if (open) {
    return (
      <>
        <Box sx={mailBarSx}>
          <Box component="button" type="button" sx={backLinkSx} onClick={() => setOpen(null)}>
            <MaterialSymbol name="chevron_left" size={16} /> Back to the message
          </Box>
        </Box>
        <PdfViewer contentUrl={contentUrl(open.index)} title={open.name} busy={busy} onDownload={() => download(open)} onPrint={() => print(open)} />
      </>
    );
  }

  return (
    <>
      <Box sx={mailBarSx}>
        <Box component="span" sx={mailSubjectSx}>
          {subject || '(no subject)'}
        </Box>
      </Box>
      <Box component="article" sx={letterSx}>
        {text.trim() ? (
          text.split(/\n{2,}/).map((paragraph, index) => (
            <Box component="p" key={index} sx={{ whiteSpace: 'pre-line' }}>
              {paragraph}
            </Box>
          ))
        ) : (
          <Typography sx={{ fontSize: 13, color: palette.secondary['70'] }}>This email has no text.</Typography>
        )}
      </Box>
      {attachments.length ? (
        <Box component="section" sx={docsSx} aria-label="Attachments">
          <Typography sx={docsLeadSx}>
            {attachments.length} attachment{attachments.length === 1 ? '' : 's'}
          </Typography>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            {attachments.map((attachment) => (
              <Box key={attachment.index} sx={attachmentRowSx}>
                <MaterialSymbol name={isPdf(attachment) ? 'description' : 'attach_file'} size={18} color={palette.secondary['70']} />
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Box className="name">{attachment.name}</Box>
                  <Box className="meta">
                    {formatBytes(attachment.size_bytes)} · {attachment.content_type}
                  </Box>
                </Box>
                {isPdf(attachment) ? (
                  <CustomButton variant="outline" size="sm" sx={buttonSm} onClick={() => setOpen(attachment)}>
                    Open
                  </CustomButton>
                ) : null}
                <CustomButton variant="outline" size="sm" sx={buttonSm} disabled={busy} onClick={() => download(attachment)}>
                  Download
                </CustomButton>
              </Box>
            ))}
          </Box>
        </Box>
      ) : null}
    </>
  );
}
