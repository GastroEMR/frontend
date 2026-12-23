import { lazy } from 'react';
import { Route } from 'react-router-dom';

// Each page is its own chunk, loaded on first visit — see `Suspense` in the shell.
const DashboardPage = lazy(() => import('./pages/dashboard-page'));

/**
 * Dashboard routes. Spread into the authenticated branch of `App.tsx`, so they
 * render behind `<ProtectedRoute>` and inside the `<AppLayout>` navbar shell.
 */
export const dashboardRoutes = [
  <Route key="dashboard" path="/dashboard" element={<DashboardPage />} />,
];
