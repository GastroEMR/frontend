import { useRef, useState } from 'react';
import { Box, Tooltip, type SxProps, type Theme } from '@mui/material';

export interface TruncatedTextProps {
  text: string;
  /** Type styling for the line (weight, colour, size); the clipping rules always win. */
  sx?: SxProps<Theme>;
}

/**
 * One line of text, clipped with an ellipsis, with the full value in a tooltip
 * when — and only when — it is actually clipped.
 *
 * Shared: the Settings lists and every appointment table clip long values the same way.
 *
 * Whether a value overflows depends on the column width, which depends on the
 * viewport, so it cannot be decided from the string alone. It is measured on
 * hover instead of watched with a `ResizeObserver`: the answer is only needed at
 * the moment the pointer arrives, and measuring then costs one read of layout
 * the browser has already done.
 */
export default function TruncatedText({ text, sx }: TruncatedTextProps) {
  const textRef = useRef<HTMLDivElement>(null);
  const [isOverflowing, setIsOverflowing] = useState(false);

  const measure = () => {
    const element = textRef.current;
    if (element) setIsOverflowing(element.scrollWidth > element.clientWidth);
  };

  return (
    <Tooltip
      // An empty title renders no tooltip at all, so text that fits gets none —
      // a tooltip repeating what is already fully readable is just noise.
      title={isOverflowing ? text : ''}
      placement="top-start"
      enterDelay={400}
      slotProps={{
        tooltip: {
          sx: { maxWidth: 420 },
        },
      }}
    >
      <Box
        ref={textRef}
        onMouseEnter={measure}
        // `focus` as well as hover: the measurement is what gates the tooltip,
        // and a keyboard user reaching this cell needs it taken too.
        onFocus={measure}
        sx={{
          ...(sx as object),
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          whiteSpace: 'nowrap',
          // Without a definite width the box grows to its content and never
          // reports an overflow, so the ellipsis would never appear.
          maxWidth: '100%',
        }}
      >
        {text}
      </Box>
    </Tooltip>
  );
}
