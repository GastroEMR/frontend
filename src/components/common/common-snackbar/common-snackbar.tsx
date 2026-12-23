import { useState } from 'react';
import { createPortal } from 'react-dom';
import { Box, IconButton, Typography } from '@mui/material';
import { keyframes } from '@mui/material/styles';
import type { SvgIconComponent } from '@mui/icons-material';
import CheckCircleOutlinedIcon from '@mui/icons-material/CheckCircleOutlined';
import CloseIcon from '@mui/icons-material/Close';
import ErrorOutlineIcon from '@mui/icons-material/ErrorOutline';
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';
import WarningAmberOutlinedIcon from '@mui/icons-material/WarningAmberOutlined';
import { palette } from '../../../theme/palette';

export type SnackbarStatus = 'success' | 'error' | 'warning' | 'info';

export interface SnackbarProps {
  message: string;
  status: SnackbarStatus;
  isOpen: boolean;
  onClose: () => void;
  /**
   * The parent positions it, and it renders where it stands.
   *
   * For a region that stacks several — see `useReferralToasts`. On its own a
   * toast pins itself to the bottom left and portals out of the tree, which
   * is exactly wrong inside a column that owns the geometry.
   */
  inline?: boolean;
}

/**
 * One row per status: the accent and the text colour, plus the icon.
 *
 * A lookup table rather than four branches — adding a status is a row here,
 * and nothing else in the component knows how many there are.
 *
 * No title and no fill. The card is white whatever happened; the status is
 * carried by the left border, the icon and the colour of the message itself.
 * A word reading "Success" above a sentence that already says what succeeded
 * is the same thing twice, and the second time in a bigger font.
 */
const VARIANTS: Record<
  SnackbarStatus,
  { accent: string; text: string; Icon: SvgIconComponent }
> = {
  success: {
    accent: palette.positive.main,
    text: palette.positive['70'],
    Icon: CheckCircleOutlinedIcon,
  },
  error: {
    accent: palette.negative.main,
    text: palette.negative['70'],
    Icon: ErrorOutlineIcon,
  },
  warning: {
    accent: palette.warning['50'],
    text: palette.warning['70'],
    Icon: WarningAmberOutlinedIcon,
  },
  info: {
    accent: palette.informative['50'],
    text: palette.informative['70'],
    Icon: InfoOutlinedIcon,
  },
};

/** Arrives from the left edge it is anchored to. */
const enter = keyframes`
  from { opacity: 0; transform: translateX(-120%); }
  to { opacity: 1; transform: translateX(0); }
`;

/** The countdown, drawn. Runs for exactly as long as the toast is alive. */
const drain = keyframes`
  from { transform: scaleX(1); }
  to { transform: scaleX(0); }
`;

/**
 * A toast: a white card with a coloured left border, and the message in that
 * colour. Bottom left, which is where the app reports everything.
 *
 * The bar along the bottom is the timer — it drains for six seconds and
 * the toast closes when it runs out. Nothing counts in JavaScript, which is
 * what makes hovering work: the pointer pauses the animation, and a paused
 * animation never ends, so a message you are still reading cannot vanish
 * mid-sentence.
 */
export default function CommonSnackbar({
  message,
  status,
  isOpen,
  onClose,
  inline = false,
}: SnackbarProps) {
  const [isPaused, setIsPaused] = useState(false);

  if (!isOpen) return null;

  const { accent, text, Icon } = VARIANTS[status];

  const toast = (
    <Box
      role={status === 'error' ? 'alert' : 'status'}
      // A toast is about the click that raised it, not the record (KAN-1943).
      data-no-print
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      sx={{
        // Fixed unless a region is placing it, in which case it renders where
        // it stands and the column owns the geometry.
        ...(inline
          ? { position: 'relative' }
          : {
              position: 'fixed',
              bottom: 24,
              left: 24,
              // Above the modal layer: a toast reporting the result of
              // something done in a drawer has to be readable over it.
              zIndex: (theme: { zIndex: { snackbar: number } }) => theme.zIndex.snackbar,
            }),
        display: 'flex',
        alignItems: 'center',
        gap: 1.5,
        width: 'min(420px, calc(100vw - 48px))',
        p: '14px 16px 14px 0',
        borderRadius: '12px',
        border: `1px solid ${palette.divider}`,
        overflow: 'hidden',
        backgroundColor: palette.background.default,
        /* Neutral, not tinted: a coloured glow around a white card reads as a
           coloured background, which is the thing this card is not. */
        boxShadow: '0 12px 32px -8px rgba(16, 24, 40, 0.16), 0 2px 8px rgba(16, 24, 40, 0.08)',
        animation: `${enter} 320ms cubic-bezier(0.16, 1, 0.3, 1)`,
      }}
    >
      {/* The spine. Full height, flush with the card's left edge. */}
      <Box
        sx={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: 6, backgroundColor: accent }}
      />

      <Box sx={{ pl: '22px', display: 'flex', alignItems: 'center', flexShrink: 0 }}>
        <Icon sx={{ fontSize: 26, color: accent }} />
      </Box>

      {/* The only line, so it takes the weight the title used to carry — and
          its full colour, with no opacity knocking it back off white. */}
      <Box sx={{ flex: 1, minWidth: 0 }}>
        {/* `break-word`, because these are server sentences and one of them
            will eventually carry an email address or a URL. */}
        <Typography
          sx={{
            fontSize: 14,
            fontWeight: 500,
            lineHeight: 1.5,
            color: text,
            overflowWrap: 'break-word',
          }}
        >
          {message}
        </Typography>
      </Box>

      <IconButton
        onClick={onClose}
        aria-label="Dismiss notification"
        size="small"
        sx={{
          flexShrink: 0,
          mr: -0.5,
          color: text,
          opacity: 0.55,
          '&:hover': { opacity: 1, backgroundColor: `${accent}1F` },
        }}
      >
        <CloseIcon sx={{ fontSize: 18 }} />
      </IconButton>

      <Box
        // The animation ending *is* the timeout — see the component docstring.
        onAnimationEnd={onClose}
        sx={{
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: 0,
          height: 3,
          transformOrigin: 'left',
          backgroundColor: accent,
          opacity: 0.45,
          animation: `${drain} 6000ms linear forwards`,
          animationPlayState: isPaused ? 'paused' : 'running',
        }}
      />
    </Box>
  );

  /* Portalled when it places itself, so no drawer, dialog or `overflow:
     hidden` ancestor can clip it. A stacked one belongs to its column. */
  return inline ? toast : createPortal(toast, document.body);
}
