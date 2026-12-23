import type { ReactNode } from 'react';
import { Box, Typography } from '@mui/material';
import { palette } from '../../../../theme/palette';

/**
 * One `Label   Value` pair, as the design lays them out: a fixed-width label
 * column with the value beside it, wrapping to stacked on narrow screens.
 *
 * The label column is a fixed `minmax` track rather than `auto`, so every pair
 * in a card lines its values up at the same x — with `auto` the longest label
 * in each row would set its own column and the values would stagger.
 */
export default function ProfileField({
  label,
  value,
  stacked = false,
}: {
  label: string;
  value: ReactNode;
  /**
   * Label above the value rather than beside it.
   *
   * The insurance grid puts twelve short pairs six across, where a side-by-side
   * label would leave the value about forty pixels to live in.
   */
  stacked?: boolean;
}) {
  return (
    <Box
      sx={{
        display: 'grid',
        gridTemplateColumns: stacked
          ? '1fr'
          : { xs: '1fr', sm: 'minmax(120px, 150px) 1fr' },
        gap: stacked ? 0.25 : { xs: 0.25, sm: 2 },
        alignItems: 'start',
        minWidth: 0,
      }}
    >
      <Typography sx={{ fontSize: 13, color: palette.text.secondary }}>{label}</Typography>
      <Typography sx={{ fontSize: 14, fontWeight: 600, color: palette.text.primary }}>
        {/* An empty string would collapse the row and misalign the pair beside
            it, so a missing value is an em dash rather than nothing. */}
        {value || '—'}
      </Typography>
    </Box>
  );
}
