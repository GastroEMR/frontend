import { lazy } from 'react';
import { Navigate, Route } from 'react-router-dom';
import { HAS_SCREENING } from './hooks/use-screening';

// Each page is its own chunk, loaded on first visit — see `Suspense` in the shell.
const LeadRegisterPage = lazy(() => import('./pages/lead-register-page'));
const RequestVisitPage = lazy(() => import('./pages/request-visit-page'));
const LeadsPage = lazy(() => import('./pages/leads-page'));

/**
 * Leads routes. Spread into the authenticated branch of `App.tsx`, so they
 * render behind `<ProtectedRoute>` and inside the `<AppLayout>` navbar shell.
 * The tab lives in the URL; `/leads` itself lands on the inbox.
 */
export const leadsRoutes = [
  <Route key="leads" path="/leads" element={<Navigate to="/leads/active" replace />} />,
  <Route key="leads-tab" path="/leads/:tab" element={<LeadsPage />} />,
];

/** The website's registration form — public, so spread OUTSIDE ProtectedRoute. */
export const leadsPublicRoutes = [
  <Route key="lead-register" path="/register-lead" element={<LeadRegisterPage />} />,
  // The referral screening agent's page: a design on the dummy data.
  ...(HAS_SCREENING ? [<Route key="request-visit" path="/request-visit" element={<RequestVisitPage />} />] : []),
];
