import { Typography } from '@mui/material';
import { useNavigate } from 'react-router-dom';
import { PillTabs } from '../../../components/common/pill-tabs';
import { palette } from '../../../theme/palette';
import { HAS_VOICEMAIL } from '../hooks/use-voicemail';

const SECTIONS = [{ value: 'chat', label: 'Chat' }, { value: 'voicemail', label: 'Voicemail' }] as const;
type Section = (typeof SECTIONS)[number]['value'];

/** The page title, or the switch between Chat and Voicemail where there is a voicemail agent to show. */
export default function CommunicationSections({ value }: { value: Section }) {
  const navigate = useNavigate();
  if (!HAS_VOICEMAIL) return <Typography sx={{ fontSize: 22, fontWeight: 600, color: palette.text.primary }}>Chat</Typography>;
  return <PillTabs value={value} options={SECTIONS} onChange={(next) => navigate(`/communications/${next}`)} ariaLabel="Communication" />;
}
