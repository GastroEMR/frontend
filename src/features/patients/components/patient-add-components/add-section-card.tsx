import { useState, type ReactNode } from 'react';
import { Box, IconButton, Typography } from '@mui/material';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import { palette } from '../../../../theme/palette';

/** The head icon's colour family, per the reference screens. */
export type SectionTone = 'brand' | 'warning' | 'info';

/** Reference `.ap__card-icon`: a tinted rounded square around the glyph. */
const TONE_COLOR: Record<SectionTone, { fill: string; text: string }> = {
  brand: { fill: palette.primary['00'], text: palette.primary['80'] },
  warning: { fill: palette.warning['01'], text: palette.warning['70'] },
  info: { fill: palette.informative['01'], text: palette.informative['70'] },
};

interface AddSectionCardProps {
  title: string;
  /** Leading glyph in the head, tinted by `tone`. */
  icon?: ReactNode;
  tone?: SectionTone;
  /** Optional right-hand slot in the head (a button, a radio pair, a strip). */
  headSlot?: ReactNode;
  children: ReactNode;
}

/**
 * One section of the registration form: a titled, collapsible card. Sections
 * open expanded — collapsing is for stepping past a subject already done.
 */
export default function AddSectionCard({
  title,
  icon,
  tone = 'brand',
  headSlot,
  children,
}: AddSectionCardProps) {
  const [isOpen, setIsOpen] = useState(true);

  return (
    <Box
      component="section"
      sx={{
        borderRadius: '10px',
        border: `1px solid ${palette.divider}`,
        backgroundColor: palette.background.default,
        boxShadow: palette.shadow.sm,
        overflow: 'hidden',
      }}
    >
      {/* The whole grey band toggles, like the reference; the slot's own
          controls (a button, radios) stop the click from folding the card. */}
      <Box
        onClick={() => setIsOpen((open) => !open)}
        sx={{
          display: 'flex',
          alignItems: 'center',
          gap: 1,
          flexWrap: 'wrap',
          px: 2,
          py: 1,
          cursor: 'pointer',
          // Reference tokens: sunken head #f3f2f1; hovering tints the TITLE
          // brand green (the band itself does not change).
          backgroundColor: palette.secondary['10'],
          '&:hover h2': { color: palette.primary['80'] },
          borderBottom: isOpen ? `1px solid ${palette.divider}` : 'none',
        }}
      >
        {icon && (
          <Box
            sx={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: 28,
              height: 28,
              borderRadius: '6px',
              backgroundColor: TONE_COLOR[tone].fill,
              color: TONE_COLOR[tone].text,
              '& .MuiSvgIcon-root': { fontSize: 16 },
            }}
          >
            {icon}
          </Box>
        )}
        <Typography
          component="h2"
          sx={{
            flex: 1,
            fontSize: 14,
            fontWeight: 600,
            color: palette.text.primary,
            transition: 'color 120ms ease',
          }}
        >
          {title}
        </Typography>
        {headSlot && <Box onClick={(event) => event.stopPropagation()}>{headSlot}</Box>}
        <IconButton
          size="small"
          aria-expanded={isOpen}
          aria-label={isOpen ? `Collapse ${title}` : `Expand ${title}`}
          onClick={(event) => {
            event.stopPropagation();
            setIsOpen((open) => !open);
          }}
        >
          {/* Down while open, pointing right while shut — the reference's caret. */}
          <ExpandMoreIcon
            sx={{
              fontSize: 18,
              color: palette.neutral['40'],
              transform: isOpen ? 'none' : 'rotate(-90deg)',
              transition: 'transform 150ms ease',
            }}
          />
        </IconButton>
      </Box>
      {/* Shown/hidden rather than animated: `Collapse` measures a fixed height
          and clipped these tall grids mid-expand. Content stays mounted so
          field values and section state survive a fold. */}
      <Box sx={{ p: 2, display: isOpen ? 'block' : 'none' }}>{children}</Box>
    </Box>
  );
}
