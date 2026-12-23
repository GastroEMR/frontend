import { lazy } from 'react';
import { Route } from 'react-router-dom';
import { PATIENT_AUTH_PREFIX } from './auth-paths';

// Each page is its own chunk, loaded on first visit — see `Suspense` in the shell.
const LoginPage = lazy(() => import('./pages/login-page'));
const VerifyOtpPage = lazy(() => import('./pages/verify-otp-page'));
const ForgotPasswordPage = lazy(() => import('./pages/forgot-password-page'));
const ResetPasswordPage = lazy(() => import('./pages/reset-password-page'));

/**
 * Public auth routes, spread into the app's top-level <Routes>.
 *
 * Reset-password is registered twice on purpose: the emailed link's shape is a
 * backend setting, so both Django conventions are accepted — `uid`/`token` as
 * path segments, or as a query string on the bare path. See
 * `pages/reset-password-page.tsx`.
 *
 * The set-password screen remains removed from the Amazing Grace port; Dakota
 * exposes no endpoint behind it. `/verify-otp` is back, and is now the second
 * half of every login — reachable only with the address in router state, which
 * is why it takes no `:email` segment.
 *
 * EVERY SCREEN IS MOUNTED TWICE — once bare, once under `/patient`. Same four
 * components; the portal's copy simply navigates within its own prefix and
 * words itself for a patient rather than for the practice. `auth-paths.ts`
 * carries the reasoning, the short version of which is that the patient's way
 * in arrives by email and that link points inside the portal.
 *
 * These are PUBLIC, including the `/patient` ones — they are the screens a
 * visitor with no session has to be able to reach. The portal's *records* live
 * behind `<ProtectedRoute portal="patient">` in `App.tsx`; its front door does
 * not.
 */
const authScreens = [
  { path: '/login', element: <LoginPage /> },
  { path: '/verify-otp', element: <VerifyOtpPage /> },
  { path: '/forgot-password', element: <ForgotPasswordPage /> },
  { path: '/reset-password', element: <ResetPasswordPage /> },
  { path: '/reset-password/:uid/:token', element: <ResetPasswordPage /> },
];

export const authRoutes = authScreens.flatMap(({ path, element }) => [
  <Route key={path} path={path} element={element} />,
  <Route
    key={`${PATIENT_AUTH_PREFIX}${path}`}
    path={`${PATIENT_AUTH_PREFIX}${path}`}
    element={element}
  />,
]);
