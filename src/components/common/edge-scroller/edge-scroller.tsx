import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ElementType,
  type ReactNode,
} from 'react';
import { Box, IconButton, type SxProps, type Theme } from '@mui/material';
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import { palette } from '../../../theme/palette';

export interface EdgeScrollerProps {
  children: ReactNode;
  /** sx for the outer (position: relative) wrapper — width, borders, display. */
  sx?: SxProps<Theme>;
  /** sx for the inner scroll track — e.g. flex layout, gap, padding. */
  contentSx?: SxProps<Theme>;
  /** sx applied to each chevron overlay — use to gate by breakpoint. */
  arrowsSx?: SxProps<Theme>;
  /** Colour the edge fade blends into (match the surface). Default white. */
  fadeColor?: string;
  /** Pixels scrolled per chevron click. */
  step?: number;
  /** Element type for the scroll track (e.g. 'nav' to keep a landmark). */
  component?: ElementType;
  /** Accessible label forwarded to the scroll track. */
  'aria-label'?: string;
}

/**
 * Horizontal scroll container with edge affordances: when content overflows,
 * a fading chevron appears on each side that still has hidden content, so the
 * user can tell there's more to scroll to (and click to advance). The chevrons
 * hide automatically at each end and when nothing overflows.
 */
export default function EdgeScroller({
  children,
  sx,
  contentSx,
  arrowsSx,
  fadeColor = palette.solid.white,
  step = 160,
  component,
  'aria-label': ariaLabel,
}: EdgeScrollerProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ atStart: true, atEnd: true });

  const update = useCallback(() => {
    const el = trackRef.current;
    if (!el) return;
    setEdges({
      atStart: el.scrollLeft <= 1,
      atEnd: el.scrollLeft + el.clientWidth >= el.scrollWidth - 1,
    });
  }, []);

  useEffect(() => {
    const el = trackRef.current;
    if (!el) return;
    update();
    el.addEventListener('scroll', update, { passive: true });
    // Re-evaluate on any size change (breakpoint switch, content change).
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => {
      el.removeEventListener('scroll', update);
      observer.disconnect();
    };
  }, [update]);

  /*
   * Bring the selected item into view on mount.
   *
   * On a narrow screen the active tab is often past the right edge, so the
   * strip opened showing tabs the user is not on — which reads as the wrong
   * screen having loaded. `nearest` on both axes scrolls the track by the least
   * it can and leaves the page alone, since nothing vertical needs to move.
   */
  useEffect(() => {
    trackRef.current
      ?.querySelector<HTMLElement>(
        '[aria-selected="true"], [aria-pressed="true"], .Mui-selected',
      )
      ?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, []);

  const scrollByStep = (direction: 1 | -1) =>
    trackRef.current?.scrollBy({ left: direction * step, behavior: 'smooth' });

  return (
    <Box sx={{ position: 'relative', minWidth: 0, ...sx }}>
      <Box
        ref={trackRef}
        component={component ?? 'div'}
        aria-label={ariaLabel}
        sx={{
          overflowX: 'auto',
          scrollbarWidth: 'none',
          '&::-webkit-scrollbar': { display: 'none' },
          // A tab group (PillTabs) caps itself at `maxWidth: 100%` so it can scroll on its own
          // when unwrapped; in here that cap clipped its last tabs and left this track nothing to
          // scroll — no chevrons, tabs unreachable on a landscape phone. Here it keeps its full width.
          '& > .MuiToggleButtonGroup-root': { maxWidth: 'none' },
          ...contentSx,
        }}
      >
        {children}
      </Box>

      {!edges.atStart && (
        <EdgeArrow side="left" fadeColor={fadeColor} arrowsSx={arrowsSx} onClick={() => scrollByStep(-1)}>
          <ChevronLeftIcon sx={{ fontSize: 18 }} />
        </EdgeArrow>
      )}
      {!edges.atEnd && (
        <EdgeArrow side="right" fadeColor={fadeColor} arrowsSx={arrowsSx} onClick={() => scrollByStep(1)}>
          <ChevronRightIcon sx={{ fontSize: 18 }} />
        </EdgeArrow>
      )}
    </Box>
  );
}

function EdgeArrow({
  side,
  fadeColor,
  arrowsSx,
  onClick,
  children,
}: {
  side: 'left' | 'right';
  fadeColor: string;
  arrowsSx?: SxProps<Theme>;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <Box
      aria-hidden
      sx={{
        position: 'absolute',
        top: 0,
        bottom: 0,
        [side]: 0,
        width: 52,
        display: 'flex',
        alignItems: 'center',
        justifyContent: side === 'left' ? 'flex-start' : 'flex-end',
        pointerEvents: 'none',
        zIndex: 2,
        // Fade the track out toward the edge so the chevron reads as "more".
        background: `linear-gradient(to ${side}, rgba(255,255,255,0), ${fadeColor} 65%)`,
        ...arrowsSx,
      }}
    >
      <IconButton
        size="small"
        onClick={onClick}
        aria-label={side === 'left' ? 'Scroll left' : 'Scroll right'}
        sx={{
          pointerEvents: 'auto',
          m: 0.25,
          width: 26,
          height: 26,
          backgroundColor: palette.solid.white,
          border: `1px solid ${palette.neutral['10']}`,
          color: palette.neutral['60'],
          boxShadow: '0 1px 3px rgba(16, 24, 40, 0.12)',
          '&:hover': { backgroundColor: palette.neutral['05'] },
        }}
      >
        {children}
      </IconButton>
    </Box>
  );
}
