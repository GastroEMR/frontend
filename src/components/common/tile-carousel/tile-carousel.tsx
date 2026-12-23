import { Children, useCallback, useEffect, useRef, useState } from 'react';
import { Box, type BoxProps } from '@mui/material';
import { activeSlide } from './active-slide';
import { carouselDotSx, carouselDotsSx, carouselSx } from './tile-carousel-styles';

/**
 * A row of tiles that becomes a swipeable carousel when it overflows (pair it with `tileSliderSx`),
 * with dots under it showing there is more to swipe. No overflow (desktop), no dots.
 * `sx` styles the tile track; every other prop (component, aria-label…) goes on the wrapper.
 */
export default function TileCarousel({ sx, children, ...rest }: BoxProps) {
  const track = useRef<HTMLDivElement>(null);
  const count = Children.count(children);
  const [overflowing, setOverflowing] = useState(false);
  const [active, setActive] = useState(0);

  const sync = useCallback(() => {
    const el = track.current;
    if (!el) return;
    const max = el.scrollWidth - el.clientWidth;
    setOverflowing(max > 1);
    setActive(activeSlide(el.scrollLeft, max, count));
  }, [count]);

  useEffect(() => {
    const el = track.current;
    if (!el) return;
    const observer = new ResizeObserver(sync);
    observer.observe(el);
    return () => observer.disconnect();
  }, [sync]);

  const goTo = (index: number) =>
    (track.current?.children[index] as HTMLElement | undefined)?.scrollIntoView({ behavior: 'smooth', inline: 'start', block: 'nearest' });

  return (
    <Box {...rest} sx={carouselSx}>
      <Box ref={track} sx={sx} onScroll={sync}>
        {children}
      </Box>
      {overflowing && (
        <Box sx={carouselDotsSx}>
          {Array.from({ length: count }, (_, index) => (
            <Box
              key={index}
              component="button"
              type="button"
              aria-label={`Show tile ${index + 1} of ${count}`}
              aria-current={index === active ? 'true' : undefined}
              onClick={() => goTo(index)}
              sx={carouselDotSx(index === active)}
            />
          ))}
        </Box>
      )}
    </Box>
  );
}
