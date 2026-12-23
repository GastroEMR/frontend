import { useEffect, useState, type ReactNode } from 'react';
import { Box, Typography } from '@mui/material';
import { palette } from '../../../theme/palette';
import { useAuthPaths } from '../auth-paths';
import { CLINIC_NAME, LOGO_SRC, PATIENT_SLIDES, PROMO_PHOTOS, SLIDES, SLIDE_MS } from '../constants/auth-constants';
import {
  authCaptionBodySx,
  authCaptionSx,
  authCaptionTitleSx,
  authCardSx,
  authDotSx,
  authDotsSx,
  authGridSx,
  authLogoSx,
  authMainSx,
  authPhotoSx,
  authPromoSx,
  authScrimSx,
  authSideSx,
  authSlideSx,
  authSubtitleSx,
  authTitleSx,
} from './auth-layout-styles';

interface AuthLayoutProps {
  /**
   * Heading shown above the form (e.g. "Login").
   *
   * Optional: a step like the reset-link confirmation is a centred panel with
   * its own heading, and a left-aligned one above it would read as two.
   */
  title?: string;
  /** Optional supporting line shown just under the heading. */
  subtitle?: string;
  /**
   * Optional node rendered above the heading — used by secondary steps for a
   * "Back to sign in" link. Only the form panel is affected.
   */
  backLink?: ReactNode;
  /** The form/content for this auth step. */
  children: ReactNode;
}

/**
 * Shared shell for every auth screen in both portals, per the portal design's
 * login: the logo and form on white at the left, a rounded carousel at the
 * right. Only the carousel copy differs by portal.
 */
export default function AuthLayout({ title, subtitle, backLink, children }: AuthLayoutProps) {
  return (
    <Box sx={authGridSx}>
      <Box component="section" sx={authSideSx}>
        {/* Named rather than `aria-hidden`: on the sign-in screen this is the
            only thing that says whose portal you are about to enter. */}
        <Box component="img" src={LOGO_SRC} alt={`${CLINIC_NAME} Gastroenterology Clinic`} sx={authLogoSx} />

        <Box component="main" sx={authMainSx}>
          <Box sx={authCardSx}>
            {backLink && <Box sx={{ mb: 2 }}>{backLink}</Box>}
            {title && <Typography component="h1" sx={authTitleSx}>{title}</Typography>}
            {subtitle && <Typography sx={authSubtitleSx}>{subtitle}</Typography>}
            <Box sx={{ mt: title || subtitle ? 3 : 0 }}>{children}</Box>
          </Box>
        </Box>
      </Box>

      <Promo />
    </Box>
  );
}

/**
 * The carousel, advancing on a timer. Decorative — its copy is marketing that
 * nothing else depends on — so it is hidden from screen readers, and a keyboard
 * user tabbing to sign in reaches the email field, not four dots.
 *
 * One full-bleed photograph per slide (`PROMO_PHOTOS`), with a neutral scrim at
 * the foot for the caption. The gradient only shows while a photo loads.
 *
 * Hidden below 1024px, where the form takes the full width.
 */
function Promo() {
  const { isPatient } = useAuthPaths();
  const slides = isPatient ? PATIENT_SLIDES : SLIDES;
  const [slide, setSlide] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => setSlide((current) => (current + 1) % slides.length), SLIDE_MS);
    return () => clearInterval(timer);
  }, [slides.length, slide]);

  return (
    <Box component="aside" aria-hidden sx={authPromoSx}>
      {palette.authPromo.slides.map((background, index) => {
        const photo = PROMO_PHOTOS[index];
        return (
          <Box key={background} sx={authSlideSx(background, index === slide % palette.authPromo.slides.length)}>
            {photo && <Box component="img" src={photo.src} alt="" sx={authPhotoSx(photo.position)} />}
          </Box>
        );
      })}
      <Box sx={authScrimSx} />

      <Box sx={authCaptionSx}>
        <Typography component="h2" sx={authCaptionTitleSx}>{slides[slide].title}</Typography>
        <Typography sx={authCaptionBodySx}>{slides[slide].body}</Typography>

        {/* Clickable: a blurb that has just gone by is otherwise six seconds away.
            `tabIndex -1` because the panel is aria-hidden. */}
        <Box sx={authDotsSx}>
          {slides.map((entry, index) => (
            <Box
              key={entry.title}
              component="button"
              type="button"
              tabIndex={-1}
              onClick={() => setSlide(index)}
              sx={authDotSx(index === slide)}
            />
          ))}
        </Box>
      </Box>
    </Box>
  );
}
