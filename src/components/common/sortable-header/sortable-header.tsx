import { Box, ButtonBase } from '@mui/material';
import ArrowDownwardIcon from '@mui/icons-material/ArrowDownward';
import ArrowUpwardIcon from '@mui/icons-material/ArrowUpward';
import UnfoldMoreIcon from '@mui/icons-material/UnfoldMore';
import { palette } from '../../../theme/palette';

/** The two orders a column can be in; features declare the same alias for their own sort state. */
export type SortDirection = 'asc' | 'desc';

export interface SortableHeaderProps {
  label: string;
  /** Current direction for this column, or `null` when another column is sorted. */
  direction: SortDirection | null;
  onToggle: () => void;
}

/**
 * Clickable column header for `DataTable`, whose `label` accepts any node.
 * Shared by every sortable list (settings, leads, patients) so the glyphs never drift.
 *
 * The glyph carries three states rather than two: an inactive column shows the
 * neutral "unfold" chevrons to advertise that it *can* be sorted, so the header
 * doesn't look inert until clicked.
 */
export default function SortableHeader({ label, direction, onToggle }: SortableHeaderProps) {
  const Icon =
    direction === 'asc' ? ArrowUpwardIcon : direction === 'desc' ? ArrowDownwardIcon : UnfoldMoreIcon;

  return (
    <ButtonBase
      onClick={onToggle}
      // Announces the current order to screen readers the same way the glyph
      // announces it visually.
      aria-label={`Sort by ${label}, currently ${direction ?? 'unsorted'}`}
      sx={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 0.5,
        px: 0.5,
        mx: -0.5,
        borderRadius: '4px',
        font: 'inherit',
        color: 'inherit',
        '&:hover': { color: palette.primary.main },
        '&.Mui-focusVisible': {
          outline: `2px solid ${palette.primary.main}`,
          outlineOffset: '-2px',
        },
      }}
    >
      {label}
      <Box
        component={Icon}
        sx={{
          fontSize: 14,
          color: direction ? palette.primary.main : palette.neutral['40'],
        }}
      />
    </ButtonBase>
  );
}
