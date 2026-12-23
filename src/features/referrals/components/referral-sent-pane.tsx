import { useState } from 'react';
import { Box, Typography } from '@mui/material';
import { CustomButton, MaterialSymbol } from '../../../components/common';
import PermissionGate from '../../auth/components/permission-gate';
import { describeApiError } from '../../../lib/api-error';
import { formatPhone } from '../../../lib/formatters';
import type { SentFax } from '../../../sdk/schemas';
import { palette } from '../../../theme/palette';
import { KIND_LABEL, localNumber, sentBadge, sentContentUrl, useSentFaxActions } from '../hooks/use-sent-faxes';
import { TonePill } from './referral-badges';
import ReferralResendDialog from './referral-resend-dialog';
import {
  docBodySx,
  docHeadSx,
  docKindSx,
  docMetaSx,
  docNameSx,
  docNoteSx,
  docSx,
  emptySx,
  emptyTextSx,
  emptyTitleSx,
  mainSx,
} from './referral-document-pane-styles';
import { PdfViewer } from './referral-fax-pane';
import { bannerActionSx, bannerSx, faxGlyphSx, framePlaceholderSx, frameSx } from './referral-fax-styles';
import { longWhen } from './referral-format';

/** Resending goes out through Document Out, so it takes Send a Fax's code. */
const RESEND_PERMISSION = 'referrals.send_referral_out';

/**
 * Centre pane for Document Out → Fax: one sent fax — the details it went out
 * with, and the PDF exactly as SRFax was given it. A fax that was not
 * delivered can be resent once (a new fax, linked both ways); a failed resend
 * is resent in turn.
 */
export default function ReferralSentPane({
  fax,
  onError,
  onSuccess,
  onOpen,
}: {
  fax: SentFax | null;
  onError: (message: string) => void;
  onSuccess: (message: string) => void;
  /** Show another sent fax: the resend of this one, or the fax this one resends. */
  onOpen: (uuid: string) => void;
}) {
  const actions = useSentFaxActions();
  const [busy, setBusy] = useState(false);
  const [resending, setResending] = useState(false);

  if (!fax) {
    return (
      <Box component="main" sx={mainSx}>
        <Box sx={emptySx}>
          <MaterialSymbol name="send" size={32} color={palette.secondary['50']} />
          <Typography component="h2" sx={emptyTitleSx}>
            Select a sent fax to view it
          </Typography>
          <Typography sx={emptyTextSx}>Pick a fax from the list to see what was sent and to whom.</Typography>
        </Box>
      </Box>
    );
  }

  const badge = sentBadge(fax);
  const run = (action: (uuid: string) => Promise<unknown>) => () => {
    setBusy(true);
    action(fax.uuid)
      .catch((e) => onError(describeApiError(e, 'Could not open the fax.')))
      .finally(() => setBusy(false));
  };
  const facts: [string, string][] = [
    ['Sent', longWhen(fax.created_at)],
    ['Delivered', fax.sent_at ? longWhen(fax.sent_at) : ''],
    ['Last checked', fax.status === 'QUEUED' && fax.status_checked_at ? longWhen(fax.status_checked_at) : ''],
    ['By', fax.sent_by_name],
    ['Patient', fax.patient_names.join(', ')],
    ['Recipient', fax.recipient_name],
    ['Reference', fax.reference],
    ['Retries', fax.retries === null || fax.retries === undefined ? '' : String(fax.retries)],
    ['Pages', fax.page_count ? String(fax.page_count) : ''],
    ['SRFax ID', fax.srfax_fax_id],
  ];

  return (
    <Box component="main" sx={mainSx}>
      <Box sx={docSx}>
        <Box component="header" sx={docHeadSx}>
          <Box component="span" aria-hidden sx={{ ...faxGlyphSx(fax.status === 'FAILED' ? 'problem' : 'new'), width: 34, height: 34 }}>
            <MaterialSymbol name="send" size={18} />
          </Box>
          <Box sx={{ minWidth: 0 }}>
            <Box component="h2" sx={{ ...docNameSx, m: 0 }}>
              To {formatPhone(localNumber(fax.to_number))}
              <Box component="span" sx={docKindSx}>{KIND_LABEL[fax.kind]}</Box>
              <TonePill tone={badge.tone} label={badge.label} />
            </Box>
            <Box component="dl" sx={{ ...docMetaSx, m: 0, flexWrap: 'wrap' }}>
              {facts
                .filter(([, value]) => value)
                .map(([label, value]) => (
                  <div key={label}>
                    <dt>{label}</dt>
                    <dd>{value}</dd>
                  </div>
                ))}
            </Box>
          </Box>
        </Box>

        {fax.status === 'FAILED' ? (
          <Box role="alert" sx={bannerSx('critical')}>
            <MaterialSymbol name="error" size={16} />
            <span>
              <strong>This fax was not delivered:</strong> {fax.error || 'SRFax gave no reason.'}
              {fax.resend ? ` It was resent — ${sentBadge(fax.resend).label.toLowerCase()}.` : null}
            </span>
            <Box sx={bannerActionSx}>
              {fax.resend ? (
                <CustomButton variant="outline" size="sm" onClick={() => onOpen(fax.resend!.uuid)}>
                  View resend
                </CustomButton>
              ) : fax.has_document || fax.kind === 'FORWARD' ? (
                <PermissionGate permission={RESEND_PERMISSION}>
                  <CustomButton
                    variant="primary"
                    size="sm"
                    icon={<MaterialSymbol name="send" size={16} />}
                    onClick={() => setResending(true)}
                  >
                    Resend
                  </CustomButton>
                </PermissionGate>
              ) : null}
            </Box>
          </Box>
        ) : null}
        {fax.resent_from ? (
          <Box sx={bannerSx('info')}>
            <MaterialSymbol name="link" size={16} />
            <span>This is a resend of a fax that was not delivered.</span>
            <Box sx={bannerActionSx}>
              <CustomButton variant="outline" size="sm" onClick={() => onOpen(fax.resent_from!)}>
                View original
              </CustomButton>
            </Box>
          </Box>
        ) : null}
        {resending ? (
          <ReferralResendDialog
            fax={fax}
            onClose={() => setResending(false)}
            onSent={(resent, message) => {
              setResending(false);
              onSuccess(message);
              onOpen(resent.uuid);
            }}
          />
        ) : null}

        <Box sx={docBodySx}>
          {fax.has_document ? (
            <PdfViewer
              key={fax.uuid}
              contentUrl={sentContentUrl(fax.uuid)}
              title={fax.file_names.join(', ') || 'Sent fax'}
              first={1}
              last={fax.page_count ?? 1}
              busy={busy}
              onDownload={run(actions.download)}
              onPrint={run(actions.print)}
            />
          ) : (
            <Box sx={frameSx}>
              <Box sx={framePlaceholderSx}>SRFax has no document for this fax.</Box>
            </Box>
          )}
        </Box>
        {fax.note ? (
          <Box sx={docNoteSx}>
            <Typography component="h3" sx={{ fontSize: 13, fontWeight: 600, m: 0, mb: 0.5 }}>Comments</Typography>
            {fax.note}
          </Box>
        ) : null}
      </Box>
    </Box>
  );
}
