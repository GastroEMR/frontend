import { alpha } from '@mui/material/styles';
import { palette } from '../../../theme/palette';

/** Below this the carousel goes and the form takes the full width (the design's 64rem). */
const NARROW = '@media (max-width: 1023.98px)';

/**
 * Two columns: the form on white at 38%, the carousel at 62%.
 *
 * Its own scroll box, since the window never scrolls (index.css): a phone on its
 * side is shorter than the form, and the Login button sat past a cut-off edge.
 */
export const authGridSx = {
  height: '100dvh',
  overflowY: 'auto',
  display: 'grid',
  gridTemplateColumns: 'minmax(0, 38fr) minmax(0, 62fr)',
  backgroundColor: palette.neutral['00'],
  [NARROW]: { gridTemplateColumns: 'minmax(0, 1fr)' },
};

export const authSideSx = {
  display: 'flex',
  flexDirection: 'column',
  minWidth: 0,
  py: 4,
  px: 5,
  [NARROW]: { px: { xs: 2.5, sm: 5 }, py: 3 },
};

/** Same width and centring as the form card, so the logo and the form share a left edge. */
export const authLogoSx = {
  display: 'block',
  alignSelf: 'center',
  width: '100%',
  maxWidth: 420,
  height: 44,
  objectFit: 'contain',
  objectPosition: 'left center',
};

/** The form sits in the vertical middle of whatever the logo leaves. */
export const authMainSx = { flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', py: 3 };

export const authCardSx = { width: '100%', maxWidth: 420 };

export const authTitleSx = {
  fontSize: '28px',
  fontWeight: 700,
  lineHeight: 1.2,
  letterSpacing: '-0.015em',
  color: palette.text.primary,
};

export const authSubtitleSx = { mt: 1, fontSize: '15px', lineHeight: 1.5, color: palette.text.secondary };

/** The carousel: fills the whole right column, edge to edge. */
export const authPromoSx = {
  position: 'relative',
  overflow: 'hidden',
  isolation: 'isolate',
  backgroundColor: palette.authPromo.base,
  [NARROW]: { display: 'none' },
};

/** Slides are stacked and cross-fade. */
export const authSlideSx = (background: string, current: boolean) => ({
  position: 'absolute',
  inset: 0,
  backgroundImage: background,
  opacity: current ? 1 : 0,
  transition: 'opacity 0.6s ease',
});

/** Full-bleed photo; `position` chooses the part kept when the panel crops it. */
export const authPhotoSx = (position: string) => ({
  position: 'absolute',
  inset: 0,
  width: '100%',
  height: '100%',
  objectFit: 'cover',
  objectPosition: position,
  display: 'block',
});

export const authScrimSx = {
  position: 'absolute',
  insetInline: 0,
  bottom: 0,
  zIndex: 2,
  height: '55%',
  backgroundImage: palette.authPromo.scrim,
  pointerEvents: 'none',
};

export const authCaptionSx = {
  position: 'absolute',
  insetInline: 0,
  bottom: 0,
  zIndex: 3,
  px: 5,
  pt: 5,
  pb: 4,
  color: palette.neutral['00'],
};

export const authCaptionTitleSx = {
  fontSize: '30px',
  fontWeight: 700,
  lineHeight: 1.15,
  letterSpacing: '-0.015em',
};

export const authCaptionBodySx = {
  maxWidth: 704,
  mt: 1.5,
  fontSize: '14px',
  lineHeight: 1.5,
  color: alpha(palette.neutral['00'], 0.88),
};

export const authDotsSx = { display: 'flex', justifyContent: 'center', gap: 1, mt: 3 };

/** A dot is a wide hit area around a short bar; the current one is longer and solid. */
export const authDotSx = (current: boolean) => ({
  display: 'flex',
  alignItems: 'center',
  p: 1,
  border: 'none',
  background: 'none',
  cursor: 'pointer',
  '&::before': {
    content: '""',
    width: current ? 36 : 24,
    height: 5,
    borderRadius: 999,
    backgroundColor: current ? palette.neutral['00'] : alpha(palette.neutral['00'], 0.4),
    transition: 'background-color 0.2s ease, width 0.2s ease',
  },
});
