/** Clinic name, used in the brand headline and the logo's alt text. */
export const CLINIC_NAME = 'GastroEMR';

/** Served from `public/`, so it's a URL under the site's base path rather than an import. */
export const LOGO_SRC = `${import.meta.env.BASE_URL}gastroemr-logo.svg`;

/** What the brand panel rotates through on the practice's sign-in. */
export const SLIDES = [
  {
    title: 'Care that keeps patients moving.',
    body: 'Scheduling, charting and billing for the whole clinic, together in one secure record.',
  },
  {
    title: 'From check-in to checkout.',
    body: 'Appointments, procedure notes, referrals and claims follow each visit without retyping.',
  },
];

/** The patient portal's sign-in carousel. */
export const PATIENT_SLIDES = [
  {
    title: 'Your health, in one place.',
    body: 'Appointments, forms, documents and messages from your care team in a single secure portal.',
  },
  {
    title: 'Care you can reach.',
    body: 'Message your care team and review your health records whenever you need them.',
  },
];

/**
 * Photographs for the carousel, by slide index; one entry per slide. Full-bleed
 * (cover), `position` picks which part survives the crop. Unsplash, served from
 * `public/auth/`. The second photo's coat carries a "National Cancer Institute"
 * patch: swap in a photo without third-party branding when one is available.
 */
export const PROMO_PHOTOS: { src: string; position: string }[] = [
  { src: `${import.meta.env.BASE_URL}auth/vitaly-gariev-IDM3n0LfNCY-unsplash.jpg`, position: '72% center' },
  { src: `${import.meta.env.BASE_URL}auth/national-cancer-institute-tl447mekwuQ-unsplash.jpg`, position: '30% center' },
];

/** How long each slide holds before the next one. */
export const SLIDE_MS = 6000;

/** How long before another password reset link can be requested. */
export const RESEND_SECONDS = 30;

/**
 * Digits in the emailed sign-in code. Fixed by the backend, which mints and
 * validates exactly this many — the `otp` field rejects any other length.
 */
export const OTP_LENGTH = 6;
