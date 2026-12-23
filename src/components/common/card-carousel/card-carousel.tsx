import { useState, type ReactNode } from 'react';
import { Box, useMediaQuery, useTheme } from '@mui/material';
import MaterialSymbol from '../material-symbol/material-symbol';
import { arrowSx, countSx, dotsSx, dotSx, footerSx, frameSx, pageSx } from './card-carousel-styles';
import { clampPage, pageCount, pageOf, rangeLabel } from './carousel-pages';

export interface CarouselItem {
  key: string;
  node: ReactNode;
}

/** Three across on a desktop, two on a tablet, one on a phone. */
function usePageSize() {
  const theme = useTheme();
  const desktop = useMediaQuery(theme.breakpoints.up('md'));
  const tablet = useMediaQuery(theme.breakpoints.up('sm'));
  return desktop ? 3 : tablet ? 2 : 1;
}

/**
 * Cards a page at a time: arrows either side, a dot for each page (the current one is a longer pill) and
 * "4–6 of 7" under it. It follows `focusIndex`, so the selected card is always on screen, and with one page
 * it is only the cards — no arrows, no dots.
 */
export default function CardCarousel({ items, focusIndex, ariaLabel, role }: {
  items: CarouselItem[];
  /** The item to keep in view (the selected card); the carousel turns to its page when this changes. */
  focusIndex?: number;
  ariaLabel: string;
  /** `radiogroup` for cards that are picked. */
  role?: 'radiogroup' | 'group';
}) {
  const size = usePageSize();
  const pages = pageCount(items.length, size);
  const [raw, setRaw] = useState(0);
  const [shift, setShift] = useState(14);
  const [seen, setSeen] = useState(focusIndex);
  // Turning to the selected card's page is derived from the prop, not synced after render (no flash of the wrong page).
  if (focusIndex !== seen) {
    setSeen(focusIndex);
    if (focusIndex !== undefined && focusIndex >= 0) setRaw(pageOf(focusIndex, size));
  }
  const page = clampPage(raw, pages);

  const go = (target: number) => {
    const next = clampPage(target, pages);
    setShift(next > page ? 14 : -14);
    setRaw(next);
  };

  const visible = items.slice(page * size, (page + 1) * size);
  return (
    <Box>
      <Box sx={frameSx}>
        {pages > 1 && (
          <Box component="button" type="button" aria-label="Previous cards" disabled={page === 0} onClick={() => go(page - 1)} sx={arrowSx}>
            <MaterialSymbol name="chevron_left" size={22} />
          </Box>
        )}
        {/* Keyed by page, so each turn plays the slide-in again. */}
        <Box key={page} role={role} aria-label={ariaLabel} sx={pageSx(size, shift)}>
          {visible.map((item) => <Box key={item.key} sx={{ minWidth: 0 }}>{item.node}</Box>)}
        </Box>
        {pages > 1 && (
          <Box component="button" type="button" aria-label="Next cards" disabled={page === pages - 1} onClick={() => go(page + 1)} sx={arrowSx}>
            <MaterialSymbol name="chevron_right" size={22} />
          </Box>
        )}
      </Box>
      {pages > 1 && (
        <Box sx={footerSx}>
          <Box sx={dotsSx}>
            {Array.from({ length: pages }, (_, index) => (
              <Box
                key={index}
                component="button"
                type="button"
                aria-label={`Cards ${rangeLabel(index, size, items.length)}`}
                aria-current={index === page}
                onClick={() => go(index)}
                sx={dotSx(index === page)}
              />
            ))}
          </Box>
          <Box component="span" aria-live="polite" sx={{ ...countSx, display: { xs: 'none', sm: 'block' } }}>{rangeLabel(page, size, items.length)}</Box>
        </Box>
      )}
    </Box>
  );
}
