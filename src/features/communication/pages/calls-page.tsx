import { Box, Typography } from '@mui/material';
import { useSearchParams } from 'react-router-dom';
import { CustomButton, MaterialSymbol } from '../../../components/common';
import { useSnackbar } from '../../../hooks/use-snackbar';
import { formatDateTime } from '../../../lib/formatters';
import { palette } from '../../../theme/palette';
import { NAVBAR_HEIGHT } from '../../navbar';
import { buttonMd } from '../../referrals/components/referral-control-styles';
import { agentBodySx, quietSx, titleSx } from '../../referrals/components/referral-fax-agent-styles';
import AgentQueueList from '../components/agent-queue-list';
import CommunicationSections from '../components/communication-sections';
import VoiceCallAgent, { VoiceCallTranscript } from '../components/voice-call-agent';
import VoiceSetup from '../components/voice-setup';
import { bodySx, cardSx, messageHeadSx } from '../components/voicemail-styles';
import { CALL_BADGE, CALL_VIEWS, VOICE_CALLS, callStatus, useVoiceCalls } from '../hooks/use-voice-calls';

/** The open call, in the URL so Back returns to the list. */
const CALL_PARAM = 'call';
/** What the practice taught the agent, in place of a call. */
const SETUP_PARAM = 'setup';

/**
 * Calls: every call the voice agent answered, what was said, and what it did. A design on sample calls
 * (`data/voice-calls-data.ts`), on the dummy data only: what is done here changes this screen only.
 */
export default function CallsPage() {
  const run = useVoiceCalls();
  const { showSuccess, snackbar } = useSnackbar();
  const [params, setParams] = useSearchParams();
  const open = VOICE_CALLS.find(({ id }) => id === params.get(CALL_PARAM));
  const setup = !open && params.has(SETUP_PARAM);
  // Newest first, as on every list.
  const rows = [...VOICE_CALLS].sort((a, b) => b.received.localeCompare(a.received)).map((call) => {
    const status = callStatus(call, run.state);
    return {
      id: call.id, name: call.name || call.match?.name || '', phone: call.phone, at: call.received, line: call.reason, badge: CALL_BADGE[status], icon: 'mic' as const,
      foot: [call.visit ?? (call.to ? `To ${call.to}` : call.outcome === 'answer' ? 'Taught answer' : call.outcome === 'insurance' ? 'Billing' : 'Front desk')],
      view: CALL_VIEWS.find(({ has }) => has?.includes(status))?.id ?? '',
    };
  });

  return (
    <Box sx={{ height: `calc(100dvh - ${NAVBAR_HEIGHT}px)`, display: 'flex', flexDirection: 'column', gap: 2, px: { xs: 2, sm: 4 }, py: { xs: 2, sm: 3 } }}>
      <Box sx={{ flexShrink: 0 }}><CommunicationSections value="calls" /></Box>
      <Box sx={bodySx}>
        <Box component="aside" aria-label="Calls" sx={[cardSx, { width: { xs: '100%', md: 340 }, flexShrink: 0, display: { xs: open || setup ? 'none' : 'flex', md: 'flex' } }] as never}>
          <AgentQueueList label="Call" rows={rows} views={CALL_VIEWS} selected={open?.id} onSelect={(id) => setParams({ [CALL_PARAM]: id })} />
          <Box sx={{ flexShrink: 0, display: 'flex', alignItems: 'center', gap: 1, px: 2, py: 1.25, borderTop: `1px solid ${palette.neutral['10']}` }}>
            <Box component="span" sx={[quietSx, { flex: 1 }] as never}>What the practice taught the agent.</Box>
            <CustomButton variant="outline" size="sm" onClick={() => setParams({ [SETUP_PARAM]: '1' })}>Rules and answers</CustomButton>
          </Box>
        </Box>
        <Box component="main" sx={[cardSx, { flex: 1, minWidth: 0, display: { xs: open || setup ? 'flex' : 'none', md: 'flex' } }] as never}>
          {setup ? (
            <>
              <Box sx={messageHeadSx}>
                <CustomButton variant="outline" sx={buttonMd} onClick={() => setParams({})}>Back to list</CustomButton>
                <Typography component="h2" sx={titleSx}>Voice agent setup</Typography>
              </Box>
              <Box sx={{ flex: 1, minHeight: 0, display: 'grid', p: '10px' }}><VoiceSetup /></Box>
            </>
          ) : open ? (
            <>
              <Box sx={messageHeadSx}>
                <Box sx={{ display: { md: 'none' } }}>
                  <CustomButton variant="outline" sx={buttonMd} onClick={() => setParams({})}>Back to list</CustomButton>
                </Box>
                <Typography component="h2" sx={titleSx}>{open.name || open.phone}</Typography>
                <Box component="span" sx={quietSx}>Call · {formatDateTime(open.received)}{open.name ? ` · ${open.phone}` : ''}</Box>
              </Box>
              <Box sx={agentBodySx}>
                <VoiceCallTranscript key={`${open.id} said`} call={open} />
                <VoiceCallAgent key={`${open.id} agent`} call={open} status={callStatus(open, run.state)} run={run} onSuccess={showSuccess} />
              </Box>
            </>
          ) : (
            <Box sx={{ m: 'auto', p: 3, textAlign: 'center' }}>
              <MaterialSymbol name="mic" size={32} color={palette.secondary['50']} />
              <Typography component="h2" sx={titleSx}>Select a call to open it</Typography>
              <Typography sx={quietSx}>The agent answers the phone. It answers the questions the practice taught it, takes a new member ID, and transfers to a live person by the practice's transfer rules. For an office visit it offers the next open times and holds the one picked. Staff confirm it, unless the agent runs fully autonomous. Every call gets a summary. Outside opening hours booking still works, an urgent caller is told to call 911, and everything else becomes a task.</Typography>
            </Box>
          )}
        </Box>
      </Box>
      {snackbar}
    </Box>
  );
}
