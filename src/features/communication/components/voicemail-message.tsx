import { Box, Typography } from '@mui/material';
import { CustomButton, MaterialSymbol } from '../../../components/common';
import { formatDate } from '../../../lib/formatters';
import { buttonMd } from '../../referrals/components/referral-control-styles';
import { agentPanelSx, agentScrollSx, boxSx, headingSx, progressSx, quietSx, textSx } from '../../referrals/components/referral-fax-agent-styles';
import { factsSx } from '../../schedule/components/coverage-run-styles';
import type { Voicemail } from '../data/voicemail-data';
import { lengthOf, usePlayback } from '../hooks/use-playback';
import { linesSx, playerSx } from './voicemail-styles';

/** A sentence with the words the agent went by marked. */
function Line({ text, heard }: { text: string; heard: string[] }) {
  const found = heard.find((words) => text.includes(words));
  if (!found) return text;
  const [before, ...after] = text.split(found);
  return <>{before}<mark>{found}</mark><Line text={after.join(found)} heard={heard} /></>;
}

/** What was said: the recording, the same in words, and the details heard in it. */
export default function VoicemailMessage({ voicemail, written }: { voicemail: Voicemail; written: boolean }) {
  const { lines, heard, name, dob, phone, reason } = voicemail;
  const { at, playing, toggle } = usePlayback(lines);
  const facts: [label: string, value: string][] = [
    ['Name', name], ['Date of birth', dob && formatDate(dob)], ['Called from', phone], ['Calling about', reason],
  ];
  return (
    <Box component="section" aria-label="What the caller said" sx={agentPanelSx}>
      <Box sx={agentScrollSx}>
        <Box sx={playerSx}>
          <CustomButton sx={buttonMd} icon={<MaterialSymbol name={playing ? 'stop_circle' : 'play_arrow'} size={18} />} onClick={toggle}>
            {playing ? 'Stop' : 'Play'}
          </CustomButton>
          <Box sx={[progressSx((at + 1) / lines.length), { flex: 1 }] as never} aria-hidden />
          <Box component="span" sx={quietSx}>{lengthOf(lines)}</Box>
        </Box>
        <Typography sx={quietSx}>Sample message, read by your browser&apos;s voice.</Typography>
        <Typography sx={quietSx}>Before the beep, every caller hears: &quot;If this is an emergency, hang up and call 911.&quot;</Typography>
        <Typography sx={quietSx}>The agent works at any hour. At night an urgent message still alerts the clinician. Everything else waits for the front desk.</Typography>
        <Box sx={boxSx}>
          <Typography component="h3" sx={headingSx}>What the caller said</Typography>
          {written ? (
            <Box component="ul" sx={linesSx}>
              {lines.map((line, i) => <li key={line} aria-current={i === at || undefined}><Line text={line} heard={heard} /></li>)}
            </Box>
          ) : <Typography sx={textSx}>The words appear here once the agent has written them out.</Typography>}
        </Box>
        {written ? (
          <Box component="dl" sx={factsSx}>
            {facts.map(([label, value]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd data-flagged={!value || undefined}>{value || 'Not said'}</dd>
              </div>
            ))}
          </Box>
        ) : null}
      </Box>
    </Box>
  );
}
