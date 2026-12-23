import { Box, ButtonBase, Tooltip, Typography } from '@mui/material';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import FilterAltOutlinedIcon from '@mui/icons-material/FilterAltOutlined';
import { palette } from '../../../theme/palette';
import { pullTabSx } from './pull-tab';

interface FilterRailProps {
  onExpand: () => void;
  /** How many filters are set; the rail's label says so while the panel is collapsed. */
  activeFilterCount?: number;
}

/** Collapsed state of the filter sidebar: a slim rail reading "Filters" down its length, with a pull-tab to open it. */
export default function FilterRail({ onExpand, activeFilterCount = 0 }: FilterRailProps) {
  const active = activeFilterCount > 0;
  const color = active ? palette.primary.main : palette.text.secondary;
  return (
    <Tooltip title="Open filters" placement="right">
      <ButtonBase
        aria-label="Open filters"
        onClick={onExpand}
        // No ripple: across a full-height rail it reads as the whole column greying out.
        disableRipple
        sx={{
          position: 'relative',
          width: 40,
          flexShrink: 0,
          alignSelf: 'stretch',
          backgroundColor: palette.solid.white,
          border: `1px solid ${palette.neutral['10']}`,
          borderRadius: '10px',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'flex-start', // ButtonBase centres by default
          pt: 1.5,
          gap: 1.25,
          // The tab tints itself; hovering the rail body only lifts the border.
          '&:hover': { borderColor: palette.neutral['20'] },
          '&.Mui-focusVisible': { borderColor: palette.primary.main },
        }}
      >
        <FilterAltOutlinedIcon sx={{ fontSize: 18, color }} />
        <Typography sx={{ writingMode: 'vertical-rl', fontSize: 13, fontWeight: 600, color }}>
          {active ? `Filters (${activeFilterCount} active)` : 'Filters'}
        </Typography>
        <Box sx={pullTabSx}><ChevronRightIcon sx={{ fontSize: 16 }} /></Box>
      </ButtonBase>
    </Tooltip>
  );
}
