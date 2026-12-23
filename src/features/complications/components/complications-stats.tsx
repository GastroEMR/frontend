import { Box, Skeleton } from '@mui/material';
import { StatTiles, statGridSx, type StatTile } from '../../../components/common';
import type { ComplicationSummary, ComplicationTypeEnum } from '../../../sdk/schemas';
import { COMPLICATION_TYPE_META } from '../constants/complications-constants';

interface Props {
  summary: ComplicationSummary | undefined;
  /** Skeleton tiles instead of "0 / —" while the figures are still loading. */
  loading: boolean;
}

const TILE_COUNT = 5;

/** The figures read at the page heading's size, not a dashboard's oversized one. */
const VALUE_FONT_SIZE = 18;

/**
 * The five figures above the log, all counts of the filtered rows computed by
 * the API: the total, one per severity (KAN-1959), and the most common type.
 *
 * No Complication Rate: it is complications over cases, and the denominator
 * does not exist yet — a guessed one once printed "150.0% of 2 cases". Add the
 * tile back when `summary/` can divide honestly.
 */
export default function ComplicationsStats({ summary, loading }: Props) {
  if (loading) {
    return (
      <Box sx={statGridSx(TILE_COUNT, true)}>
        {Array.from({ length: TILE_COUNT }, (_, index) => (
          <Skeleton key={index} variant="rounded" height={84} sx={{ borderRadius: '12px' }} />
        ))}
      </Box>
    );
  }
  const type = summary?.most_common_type as ComplicationTypeEnum | null | undefined;
  const tiles: StatTile[] = [
    { label: 'Total Complications', value: summary?.total ?? 0, icon: 'monitor_heart', tone: 'critical' },
    { label: 'Mild', value: summary?.by_severity.mild ?? 0, icon: 'monitor_heart', tone: 'info' },
    { label: 'Moderate', value: summary?.by_severity.moderate ?? 0, icon: 'monitor_heart', tone: 'warning' },
    { label: 'Severe', value: summary?.by_severity.severe ?? 0, icon: 'monitor_heart', tone: 'critical' },
    { label: 'Most Common Type', value: (type && COMPLICATION_TYPE_META[type]?.label) ?? '—', icon: 'group', tone: 'brand' },
  ];
  return <StatTiles tiles={tiles} columns={TILE_COUNT} valueFontSize={VALUE_FONT_SIZE} slider dense />;
}
