import { ToggleButton, ToggleButtonGroup, type SxProps, type Theme } from '@mui/material';
import { palette } from '../../../theme/palette';

export interface PillTabOption<T extends string> {
  value: T;
  label: string;
}

/**
 * Tab style. `track` = bordered white track (primary tabs); `segmented` = grey
 * container with a filled brand pill (secondary / sub tabs).
 */
export type PillTabsVariant = 'track' | 'segmented';

interface PillTabsProps<T extends string> {
  value: T;
  options: readonly PillTabOption<T>[];
  onChange: (value: T) => void;
  /** Accessible name for the tab group. */
  ariaLabel?: string;
  /** Tab style — defaults to the bordered `track` look. */
  variant?: PillTabsVariant;
}

/** Bordered white track; active = light-blue filled cell with a blue label. */
const TRACK_SX: SxProps<Theme> = {
  // Phones: a compact bar, labels on one line; a strip wider than the screen scrolls sideways (no scrollbar).
  height: { xs: 34, sm: 42 },
  maxWidth: '100%',
  overflowX: { xs: 'auto', sm: 'hidden' },
  scrollbarWidth: 'none',
  '&::-webkit-scrollbar': { display: 'none' },
  // Never squeezed by a flex parent: a squeezed group clips its own last tabs,
  // so a wrapping EdgeScroller never overflows and never shows its chevrons.
  flexShrink: 0,
  backgroundColor: palette.solid.white,
  // Bordered white track (segmented control); tabs are divided, not gapped.
  border: `1px solid ${palette.neutral['10']}`,
  borderRadius: '8px',
  // No `overflow: 'hidden'` here: it overrode the phone `overflowX: auto` above and
  // clipped the last tabs. Either overflowX value already clips to the rounded border.
  '& .MuiToggleButtonGroup-grouped': {
    m: 0,
    border: 0,
    borderRadius: '0 !important',
    px: { xs: 1.25, sm: 2 },
    py: 0,
    fontSize: { xs: 12, sm: 14 },
    fontWeight: 500,
    lineHeight: 1,
    whiteSpace: 'nowrap',
    flexShrink: 0,
    color: palette.neutral['60'],
    textTransform: 'none',
    // Thin divider between tabs.
    '&:not(:last-of-type)': { borderRight: `1px solid ${palette.neutral['10']}` },
    '&:hover': { backgroundColor: palette.neutral['05'] },
    // Active = light-blue cell with a blue label.
    '&.Mui-selected': {
      backgroundColor: palette.primary['00'],
      color: palette.primary.main,
      '&:hover': { backgroundColor: palette.primary['00'] },
    },
  },
};

/** Grey container with gapped pills; active = filled brand pill. */
const SEGMENTED_SX: SxProps<Theme> = {
  // Trimmed from 42px: with eight tabs the strip was the heaviest element on the
  // page, out of proportion to the table it filters.
  height: 42,
  flexShrink: 0,
  p: '3px',
  gap: '2px',
  backgroundColor: palette.stroke['02'],
  // A real edge rather than a border in the fill colour — the track now reads as
  // a control instead of a stripe of background.
  border: `1px solid ${palette.neutral['10']}`,
  borderRadius: '8px',
  '& .MuiToggleButtonGroup-grouped': {
    m: 0,
    border: 0,
    borderRadius: '6px !important',
    px: '12px',
    py: 0,
    fontSize: 13,
    fontWeight: 500,
    lineHeight: 1,
    whiteSpace: 'nowrap',
    // Darker than the old neutral/50: idle labels sit on a grey track, where a
    // mid-grey made them the faintest text on the page.
    color: palette.neutral['70'],
    textTransform: 'none',
    transition: 'background-color 150ms ease, color 150ms ease',
    // Idle tabs need a hover of their own — beside a filled active pill, an
    // inert idle tab reads as disabled.
    '&:hover': { backgroundColor: palette.solid.white, color: palette.primary['80'] },
    /*
     * Active = filled brand pill. The previous white-pill-on-grey leaned on a 1px
     * shadow to carry the selection, which is easy to lose in a row of eight
     * tabs; a filled pill is unmistakable at a glance and takes the active
     * label's contrast well past AA.
     */
    '&.Mui-selected': {
      backgroundColor: palette.primary.main,
      color: palette.primary.contrastText,
      fontWeight: 600,
      boxShadow: '0 1px 2px rgba(16, 24, 40, 0.12)',
      '&:hover': { backgroundColor: palette.primary['60'], color: palette.primary.contrastText },
    },
    // Keyboard parity: the fill shows which tab is selected, but nothing showed
    // which one the keyboard was on.
    '&.Mui-focusVisible': {
      outline: `2px solid ${palette.primary.main}`,
      outlineOffset: '-2px',
    },
  },
};

/**
 * Tab group with two looks: the default `track` (bordered white track, blue-fill
 * active) for primary tabs, and `segmented` (grey container, filled brand pill)
 * for secondary / sub tabs so the two levels read differently. Used for the
 * chart's Face Sheet / Timeline, the observations toggles, Communications and the
 * group detail tabs.
 */
export default function PillTabs<T extends string>({
  value,
  options,
  onChange,
  ariaLabel,
  variant = 'track',
}: PillTabsProps<T>) {
  return (
    <ToggleButtonGroup
      value={value}
      exclusive
      aria-label={ariaLabel}
      onChange={(_, next) => next && onChange(next as T)}
      sx={variant === 'segmented' ? SEGMENTED_SX : TRACK_SX}
    >
      {options.map((option) => (
        <ToggleButton key={option.value} value={option.value}>
          {option.label}
        </ToggleButton>
      ))}
    </ToggleButtonGroup>
  );
}
