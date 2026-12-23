import { lazy } from 'react';
import { Route } from 'react-router-dom';

// Each page is its own chunk, loaded on first visit — see `Suspense` in the shell.
const ReferralsPage = lazy(() => import('./pages/referrals-page'));

/**
 * Referrals routes. Spread into the authenticated branch of `App.tsx`, so they
 * render behind `<ProtectedRoute>` and inside the `<AppLayout>` navbar shell.
 */
export const referralsRoutes = [
  <Route key="referrals" path="/referrals" element={<ReferralsPage />} />,
];
