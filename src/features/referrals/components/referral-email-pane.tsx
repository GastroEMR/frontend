import { useState } from 'react';
import { Box, Menu, MenuItem, Typography } from '@mui/material';
import { CustomButton, MaterialSymbol } from '../../../components/common';
import { describeApiError } from '../../../lib/api-error';
import type { IncomingEmail } from '../../../sdk/schemas';
import { palette } from '../../../theme/palette';
import { emailAttachmentUrl, emailBadge, emailPatientNames, emailSender, useEmailActions } from '../hooks/use-referral-emails';
import { isDecided } from '../hooks/use-referral-faxes';
import { TonePill } from './referral-badges';
import { buttonSm } from './referral-control-styles';
import {
  addonCaretSx,
  addonItemSx,
  addonMenuPaperSx,
  addonSx,
  docActionsSx,
  docBodySx,
  docHeadSx,
  docKindSx,
  docMetaSx,
  docNameSx,
  docSx,
  emptySx,
  emptyTextSx,
  emptyTitleSx,
  mainSx,
} from './referral-document-pane-styles';
import ReferralEmailContent from './referral-email-content';
import ReferralEmailForwardDialog from './referral-email-forward-dialog';
import { bannerSx, faxGlyphSx, sentListSx } from './referral-fax-styles';
import { longWhen } from './referral-format';
import ReferralRejectDialog from './referral-reject-dialog';

/**
 * Centre pane for Document In → Email: one emailed referral — who sent it,
 * when, the message and its attachments. Forward sends it on; Reject turns it
 * down (and can tell the sender). The email stays in the queue either way.
 */
export default function ReferralEmailPane({
  email,
  onProcess,
  onSuccess,
  onError,
}: {
  email: IncomingEmail | null;
  /** Process document: the page opens the review screen, one tab per patient read from the email. */
  onProcess: (email: IncomingEmail) => void;
  onSuccess: (message: string) => void;
  onError: (message: string) => void;
}) {
  const [addonAnchor, setAddonAnchor] = useState<HTMLElement | null>(null);
  const [rejecting, setRejecting] = useState(false);
  const [forwarding, setForwarding] = useState(false);
  const actions = useEmailActions();

  if (!email) {
    return (
      <Box component="main" sx={mainSx}>
        <Box sx={emptySx}>
          <MaterialSymbol name="mail" size={32} color={palette.secondary['50']} />
          <Typography component="h2" sx={emptyTitleSx}>
            Select an email to view it
          </Typography>
          <Typography sx={emptyTextSx}>Pick an email from the queue to read it and route it on.</Typography>
        </Box>
      </Box>
    );
  }

  const badge = emailBadge(email);
  const rejected = Boolean(email.rejected_at);
  const names = emailPatientNames(email);
  // Nothing left to convert once every patient read from it is filed or turned down.
  const converted = email.patients.length > 0 && email.patients.every((entry) => entry.patient);
  const undecided = email.patients.length === 0 || email.patients.some((entry) => !isDecided(entry));
  const close = (then: () => void) => () => {
    setAddonAnchor(null);
    then();
  };
  const menu = [
    { id: 'forward', label: 'Forward referral', disabled: false, act: close(() => setForwarding(true)) },
    {
      id: 'unread',
      label: 'Mark as unread',
      disabled: !email.is_read,
      act: close(() => void actions.markRead(email.uuid, false).catch((e) => onError(describeApiError(e, 'Could not mark the email unread.')))),
    },
    { id: 'reject', label: 'Reject referral', disabled: rejected || !undecided, act: close(() => setRejecting(true)), destructive: true },
  ];

  return (
    <Box component="main" sx={mainSx}>
      <Box sx={docSx}>
        <Box component="header" sx={docHeadSx}>
          <Box component="span" aria-hidden sx={{ ...faxGlyphSx(rejected ? 'problem' : 'new'), width: 34, height: 34 }}>
            <MaterialSymbol name="mail" size={18} />
          </Box>
          <Box sx={{ minWidth: 0 }}>
            <Box component="h2" sx={{ ...docNameSx, m: 0 }}>
              {emailSender(email)}
              <Box component="span" sx={docKindSx}>Document In</Box>
              <TonePill tone={badge.tone} label={badge.label} />
            </Box>
            <Box component="dl" sx={{ ...docMetaSx, m: 0 }}>
              <div>
                <dt>From</dt>
                <dd>{email.from_email || '—'}</dd>
              </div>
              <div>
                <dt>Received</dt>
                <dd>{longWhen(email.received_at)}</dd>
              </div>
              {names.length ? (
                <div>
                  <dt>{names.length === 1 ? 'Patient' : `${names.length} patients`}</dt>
                  <dd>{names.join(', ')}</dd>
                </div>
              ) : null}
            </Box>
          </Box>
          <Box sx={{ flex: 1 }} />
          <Box sx={docActionsSx}>
          <CustomButton
            variant="outline"
            size="sm"
            icon={<MaterialSymbol name="description" size={16} />}
            sx={buttonSm}
            disabled={rejected || converted}
            onClick={() => onProcess(email)}
          >
            Process document
          </CustomButton>
          <Box sx={addonSx}>
            <CustomButton
              variant="primary"
              size="sm"
              icon={<MaterialSymbol name="add" size={16} />}
              sx={{ ...buttonSm, borderTopRightRadius: 0, borderBottomRightRadius: 0 }}
              disabled={rejected}
              onClick={(e) => setAddonAnchor(e.currentTarget)}
            >
              Add on
            </CustomButton>
            <Box
              component="button"
              type="button"
              aria-label="More email actions"
              aria-haspopup="true"
              aria-expanded={Boolean(addonAnchor)}
              sx={addonCaretSx}
              disabled={rejected}
              onClick={(e) => setAddonAnchor(e.currentTarget)}
            >
              <MaterialSymbol name="keyboard_arrow_down" size={18} />
            </Box>
            <Menu
              anchorEl={addonAnchor}
              open={Boolean(addonAnchor)}
              onClose={() => setAddonAnchor(null)}
              anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
              transformOrigin={{ vertical: 'top', horizontal: 'right' }}
              slotProps={{ paper: { sx: addonMenuPaperSx } }}
              transitionDuration={0}
            >
              {menu.map((item) => (
                <MenuItem key={item.id} sx={addonItemSx(Boolean(item.destructive))} disabled={item.disabled} onClick={item.act}>
                  {item.label}
                </MenuItem>
              ))}
            </Menu>
          </Box>
          </Box>
        </Box>

        {rejected ? (
          <Box role="alert" sx={bannerSx('critical')}>
            <MaterialSymbol name="error" size={16} />
            <span>
              <strong>Rejected{email.rejected_by_name ? ` by ${email.rejected_by_name}` : ''}:</strong> {email.rejection_reason}
            </span>
          </Box>
        ) : null}
        {email.outgoing.length ? (
          <Box sx={sentListSx} aria-label="Emails sent from this one">
            {email.outgoing.map((row) => (
              <Box key={row.uuid} className={row.status === 'FAILED' ? 'failed' : undefined}>
                <MaterialSymbol name={row.status === 'FAILED' ? 'error' : 'send'} size={14} />{' '}
                {row.kind === 'FORWARD' ? 'Forwarded' : 'Rejection notice sent'} to {row.to_emails.join(', ')} · {longWhen(row.created_at)}
                {row.sent_by_name ? ` · ${row.sent_by_name}` : ''} · {row.status === 'FAILED' ? `Failed — ${row.error}` : 'Sent'}
              </Box>
            ))}
          </Box>
        ) : null}

        <Box sx={docBodySx}>
          <ReferralEmailContent
            key={email.uuid}
            subject={email.subject}
            text={email.text}
            attachments={email.attachments}
            contentUrl={(index) => emailAttachmentUrl(email.uuid, index)}
            onError={onError}
          />
        </Box>
      </Box>

      {rejecting ? (
        <ReferralRejectDialog
          senderLabel={email.from_email ? `Notify the sender by email at ${email.from_email}` : undefined}
          onCancel={() => setRejecting(false)}
          onConfirm={(reason, note, notifySender) => {
            setRejecting(false);
            actions
              .reject(email.uuid, reason, note, notifySender)
              .then((updated) => {
                const notice = notifySender ? updated?.outgoing.find((row) => row.kind === 'REJECT_NOTICE') : undefined;
                if (notice?.status === 'FAILED') onError(`Referral rejected, but the notice was not sent — ${notice.error}`);
                else onSuccess(`Referral rejected — ${reason}.${notice ? ' The sender has been emailed.' : ''}`);
              })
              .catch((e) => onError(describeApiError(e, 'Could not reject the referral.')));
          }}
        />
      ) : null}
      {forwarding ? (
        <ReferralEmailForwardDialog
          email={email}
          onClose={() => setForwarding(false)}
          onSent={(message) => {
            setForwarding(false);
            onSuccess(message);
          }}
        />
      ) : null}
    </Box>
  );
}
