import type { KeyboardEvent } from 'react';
import { palette } from '../../../../theme/palette';
import type { IdOption } from '../../constants/report';

/** Red where findings are recorded, blue under the pointer or keyboard focus (the visible focus cue). */
export const DIAGRAM_RED = palette.negative['50'];
export const DIAGRAM_BLUE = palette.informative['50'];

/**
 * A diagram segment's interaction: a keyboard-reachable button that picks on click, Enter or Space and lights up
 * while hovered or focused. Spread onto the segment's `<g>`.
 */
export const hotspotProps = (segment: IdOption, found: boolean, disabled: boolean, onPick: (id: string) => void, setHot: (id: string | null) => void) => ({
  role: 'button',
  tabIndex: disabled ? -1 : 0,
  'aria-label': `${segment.label}${found ? ' — findings recorded' : ''}`,
  'aria-disabled': disabled,
  style: { cursor: disabled ? 'default' : 'pointer', outline: 'none' },
  onClick: () => { if (!disabled) onPick(segment.id); },
  onKeyDown: (e: KeyboardEvent) => { if (!disabled && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); onPick(segment.id); } },
  onMouseEnter: () => setHot(segment.id),
  onMouseLeave: () => setHot(null),
  onFocus: () => setHot(segment.id),
  onBlur: () => setHot(null),
});
