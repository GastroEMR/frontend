import { Box, Typography } from '@mui/material';
import dayjs from '../../../lib/dayjs';
import { pickEmpty } from '../../../components/common/common-table/empty-state';
import type { DateRange } from '../hooks/use-paged-list';
import { MaterialSymbol } from '../../../components/common';
import type { OutgoingEmail } from '../../../sdk/schemas';
import { palette } from '../../../theme/palette';
import { EMAIL_KIND_LABEL, SENT_EMAIL_VIEWS, sentEmailAttachmentUrl, sentEmailBadge, type SentEmailView } from '../hooks/use-sent-emails';
import type { ReferralChannel } from '../types';
import { TonePill } from './referral-badges';
import {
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
import { bannerSx, cardProblemSx, faxGlyphSx } from './referral-fax-styles';
import { longWhen, whenLabel } from './referral-format';
import ReferralQueueShell from './referral-queue-shell';
import { cardBodySx, cardFootSx, cardLineSx, cardNameSx, cardSx, cardTopSx, cardWhenSx } from './referral-queue-styles';

/* --- Document Out → Email: the queue and the pane, both read-only — it has left. --- */

function SentEmailCard({ email, selected, today, onSelect }: { email: OutgoingEmail; selected: boolean; today: string; onSelect: () => void }) {
  const badge = sentEmailBadge(email);
  const failed = email.status === 'FAILED';
  const files = email.attachments.length;
  return (
    <Box component="button" type="button" aria-current={selected || undefined} sx={cardSx(selected)} onClick={onSelect}>
      <Box component="span" aria-hidden sx={faxGlyphSx(failed ? 'problem' : 'new')}>
        <MaterialSymbol name={failed ? 'error' : 'send'} size={16} />
      </Box>
      <Box sx={cardBodySx}>
        <Box sx={cardTopSx}>
          <Box component="span" sx={cardNameSx}>{email.to_emails.join(', ')}</Box>
          <TonePill tone={badge.tone} label={badge.label} />
          <Box component="span" sx={cardWhenSx}>{whenLabel(email.created_at, today)}</Box>
        </Box>
        <Box sx={cardLineSx(false)}>{email.subject || EMAIL_KIND_LABEL[email.kind]}</Box>
        <Box sx={cardFootSx}>
          {EMAIL_KIND_LABEL[email.kind]}
          {files ? ` · ${files} attachment${files === 1 ? '' : 's'}` : ''}
          {email.sent_by_name ? ` · ${email.sent_by_name}` : ''}
        </Box>
        {failed && email.error ? <Box sx={cardProblemSx}>{email.error}</Box> : null}
      </Box>
    </Box>
  );
}

export function ReferralSentEmailQueue(props: {
  emails: OutgoingEmail[];
  loading: boolean;
  error: boolean;
  hasMore: boolean;
  loadingMore: boolean;
  onLoadMore: () => void;
  selectedUuid: string;
  onSelect: (uuid: string) => void;
  view: SentEmailView;
  onViewChange: (view: SentEmailView) => void;
  query: string;
  onQueryChange: (query: string) => void;
  range: DateRange;
  onRangeChange: (range: DateRange) => void;
  onChannelChange: (channel: ReferralChannel) => void;
}) {
  const today = dayjs().format('YYYY-MM-DD');
  const empty = props.query || props.range.from || props.range.to
    ? pickEmpty({ filtered: true }).title
    : props.view === 'failed'
      ? 'No failed emails.'
      : 'Nothing sent yet. Use Create Document Out to send an email.';
  return (
    <ReferralQueueShell
      channel="email"
      ariaLabel="Sent emails"
      views={SENT_EMAIL_VIEWS}
      view={props.view}
      onViewChange={props.onViewChange}
      onQueryChange={props.onQueryChange}
      range={props.range}
      onRangeChange={props.onRangeChange}
      rangeLabel="Sent"
      onChannelChange={props.onChannelChange}
      loading={props.loading}
      error={props.error}
      errorText="Could not load sent emails. Try again in a moment."
      empty={empty}
      count={props.emails.length}
      hasMore={props.hasMore}
      loadingMore={props.loadingMore}
      onLoadMore={props.onLoadMore}
    >
      {props.emails.map((email) => (
        <SentEmailCard key={email.uuid} email={email} today={today} selected={email.uuid === props.selectedUuid} onSelect={() => props.onSelect(email.uuid)} />
      ))}
    </ReferralQueueShell>
  );
}

export function ReferralSentEmailPane({ email, onError }: { email: OutgoingEmail | null; onError: (message: string) => void }) {
  if (!email) {
    return (
      <Box component="main" sx={mainSx}>
        <Box sx={emptySx}>
          <MaterialSymbol name="send" size={32} color={palette.secondary['50']} />
          <Typography component="h2" sx={emptyTitleSx}>
            Select a sent email to view it
          </Typography>
          <Typography sx={emptyTextSx}>Pick an email from the list to see what was sent and to whom.</Typography>
        </Box>
      </Box>
    );
  }
  const badge = sentEmailBadge(email);
  const facts: [string, string][] = [
    ['Sent', longWhen(email.created_at)],
    ['By', email.sent_by_name],
    ['Cc', email.cc_emails.join(', ')],
    ['Note', email.note],
  ];
  return (
    <Box component="main" sx={mainSx}>
      <Box sx={docSx}>
        <Box component="header" sx={docHeadSx}>
          <Box component="span" aria-hidden sx={{ ...faxGlyphSx(email.status === 'FAILED' ? 'problem' : 'new'), width: 34, height: 34 }}>
            <MaterialSymbol name="send" size={18} />
          </Box>
          <Box sx={{ minWidth: 0 }}>
            <Box component="h2" sx={{ ...docNameSx, m: 0 }}>
              To {email.to_emails.join(', ')}
              <Box component="span" sx={docKindSx}>{EMAIL_KIND_LABEL[email.kind]}</Box>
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
        {email.status === 'FAILED' ? (
          <Box role="alert" sx={bannerSx('critical')}>
            <MaterialSymbol name="error" size={16} />
            <span>
              <strong>This email was not sent:</strong> {email.error || 'no reason was given.'}
            </span>
          </Box>
        ) : null}
        <Box sx={docBodySx}>
          <ReferralEmailContent
            key={email.uuid}
            subject={email.subject}
            text={email.body}
            attachments={email.attachments}
            contentUrl={(index) => sentEmailAttachmentUrl(email.uuid, index)}
            onError={onError}
          />
        </Box>
      </Box>
    </Box>
  );
}
