import type { ReactNode } from 'react';
import { Box, IconButton, Skeleton, Typography } from '@mui/material';
import { Link } from 'react-router-dom';
import MaterialSymbol, { type MaterialSymbolName } from '../material-symbol/material-symbol';
import TileCarousel from '../tile-carousel/tile-carousel';
import { palette } from '../../../theme/palette';
import {
  statGridSx,
  statIconDenseSx,
  statIconSx,
  statInfoSx,
  statLabelRowSx,
  statLabelSx,
  statTileDenseSx,
  statTileLinkSx,
  statTileStackedSx,
  statTileSx,
  statValueSx,
  type StatTone,
} from './stat-tiles-styles';

export interface StatTile {
  label: string;
  value: ReactNode;
  icon: MaterialSymbolName;
  tone: StatTone;
  /** Only a queue goes somewhere; a measurement does not. */
  to?: string;
  /** A small line under the value ("2 ungraded", "3 of 5"). */
  meta?: string;
  /** A small "i" beside the label that opens the entries behind the figure; `label` names it for screen readers. */
  info?: { label: string; onClick: () => void };
}

export default function StatTiles({
  tiles,
  columns,
  /** Figure size, when a screen wants its tiles to read with its own heading. */
  valueFontSize,
  /** Slimmer tiles for a screen whose tiles head a table that needs the height. */
  dense = false,
  /** One swipeable row below `md` instead of a 2-across grid. */
  slider = false,
  /** Skeleton figures (labels and icons stay) while the numbers are still loading. */
  loading = false,
}: {
  tiles: StatTile[];
  columns?: number;
  valueFontSize?: number;
  dense?: boolean;
  slider?: boolean;
  loading?: boolean;
}) {
  const fontSize = valueFontSize ?? (dense ? 20 : undefined);
  const Grid = slider ? TileCarousel : Box;
  return (
    <Grid sx={statGridSx(columns, slider)}>
      {tiles.map((tile) => {
        const body = (
          <>
            <Box sx={{ minWidth: 0 }}>
              <Box sx={statLabelRowSx}>
                <Typography sx={statLabelSx}>{tile.label}</Typography>
                {tile.info && (
                  <IconButton size="small" aria-label={tile.info.label} title={tile.info.label} data-no-print onClick={tile.info.onClick} sx={statInfoSx}>
                    <MaterialSymbol name="info" size={16} />
                  </IconButton>
                )}
              </Box>
              <Typography sx={fontSize ? { ...(statValueSx as object), fontSize } : statValueSx}>
                {loading ? <Skeleton variant="text" width={64} sx={{ display: 'inline-block' }} /> : tile.value}
                {tile.to && <MaterialSymbol name="chevron_right" size={22} color={palette.neutral['40']} />}
              </Typography>
              {tile.meta && !loading && <Typography sx={{ fontSize: 12, color: palette.text.secondary, mt: 0.25 }}>{tile.meta}</Typography>}
            </Box>
            <Box sx={{ ...(statIconSx(tile.tone) as object), ...(dense ? (statIconDenseSx as object) : {}) }}>
              <MaterialSymbol name={tile.icon} size={dense ? 18 : 22} />
            </Box>
          </>
        );
        return (
          <Box key={tile.label} component={tile.to ? Link : 'div'} {...(tile.to && { to: tile.to })} sx={{ ...((tile.to ? statTileLinkSx : statTileSx) as object), ...(dense ? (statTileDenseSx as object) : {}), ...(slider ? (statTileStackedSx as object) : {}) }}>
            {body}
          </Box>
        );
      })}
    </Grid>
  );
}
