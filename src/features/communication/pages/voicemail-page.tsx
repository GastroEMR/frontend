import { Box, Typography } from '@mui/material';
import { useSearchParams } from 'react-router-dom';
import { CustomButton, MaterialSymbol } from '../../../components/common';
import { useSnackbar } from '../../../hooks/use-snackbar';
import { formatDateTime } from '../../../lib/formatters';
import { palette } from '../../../theme/palette';
import { NAVBAR_HEIGHT } from '../../navbar';
import { buttonMd } from '../../referrals/components/referral-control-styles';
import { agentBodySx, quietSx, titleSx } from '../../referrals/components/referral-fax-agent-styles';
import CommunicationSections from '../components/communication-sections';
import VoicemailAgent from '../components/voicemail-agent';
import VoicemailList from '../components/voicemail-list';
import VoicemailMessage from '../components/voicemail-message';
import { bodySx, cardSx, messageHeadSx } from '../components/voicemail-styles';
import { useVoicemail, VOICEMAILS, voicemailStatus } from '../hooks/use-voicemail';

/** The open message, in the URL so Back returns to the list. */
const MESSAGE_PARAM = 'message';

/**
 * Voicemail: each message written out, sorted, and followed up by the voicemail agent. A design on sample messages
 * (`data/voicemail-data.ts`), on the dummy data only: what is done here changes this screen only.
 */
export default function VoicemailPage() {
  const run = useVoicemail();
  const { showSuccess, snackbar } = useSnackbar();
  const [params, setParams] = useSearchParams();
  const open = VOICEMAILS.find(({ id }) => id === params.get(MESSAGE_PARAM));
  const status = open && voicemailStatus(open, run.state);
  const known = status !== 'working';

  return (
    <Box sx={{ height: `calc(100dvh - ${NAVBAR_HEIGHT}px)`, display: 'flex', flexDirection: 'column', gap: 2, px: { xs: 2, sm: 4 }, py: { xs: 2, sm: 3 } }}>
      <Box sx={{ flexShrink: 0 }}><CommunicationSections value="voicemail" /></Box>
      <Box sx={bodySx}>
        <Box component="aside" aria-label="Voicemails" sx={[cardSx, { width: { xs: '100%', md: 340 }, flexShrink: 0, display: { xs: open ? 'none' : 'flex', md: 'flex' } }] as never}>
          <VoicemailList state={run.state} selected={open?.id} onSelect={(id) => setParams({ [MESSAGE_PARAM]: id })} />
        </Box>
        <Box component="main" sx={[cardSx, { flex: 1, minWidth: 0, display: { xs: open ? 'flex' : 'none', md: 'flex' } }] as never}>
          {open && status ? (
            <>
              <Box sx={messageHeadSx}>
                <Box sx={{ display: { md: 'none' } }}>
                  <CustomButton variant="outline" sx={buttonMd} onClick={() => setParams({})}>Back to list</CustomButton>
                </Box>
                <Typography component="h2" sx={titleSx}>{(known && open.name) || open.phone}</Typography>
                <Box component="span" sx={quietSx}>Voicemail · {formatDateTime(open.received)}{known && open.name ? ` · ${open.phone}` : ''}</Box>
              </Box>
              <Box sx={agentBodySx}>
                <VoicemailMessage key={`${open.id} message`} voicemail={open} written={known} />
                <VoicemailAgent key={`${open.id} agent`} voicemail={open} status={status} run={run} onSuccess={showSuccess} />
              </Box>
            </>
          ) : (
            <Box sx={{ m: 'auto', p: 3, textAlign: 'center' }}>
              <MaterialSymbol name="mic" size={32} color={palette.secondary['50']} />
              <Typography component="h2" sx={titleSx}>Select a voicemail to open it</Typography>
              <Typography sx={quietSx}>The agent writes out each message, sorts it and does one follow-up.</Typography>
            </Box>
          )}
        </Box>
      </Box>
      {snackbar}
    </Box>
  );
}
