import { Box, Skeleton } from '@mui/material';
import { StatTiles, statGridSx, type StatTile } from '../../../../components/common';
import { summaryTiles, type Totals } from '../../hooks/time-report-hooks/time-report-math';

interface Props {
  totals: Totals;
  /** Skeleton tiles instead of "0h 0m" while the shifts are still loading. */
  loading: boolean;
}

/** Icon and tint for the four hours figures, in `summaryTiles` order. */
const TILE_LOOK: Pick<StatTile, 'icon' | 'tone'>[] = [
  { icon: 'schedule', tone: 'brand' },
  { icon: 'check_circle', tone: 'neutral' },
  { icon: 'warning', tone: 'warning' },
  { icon: 'rotate_right', tone: 'info' },
];

/**
 * The four hours figures as dashboard-style tiles. Shifts, days and average
 * are counts, not hours — the page prints them in the range line instead.
 */
export default function TimeReportStats({ totals, loading }: Props) {
  if (loading) {
    return (
      <Box sx={statGridSx(4, true)}>
        {TILE_LOOK.map((_, index) => (
          <Skeleton key={index} variant="rounded" height={62} sx={{ borderRadius: '10px' }} />
        ))}
      </Box>
    );
  }
  const tiles = summaryTiles(totals)
    .slice(0, TILE_LOOK.length)
    .map(([label, value], index) => ({ label, value, ...TILE_LOOK[index] }));

  // Dense: the table under them gets the height (KAN-1821).
  return <StatTiles tiles={tiles} dense slider />;
}
