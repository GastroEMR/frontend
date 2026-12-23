import { Box } from '@mui/material';
import dayjs from '../../../lib/dayjs';
import { MaterialSymbol } from '../../../components/common';
import { formatPhone } from '../../../lib/formatters';
import type { SentFax } from '../../../sdk/schemas';
import { KIND_LABEL, SENT_VIEWS, localNumber, sentBadge, type SentView } from '../hooks/use-sent-faxes';
import type { ReferralChannel } from '../types';
import { TonePill } from './referral-badges';
import { cardProblemSx, faxGlyphSx } from './referral-fax-styles';
import { pickEmpty } from '../../../components/common/common-table/empty-state';
import type { DateRange } from '../hooks/use-paged-list';
import { whenLabel } from './referral-format';
import ReferralQueueShell from './referral-queue-shell';
import { cardBodySx, cardFootSx, cardLineSx, cardNameSx, cardSx, cardTopSx, cardWhenSx } from './referral-queue-styles';

/** One fax that left: the number it went to, who/what for, and whether SRFax took it. */
function SentCard({ fax, selected, today, onSelect }: { fax: SentFax; selected: boolean; today: string; onSelect: () => void }) {
  const badge = sentBadge(fax);
  const failed = fax.status === 'FAILED';
  const pages = fax.page_count ?? 0;
  return (
    <Box component="button" type="button" aria-current={selected || undefined} sx={cardSx(selected)} onClick={onSelect}>
      <Box component="span" aria-hidden sx={faxGlyphSx(failed ? 'problem' : 'new')}>
        <MaterialSymbol name={failed ? 'error' : 'send'} size={16} />
      </Box>
      <Box sx={cardBodySx}>
        <Box sx={cardTopSx}>
          <Box component="span" sx={cardNameSx}>{formatPhone(localNumber(fax.to_number))}</Box>
          <TonePill tone={badge.tone} label={badge.label} />
          <Box component="span" sx={cardWhenSx}>{whenLabel(fax.created_at, today)}</Box>
        </Box>
        <Box sx={cardLineSx(false)}>
          {/* The patients first: a search by patient name matched on them. */}
          {[fax.patient_names.join(', '), fax.recipient_name, fax.reference && `Ref ${fax.reference}`].filter(Boolean).join(' · ')
            || KIND_LABEL[fax.kind]}
        </Box>
        <Box sx={cardFootSx}>
          {KIND_LABEL[fax.kind]}
          {pages ? ` · ${pages} page${pages === 1 ? '' : 's'}` : ''}
          {fax.sent_by_name ? ` · ${fax.sent_by_name}` : ''}
        </Box>
        {failed && fax.error ? <Box sx={cardProblemSx}>{fax.error}</Box> : null}
      </Box>
    </Box>
  );
}

/** The Status filter's options: every tab but All. */
const SENT_STATUSES = SENT_VIEWS.filter((v) => v.id !== 'all').map((v) => ({ value: v.id, label: v.label }));

/** Left rail for Document Out → Fax: everything sent through SRFax, from the API. */
export default function ReferralSentQueue(props: {
  faxes: SentFax[];
  loading: boolean;
  error: boolean;
  hasMore: boolean;
  loadingMore: boolean;
  onLoadMore: () => void;
  selectedUuid: string;
  onSelect: (uuid: string) => void;
  view: SentView;
  onViewChange: (view: SentView) => void;
  query: string;
  onQueryChange: (query: string) => void;
  range: DateRange;
  onRangeChange: (range: DateRange) => void;
  onChannelChange: (channel: ReferralChannel) => void;
}) {
  const today = dayjs().format('YYYY-MM-DD');
  // Same wording as every other table ("No records found").
  // One message whether a search or a filter found nothing.
  const empty = pickEmpty({ filtered: !!(props.query || props.range.from || props.range.to || props.view !== 'all') }).title;

  return (
    <ReferralQueueShell
      channel="fax"
      ariaLabel="Sent faxes"
      views={SENT_VIEWS}
      view={props.view}
      onViewChange={props.onViewChange}
      onQueryChange={props.onQueryChange}
      searchPlaceholder="Search by Fax No, Patient Name"
      // The Status filter and the Queued / Sent / Failed tabs are one setting, so they can never disagree.
      statuses={SENT_STATUSES}
      status={props.view === 'all' ? '' : props.view}
      onStatusChange={(status) => props.onViewChange((status || 'all') as SentView)}
      range={props.range}
      onRangeChange={props.onRangeChange}
      rangeLabel="Sent"
      onChannelChange={props.onChannelChange}
      loading={props.loading}
      error={props.error}
      errorText="Could not load sent faxes. Try again in a moment."
      empty={empty}
      count={props.faxes.length}
      hasMore={props.hasMore}
      loadingMore={props.loadingMore}
      onLoadMore={props.onLoadMore}
    >
      {props.faxes.map((fax) => (
        <SentCard key={fax.uuid} fax={fax} today={today} selected={fax.uuid === props.selectedUuid} onSelect={() => props.onSelect(fax.uuid)} />
      ))}
    </ReferralQueueShell>
  );
}
