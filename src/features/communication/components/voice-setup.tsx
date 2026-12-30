import { Box, Typography } from '@mui/material';
import { TonePill } from '../../referrals/components/referral-badges';
import { agentHeadSx, agentPanelSx, agentScrollSx, effectsSx, headingSx, quietSx } from '../../referrals/components/referral-fax-agent-styles';
import { SCHEDULING_RULES, TAUGHT_ANSWERS, TAUGHT_COUNT, TRANSFER_RULES } from '../data/voice-calls-data';

/**
 * What the practice taught the voice agent, once: its scheduling rules, when a call goes to a live person, and the
 * answers it may give. Read only here, on samples (`data/voice-calls-data.ts`).
 */
export default function VoiceSetup() {
  return (
    <Box component="section" aria-label="Voice agent setup" sx={agentPanelSx}>
      <Box sx={agentHeadSx}>
        <Typography component="h3" sx={headingSx}>Scheduling rules, transfer rules and taught answers</Typography>
        <Box sx={{ ml: 'auto' }}><TonePill tone="neutral" label="Simulated" /></Box>
      </Box>
      <Box sx={agentScrollSx}>
        <Typography sx={quietSx}>One-time setup. The practice teaches the agent these, and the agent follows them on every call. Sample lists. Suggested default: the practice manager edits them.</Typography>
        <Box sx={effectsSx}>
          <Typography component="h4" sx={headingSx}>Scheduling rules</Typography>
          <ul>{SCHEDULING_RULES.map((rule) => <li key={rule}>{rule}</li>)}</ul>
        </Box>
        <Box sx={effectsSx}>
          <Typography component="h4" sx={headingSx}>When a call goes to a live person</Typography>
          <ul>{TRANSFER_RULES.map((rule) => <li key={rule}>{rule}</li>)}</ul>
        </Box>
        <Box sx={effectsSx}>
          <Typography component="h4" sx={headingSx}>Taught answers ({TAUGHT_ANSWERS.length} of about {TAUGHT_COUNT} shown)</Typography>
          <ul>{TAUGHT_ANSWERS.map(({ question, answer }) => <li key={question}><strong>{question}</strong> {answer}</li>)}</ul>
          <Typography sx={quietSx}>The agent gives only these answers. A question that is not on the list goes to a live person.</Typography>
        </Box>
      </Box>
    </Box>
  );
}
