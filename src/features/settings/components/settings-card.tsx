import { Box, ButtonBase, Divider, Typography } from '@mui/material';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import { Link } from 'react-router-dom';
import type { SvgIconComponent } from '@mui/icons-material';
import { palette } from '../../../theme/palette';
import { thinScrollbarSx } from '../../../theme/scrollbar';
import type { SettingsCardItem } from '../types';

export interface SettingsCardProps {
  /** Group heading shown beside the icon tile. */
  title: string;
  /** Icon component for the tinted tile — pass the component, not an element. */
  icon: SvgIconComponent;
  /** Navigable rows rendered under the divider. */
  data: SettingsCardItem[];
}

/**
 * One group on the settings landing page: a tinted icon tile + title, a rule,
 * then a stack of rows that each link to a sub-setting.
 *
 * From `md` up the card fills its grid cell exactly and the row list scrolls
 * inside it, so a group with many rows never lengthens the page — the header
 * stays put and the remaining links are reached by scrolling the card. Below
 * `md` there is no height to fill, so the card sizes to its content instead.
 */
export default function SettingsCard({ title, icon: Icon, data }: SettingsCardProps) {
  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        height: { md: '100%' },
        // Cap the fill: with few cards the grid has a single row that is the
        // whole page, and a card that tall reads as stretched. Past this the
        // row list scrolls, as it does when the grid splits the height itself.
        maxHeight: { md: 400 },
        minHeight: 0,
        overflow: 'hidden',
        bgcolor: palette.background.default,
        border: `1px solid ${palette.neutral['10']}`,
        borderRadius: '12px',
        // Barely-there lift: the border does the separating, the shadow only
        // stops the card from reading as flat against the page background.
        boxShadow: '0px 1px 2px rgba(16, 24, 40, 0.05)',
        /*
         * Horizontal padding is deliberately small and re-applied by the header,
         * rule and rows instead. That lets a row's hover fill run wider than its
         * text without negative margins — which would have made the row wider
         * than its own scroll container, and `overflow-y: auto` forces
         * `overflow-x` to `auto` alongside it, leaving the list scrollable
         * sideways behind the hidden scrollbar.
         */
        px: 1,
        py: 2.5,
        // Hover changes colour and depth only — never geometry. The card holds
        // its place in the grid so the row of cards stays visually locked and
        // the pointer can't chase a moving target on its way to a link.
        transition: 'box-shadow 200ms ease, border-color 200ms ease',
        '&:hover': {
          borderColor: palette.primary['20'],
          boxShadow: '0px 4px 16px rgba(16, 24, 40, 0.08)',
          // Deepen the icon tile with the card so the header reads as part of
          // the same hover, not a separate element.
          '& .settings-card-icon-tile': { bgcolor: palette.primary['10'] },
        },
      }}
    >
      {/* Header — icon tile + title. Never scrolls; the rows below do. */}
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, flexShrink: 0, px: 1.5 }}>
        <Box
          className="settings-card-icon-tile"
          sx={{
            width: 40,
            height: 40,
            flexShrink: 0,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            borderRadius: '8px',
            bgcolor: palette.primary['00'],
            transition: 'background-color 200ms ease',
          }}
        >
          <Icon sx={{ fontSize: 20, color: palette.primary.main }} />
        </Box>

        <Typography
          component="h2"
          sx={{ fontSize: 16, fontWeight: 600, color: palette.text.primary }}
        >
          {title}
        </Typography>
      </Box>

      {/* Inset to line up with the header text, as in the design. */}
      <Divider sx={{ mt: 2, mx: 1.5, borderColor: palette.divider, flexShrink: 0 }} />

      {/* Rows — the only scrollable region in the card */}
      <Box
        sx={{
          display: 'flex',
          flexDirection: 'column',
          flex: { md: 1 },
          minHeight: 0,
          // Small breath under the rule so the first label doesn't crowd it.
          pt: 0.5,
          overflowY: 'auto',
          // Explicit, so the computed value can never follow `overflow-y` into
          // `auto` and let the list drift sideways.
          overflowX: 'hidden',
          ...thinScrollbarSx,
        }}
      >
        {data.map((item) => (
          <ButtonBase
            key={item.to}
            component={Link}
            to={item.to}
            sx={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 1,
              width: '100%',
              flexShrink: 0,
              py: 1.5,
              borderRadius: '8px',
              textAlign: 'left',
              // The row spans the card's full inner width so its hover fill runs
              // wider than the header text, while this padding puts the label and
              // chevron back in line with that text.
              px: 1.5,
              position: 'relative',
              transition: 'background-color 150ms ease',

              /*
               * Accent bar on the leading edge, revealed on hover and focus.
               * A pseudo-element scaled from zero costs no layout, so the row's
               * text never shifts — the same reason the label changes colour
               * rather than weight.
               */
              '&::before': {
                content: '""',
                position: 'absolute',
                left: 0,
                top: '50%',
                width: '3px',
                height: '56%',
                borderRadius: '0 3px 3px 0',
                bgcolor: palette.primary.main,
                transform: 'translateY(-50%) scaleY(0)',
                transformOrigin: 'center',
                transition: 'transform 150ms ease',
              },

              '& .settings-card-label': { transition: 'color 150ms ease' },
              '& .settings-card-chevron': {
                transition: 'color 150ms ease, transform 150ms ease',
              },

              '&:hover': {
                bgcolor: palette.primary['00'],
                '&::before': { transform: 'translateY(-50%) scaleY(1)' },
                '& .settings-card-label': {
                  color: palette.primary['80'],
                  // Optical weight without a metric change: the label darkens and
                  // firms up, but the glyph advances stay identical so nothing
                  // reflows and no sibling row moves.
                  textShadow: `0 0 0.4px ${palette.primary['80']}`,
                },
                '& .settings-card-chevron': {
                  color: palette.primary.main,
                  // Nudge toward the destination — reinforces that the row is a
                  // link. Kept to 2px so nothing reflows.
                  transform: 'translateX(2px)',
                },
              },

              // Keyboard parity: tabbing the list should look like hovering it,
              // accent bar included.
              '&.Mui-focusVisible': {
                bgcolor: palette.primary['00'],
                outline: `2px solid ${palette.primary.main}`,
                outlineOffset: '-2px',
                '&::before': { transform: 'translateY(-50%) scaleY(1)' },
                '& .settings-card-label': { color: palette.primary['80'] },
                '& .settings-card-chevron': { color: palette.primary.main },
              },

              // Colour and the accent still land; only the movement is dropped.
              '@media (prefers-reduced-motion: reduce)': {
                '&::before': { transition: 'none' },
                '& .settings-card-chevron': { transition: 'color 150ms ease' },
                '&:hover .settings-card-chevron': { transform: 'none' },
              },
            }}
          >
            <Typography
              className="settings-card-label"
              sx={{ fontSize: 14, lineHeight: 1.43, color: palette.text.primary }}
            >
              {item.label}
            </Typography>
            <ChevronRightIcon
              className="settings-card-chevron"
              sx={{ fontSize: 18, flexShrink: 0, color: palette.neutral['40'] }}
            />
          </ButtonBase>
        ))}
      </Box>
    </Box>
  );
}
