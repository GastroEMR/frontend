import { Box } from '@mui/material';
import dayjs from '../../../lib/dayjs';
import { MaterialSymbol } from '../../../components/common';
import type { IncomingEmail } from '../../../sdk/schemas';
import { EMAIL_STATES, EMAIL_VIEWS, emailBadge, emailPatientNames, emailSender, type EmailView } from '../hooks/use-referral-emails';
import type { ReferralChannel } from '../types';
import { TonePill } from './referral-badges';
import { faxGlyphSx } from './referral-fax-styles';
import { pickEmpty } from '../../../components/common/common-table/empty-state';
import type { DateRange } from '../hooks/use-paged-list';
import { whenLabel } from './referral-format';
import ReferralQueueShell from './referral-queue-shell';
import { cardBodySx, cardFootSx, cardLineSx, cardNameSx, cardSx, cardTopSx, cardWhenSx, unreadDotSx } from './referral-queue-styles';

function EmailCard({ email, selected, today, onSelect }: { email: IncomingEmail; selected: boolean; today: string; onSelect: () => void }) {
  const badge = emailBadge(email);
  const unread = !email.is_read;
  const files = email.attachments.length;
  const names = emailPatientNames(email);
  return (
    <Box component="button" type="button" aria-current={selected || undefined} sx={cardSx(selected, unread)} onClick={onSelect}>
      <Box component="span" aria-hidden sx={faxGlyphSx(email.rejected_at ? 'problem' : 'new')}>
        <MaterialSymbol name="mail" size={16} />
      </Box>
      <Box sx={cardBodySx}>
        <Box sx={cardTopSx}>
          <Box component="span" className="card-text" sx={cardNameSx}>
            {emailSender(email)}
          </Box>
          {unread ? <Box aria-label="Unread" sx={unreadDotSx} /> : null}
          <TonePill tone={badge.tone} label={badge.label} />
          <Box component="span" sx={cardWhenSx}>
            {whenLabel(email.received_at, today)}
          </Box>
        </Box>
        <Box className="card-text" sx={cardLineSx(false)}>
          {names.length ? names.join(', ') : email.subject || '(no subject)'}
        </Box>
        <Box sx={cardFootSx}>
          {email.from_name ? `${email.from_email} · ` : ''}
          {files ? `${files} attachment${files === 1 ? '' : 's'}` : 'No attachments'}
        </Box>
      </Box>
    </Box>
  );
}

/** Left rail for Document In → Email: what Resend delivered, from the API. */
export default function ReferralEmailQueue(props: {
  emails: IncomingEmail[];
  loading: boolean;
  error: boolean;
  hasMore: boolean;
  loadingMore: boolean;
  onLoadMore: () => void;
  selectedUuid: string;
  onSelect: (uuid: string) => void;
  view: EmailView;
  onViewChange: (view: EmailView) => void;
  query: string;
  onQueryChange: (query: string) => void;
  state: string;
  onStateChange: (state: string) => void;
  range: DateRange;
  onRangeChange: (range: DateRange) => void;
  onChannelChange: (channel: ReferralChannel) => void;
}) {
  const today = dayjs().format('YYYY-MM-DD');
  const empty = props.query || props.state || props.range.from || props.range.to
    ? pickEmpty({ filtered: true }).title
    : props.view === 'unread'
      ? 'No unread emails.'
      : props.view === 'unassigned'
        ? 'Every email is filed to a patient or rejected.'
      : props.view === 'rejected'
        ? 'No rejected emails.'
        : 'No emails yet. Referrals sent to the practice\'s referrals address appear here.';

  return (
    <ReferralQueueShell
      channel="email"
      ariaLabel="Email queue"
      views={EMAIL_VIEWS}
      view={props.view}
      onViewChange={props.onViewChange}
      onQueryChange={props.onQueryChange}
      searchPlaceholder="Search by Email, Sender, Patient Name"
      statuses={EMAIL_STATES}
      status={props.state}
      onStatusChange={props.onStateChange}
      range={props.range}
      onRangeChange={props.onRangeChange}
      rangeLabel="Received"
      onChannelChange={props.onChannelChange}
      loading={props.loading}
      error={props.error}
      errorText="Could not load emails. Try again in a moment."
      empty={empty}
      count={props.emails.length}
      hasMore={props.hasMore}
      loadingMore={props.loadingMore}
      onLoadMore={props.onLoadMore}
    >
      {props.emails.map((email) => (
        <EmailCard key={email.uuid} email={email} today={today} selected={email.uuid === props.selectedUuid} onSelect={() => props.onSelect(email.uuid)} />
      ))}
    </ReferralQueueShell>
  );
}
