import { Typography } from '@mui/material';
import { useNavigate } from 'react-router-dom';
import { PillTabs } from '../../../components/common/pill-tabs';
import { palette } from '../../../theme/palette';
import { HAS_TEXT_AGENT } from '../hooks/use-text-agent';
import { HAS_VOICE_AGENT } from '../hooks/use-voice-calls';
import { HAS_VOICEMAIL } from '../hooks/use-voicemail';

type Section = 'chat' | 'calls' | 'voicemail' | 'texts';
/** Chat always; each agent's screen only where there is an agent to show. */
const SECTIONS: { value: Section; label: string }[] = [
  { value: 'chat', label: 'Chat' },
  ...(HAS_VOICE_AGENT ? [{ value: 'calls' as const, label: 'Calls' }] : []),
  ...(HAS_VOICEMAIL ? [{ value: 'voicemail' as const, label: 'Voicemail' }] : []),
  ...(HAS_TEXT_AGENT ? [{ value: 'texts' as const, label: 'Texts' }] : []),
];

/** The page title, or the switch between Chat and the agents' screens where there is an agent to show. */
export default function CommunicationSections({ value }: { value: Section }) {
  const navigate = useNavigate();
  if (SECTIONS.length === 1) return <Typography sx={{ fontSize: 22, fontWeight: 600, color: palette.text.primary }}>Chat</Typography>;
  return <PillTabs value={value} options={SECTIONS} onChange={(next) => navigate(`/communications/${next}`)} ariaLabel="Communication" />;
}
