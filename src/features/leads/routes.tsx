import { lazy } from 'react';
import { Navigate, Route } from 'react-router-dom';

// Each page is its own chunk, loaded on first visit — see `Suspense` in the shell.
const LeadRegisterPage = lazy(() => import('./pages/lead-register-page'));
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
];
