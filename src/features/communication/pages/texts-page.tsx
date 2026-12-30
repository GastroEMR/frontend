import { Box, Typography } from '@mui/material';
import { useSearchParams } from 'react-router-dom';
import { CustomButton, CustomInput, MaterialSymbol } from '../../../components/common';
import { useSnackbar } from '../../../hooks/use-snackbar';
import { palette } from '../../../theme/palette';
import { NAVBAR_HEIGHT } from '../../navbar';
import PermissionGate from '../../auth/components/permission-gate';
import { buttonMd } from '../../referrals/components/referral-control-styles';
import { agentBodySx, quietSx, titleSx } from '../../referrals/components/referral-fax-agent-styles';
import AgentQueueList from '../components/agent-queue-list';
import CommunicationSections from '../components/communication-sections';
import TextThreadAgent, { TextThreadMessages } from '../components/text-thread-agent';
import { bodySx, cardSx, messageHeadSx } from '../components/voicemail-styles';
import { LATE_FEE, type TextThread } from '../data/text-agent-data';
import { TEXT_BADGE, TEXT_THREADS, TEXT_VIEWS, aiCalled, textStatus, useTextAgent } from '../hooks/use-text-agent';

/** The open thread, in the URL so Back returns to the list. */
const THREAD_PARAM = 'thread';

/** When the thread last moved: its last text, or the checkout a review request waits on. */
const lastAt = (thread: TextThread) => thread.messages.at(-1)?.at ?? (thread.kind === 'review' ? thread.checkedOut : thread.visitAt);

/**
 * Texts: patients who replied to a reminder that they cannot come, with the times the rescheduling agent offered, and
 * the review requests sent after visits. A design on sample threads (`data/text-agent-data.ts`), on the dummy data
 * only: what is done here changes this screen only.
 */
export default function TextsPage() {
  const run = useTextAgent();
  const { showSuccess, snackbar } = useSnackbar();
  const [params, setParams] = useSearchParams();
  const reviewsOn = !run.state.reviewsOff;
  const open = TEXT_THREADS.find(({ id }) => id === params.get(THREAD_PARAM));
  // Newest first, as on every list.
  const rows = [...TEXT_THREADS].sort((a, b) => lastAt(b).localeCompare(lastAt(a))).map((thread) => {
    const status = textStatus(thread, run.state);
    return {
      id: thread.id, name: thread.patient, phone: thread.phone, at: lastAt(thread), line: thread.later ?? thread.visit, badge: TEXT_BADGE[status],
      icon: thread.kind === 'review' ? 'star' as const : 'event' as const,
      foot: [thread.kind === 'review' ? 'Review request' : 'Reschedule', ...(aiCalled(thread) ? ['AI call'] : [])], problem: status === 'person' || status === 'reply',
      view: TEXT_VIEWS.find(({ has }) => has?.includes(status))?.id ?? '',
    };
  });

  return (
    <Box sx={{ height: `calc(100dvh - ${NAVBAR_HEIGHT}px)`, display: 'flex', flexDirection: 'column', gap: 2, px: { xs: 2, sm: 4 }, py: { xs: 2, sm: 3 } }}>
      <Box sx={{ flexShrink: 0 }}><CommunicationSections value="texts" /></Box>
      <Box sx={bodySx}>
        <Box component="aside" aria-label="Texts" sx={[cardSx, { width: { xs: '100%', md: 340 }, flexShrink: 0, display: { xs: open ? 'none' : 'flex', md: 'flex' } }] as never}>
          <AgentQueueList label="Text" rows={rows} views={TEXT_VIEWS} selected={open?.id} onSelect={(id) => setParams({ [THREAD_PARAM]: id })} />
          {/* The practice's late cancellation fee. On the real API it is the fee of the cancellation policy in Settings. */}
          <Box sx={{ flexShrink: 0, display: 'flex', alignItems: 'center', gap: 1, px: 2, py: 1.25, borderTop: `1px solid ${palette.neutral['10']}` }}>
            <Box component="span" sx={[quietSx, { flex: 1 }] as never}>Late cancellation fee, in dollars. Suggested default: ${LATE_FEE}.</Box>
            <PermissionGate permission="settings.edit_cancellation_policy">
              <Box sx={{ width: 84 }}>
                <CustomInput name="late-fee" placeholder="Amount" ariaLabel="Late cancellation fee in dollars" isNumeric maxValue={10000} bgWhite value={run.state.lateFee ?? LATE_FEE} onChange={(event) => run.setLateFee(Number(event.target.value))} />
              </Box>
            </PermissionGate>
          </Box>
          {/* The switch for the whole practice. One visit is left out at check-out, with the box on the check-out step. */}
          <Box sx={{ flexShrink: 0, display: 'flex', alignItems: 'center', gap: 1, px: 2, py: 1.25, borderTop: `1px solid ${palette.neutral['10']}` }}>
            <Box component="span" sx={[quietSx, { flex: 1 }] as never}>Review requests are {reviewsOn ? 'on' : 'off'} for the practice.</Box>
            <PermissionGate permission="users.edit_role_permissions">
              <CustomButton variant="outline" size="sm" onClick={() => { run.setReviews(!reviewsOn); showSuccess(reviewsOn ? 'Review requests turned off. Nothing scheduled goes out.' : 'Review requests turned on.'); }}>{reviewsOn ? 'Turn off' : 'Turn on'}</CustomButton>
            </PermissionGate>
          </Box>
        </Box>
        <Box component="main" sx={[cardSx, { flex: 1, minWidth: 0, display: { xs: open ? 'flex' : 'none', md: 'flex' } }] as never}>
          {open ? (
            <>
              <Box sx={messageHeadSx}>
                <Box sx={{ display: { md: 'none' } }}>
                  <CustomButton variant="outline" sx={buttonMd} onClick={() => setParams({})}>Back to list</CustomButton>
                </Box>
                <Typography component="h2" sx={titleSx}>{open.patient}</Typography>
                <Box component="span" sx={quietSx}>{open.kind === 'review' ? 'Review request' : 'Reschedule'} · {open.phone}</Box>
              </Box>
              <Box sx={agentBodySx}>
                <TextThreadMessages key={`${open.id} texts`} thread={open} movedAt={run.state.moved[open.id] ?? run.state.alone[open.id]} />
                <TextThreadAgent key={`${open.id} agent`} thread={open} status={textStatus(open, run.state)} run={run} onSuccess={showSuccess} />
              </Box>
            </>
          ) : (
            <Box sx={{ m: 'auto', p: 3, textAlign: 'center' }}>
              <MaterialSymbol name="chat_bubble" size={32} color={palette.secondary['50']} />
              <Typography component="h2" sx={titleSx}>Select a text to open it</Typography>
              <Typography sx={quietSx}>A patient who cannot come gets three open times by text, and a call from the agent when none is picked. Staff approve the pick, unless the agent runs fully autonomous. A change less than 24 hours before the visit has the late cancellation fee. After a visit, every patient gets one review request, unless the front desk removed the review link at check-out.</Typography>
            </Box>
          )}
        </Box>
      </Box>
      {snackbar}
    </Box>
  );
}
