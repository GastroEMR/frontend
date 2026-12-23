import { Box, Typography } from '@mui/material';
import DescriptionOutlinedIcon from '@mui/icons-material/DescriptionOutlined';
import ShieldOutlinedIcon from '@mui/icons-material/ShieldOutlined';
import { palette } from '../../../theme/palette';
import type { ConversationInfoCard } from '../types';

const ACCENT: Record<ConversationInfoCard['accent'], { border: string; bg: string }> = {
  blue: { border: palette.informative['50'], bg: palette.informative['05'] },
  purple: { border: palette.secondary.main, bg: palette.secondary['10'] },
};

/** Appointment/procedure summary card above a patient conversation. */
function InfoCard({ card }: { card: ConversationInfoCard }) {
  const accent = ACCENT[card.accent];
  return (
    <Box
      sx={{
        flex: 1,
        minWidth: 0,
        border: `1px solid ${accent.border}`,
        backgroundColor: accent.bg,
        borderRadius: '2px',
        px: 1.5,
        py: 1.25,
      }}
    >
      <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 1 }}>
        <Typography sx={{ fontSize: 13, fontWeight: 600, color: palette.text.primary }}>
          {card.title}
        </Typography>
        <Box sx={{ display: 'flex', gap: 0.5, flexShrink: 0 }}>
          <DescriptionOutlinedIcon sx={{ fontSize: 16, color: palette.warning['50'] }} />
          <ShieldOutlinedIcon sx={{ fontSize: 16, color: palette.negative['50'] }} />
        </Box>
      </Box>
      <Typography sx={{ fontSize: 13, color: palette.text.primary, mt: 0.25 }}>
        {card.subtitle}
      </Typography>
      <Typography sx={{ fontSize: 12, color: palette.text.secondary, mt: 0.25 }}>
        {card.detail}
      </Typography>
    </Box>
  );
}

/** Row of appointment info cards (empty renders nothing). */
export default function ConversationInfoCards({ cards }: { cards: ConversationInfoCard[] }) {
  if (cards.length === 0) return null;
  return (
    <Box sx={{ display: 'flex', gap: 1.5, flexWrap: { xs: 'wrap', md: 'nowrap' } }}>
      {cards.map((card) => (
        <InfoCard key={card.id} card={card} />
      ))}
    </Box>
  );
}
