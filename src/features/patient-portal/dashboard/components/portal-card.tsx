import type { ReactNode } from 'react';
import { Box, Typography } from '@mui/material';
import { Link as RouterLink } from 'react-router-dom';
import { MaterialSymbol, type MaterialSymbolName } from '../../../../components/common';
import { palette } from '../../../../theme/palette';

export interface PortalCardProps {
  icon: MaterialSymbolName;
  title: string;
  /**
   * "More" target. A card shows the few things a patient checks at a glance;
   * the screen behind this link shows the rest. **Nothing is only available on
   * a card** — that is the rule the whole dashboard is built on, and omitting
   * this prop is a claim that the card is the complete story.
   */
  moreHref?: string;
  moreLabel?: string;
  /** Rows that manage their own dividers opt out of the body's padding. */
  flush?: boolean;
  children: ReactNode;
  footer?: ReactNode;
}

/**
 * The portal's card frame — head, body, optional foot.
 *
 * Every panel in the design is one of these, so the head's geometry is defined
 * once here rather than per screen. The title carries its section's icon, the
 * same glyph the sidebar row uses, so a card and the nav entry it leads to are
 * drawn the same way.
 *
 * The card stretches to its grid row (`height: 100%`) and the body takes the
 * slack, so a pair sharing a row ends level and the shorter one spends the
 * difference on its rows rather than on white space at the foot.
 */
export default function PortalCard({
  icon,
  title,
  moreHref,
  moreLabel = 'More',
  flush = false,
  children,
  footer,
}: PortalCardProps) {
  return (
    <Box
      component="section"
      sx={{
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        minWidth: 0,
        backgroundColor: palette.solid.white,
        border: `1px solid ${palette.neutral['10']}`,
        borderRadius: 2,
        boxShadow: '0 1px 2px rgb(16 24 40 / 4%)',
        overflow: 'hidden',
      }}
    >
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          gap: 1,
          px: 2,
          py: 1.5,
          borderBottom: `1px solid ${palette.neutral['10']}`,
        }}
      >
        <Typography
          component="h2"
          sx={{
            display: 'flex',
            alignItems: 'center',
            gap: 1,
            minWidth: 0,
            fontSize: 16,
            fontWeight: 600,
            color: palette.text.primary,
          }}
        >
          <MaterialSymbol name={icon} size={20} />
          <Box component="span" sx={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {title}
          </Box>
        </Typography>

        {moreHref && (
          <Box
            component={RouterLink}
            to={moreHref}
            sx={{
              ml: 'auto',
              flexShrink: 0,
              display: 'inline-flex',
              alignItems: 'center',
              gap: 0.5,
              fontSize: 13,
              fontWeight: 500,
              color: palette.primary['80'],
              textDecoration: 'none',
              '&:hover': { textDecoration: 'underline' },
            }}
          >
            {moreLabel}
            <MaterialSymbol name="north_east" size={14} />
          </Box>
        )}
      </Box>

      <Box sx={{ flex: 1, minWidth: 0, p: flush ? 0 : 2 }}>{children}</Box>

      {footer && (
        <Box sx={{ px: 2, py: 1.5, borderTop: `1px solid ${palette.neutral['10']}` }}>{footer}</Box>
      )}
    </Box>
  );
}
