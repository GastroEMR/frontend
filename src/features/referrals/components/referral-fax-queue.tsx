import { Box } from '@mui/material';
import dayjs from '../../../lib/dayjs';
import { MaterialSymbol } from '../../../components/common';
import { formatPhone } from '../../../lib/formatters';
import type { IncomingFax } from '../../../sdk/schemas';
import { FAX_STATES, FAX_VIEWS, faxBadge, faxExtract, faxPatientNames, type FaxView } from '../hooks/use-referral-faxes';
import type { ReferralChannel } from '../types';
import { AGENT_BADGE, AGENT_FAXES, AGENT_VIEWS, HAS_FAX_AGENT, type FaxAgent } from '../hooks/use-fax-agent';
import { DESK_VIEWS, HAS_FAX_DESK, type FaxDesk } from '../hooks/use-fax-desk';
import { BucketChips, FaxDeskLine } from './referral-fax-desk';
import { AgentPill, StatPill, TonePill } from './referral-badges';
import { cardProblemSx, faxGlyphSx } from './referral-fax-styles';
import type { DateRange } from '../hooks/use-paged-list';
import { pickEmpty } from '../../../components/common/common-table/empty-state';
import { whenLabel } from './referral-format';
import ReferralQueueShell from './referral-queue-shell';
import { cardBodySx, cardFootSx, cardLineSx, cardNameSx, cardSx, cardTopSx, cardWhenSx, unreadDotSx } from './referral-queue-styles';

/** One fax, however many patients it carries: named by the number it came from. */
function FaxCard({ fax, agent, desk, selected, today, onSelect }: { fax: IncomingFax; agent: FaxAgent; desk: FaxDesk; selected: boolean; today: string; onSelect: () => void }) {
  const badge = faxBadge(fax);
  const agentFax = agent.find(fax);
  const agentState = agent.status(fax);
  const unread = !fax.is_read;
  const problem = fax.status === 'FAILED' || fax.status === 'REJECTED';
  // Nobody has a name until the agent has read the fax.
  const reading = agentState === 'working';
  const names = reading ? [] : faxPatientNames(fax);
  const urgent = Boolean(agentFax?.alert) || fax.patients.some((entry) => faxExtract(entry).urgent);

  return (
    <Box component="button" type="button" aria-current={selected || undefined} sx={cardSx(selected, unread)} onClick={onSelect}>
      <Box component="span" aria-hidden sx={faxGlyphSx(problem ? 'problem' : fax.status === 'COMPLETED' ? 'new' : 'muted')}>
        <MaterialSymbol name={problem ? 'error' : 'print'} size={16} />
      </Box>
      <Box sx={cardBodySx}>
        <Box sx={cardTopSx}>
          <Box component="span" className="card-text" sx={cardNameSx}>
            {fax.sender_fax_number ? formatPhone(fax.sender_fax_number) : 'Unknown sender'}
          </Box>
          {unread ? <Box aria-label="Unread" sx={unreadDotSx} /> : null}
          {urgent ? <StatPill /> : null}
          {agentState ? <AgentPill {...AGENT_BADGE[agentState]} /> : <TonePill tone={badge.tone} label={badge.label} />}
          <Box component="span" sx={cardWhenSx}>
            {whenLabel(fax.received_at, today)}
          </Box>
        </Box>
        <Box className="card-text" sx={cardLineSx(false)}>
          {names.length ? names.join(', ') : fax.subject || 'Referral from referring provider'}
        </Box>
        <Box sx={cardFootSx}>
          {reading ? 'The agent is reading it' : agentFax ? agentFax.line : names.length > 1 ? `${names.length} patients` : null}
          {(agentFax || names.length > 1) && fax.page_count ? ' · ' : null}
          {fax.page_count ? `${fax.page_count} document${fax.page_count === 1 ? '' : 's'}` : null}
        </Box>
        {HAS_FAX_DESK && agentFax && !reading ? <FaxDeskLine fax={agentFax} desk={desk} /> : null}
        {problem && fax.failure_reason ? <Box sx={cardProblemSx}>{fax.failure_reason}</Box> : null}
      </Box>
    </Box>
  );
}

/** Left rail for Document In → Fax: SRFax faxes from the API. */
export default function ReferralFaxQueue(props: {
  faxes: IncomingFax[];
  agent: FaxAgent;
  desk: FaxDesk;
  bucket: string;
  onBucketChange: (bucket: string) => void;
  loading: boolean;
  error: boolean;
  hasMore: boolean;
  loadingMore: boolean;
  onLoadMore: () => void;
  selectedUuid: string;
  onSelect: (uuid: string) => void;
  view: FaxView;
  onViewChange: (view: FaxView) => void;
  query: string;
  onQueryChange: (query: string) => void;
  state: string;
  onStateChange: (state: string) => void;
  range: DateRange;
  onRangeChange: (range: DateRange) => void;
  onChannelChange: (channel: ReferralChannel) => void;
}) {
  const today = dayjs().format('YYYY-MM-DD');
  // One message whether a search or a filter found nothing.
  const empty = pickEmpty({ filtered: !!(props.query || props.range.from || props.range.to || props.state) }).title;

  return (
    <ReferralQueueShell
      channel="fax"
      ariaLabel="Fax queue"
      views={HAS_FAX_AGENT ? [...AGENT_VIEWS, ...DESK_VIEWS] : FAX_VIEWS}
      below={HAS_FAX_DESK ? <BucketChips faxes={AGENT_FAXES.filter(({ stopped }) => stopped !== 'filtered')} desk={props.desk} bucket={props.bucket} onBucketChange={props.onBucketChange} /> : null}
      view={props.view}
      onViewChange={props.onViewChange}
      onQueryChange={props.onQueryChange}
      searchPlaceholder="Search by Fax No, Patient Name"
      statuses={FAX_STATES}
      status={props.state}
      onStatusChange={props.onStateChange}
      range={props.range}
      onRangeChange={props.onRangeChange}
      rangeLabel="Received"
      onChannelChange={props.onChannelChange}
      loading={props.loading}
      error={props.error}
      errorText="Could not load faxes. Try again in a moment."
      empty={empty}
      count={props.faxes.length}
      hasMore={props.hasMore}
      loadingMore={props.loadingMore}
      onLoadMore={props.onLoadMore}
    >
      {props.faxes.map((fax) => (
        <FaxCard key={fax.uuid} fax={fax} agent={props.agent} desk={props.desk} today={today} selected={fax.uuid === props.selectedUuid} onSelect={() => props.onSelect(fax.uuid)} />
      ))}
    </ReferralQueueShell>
  );
}
