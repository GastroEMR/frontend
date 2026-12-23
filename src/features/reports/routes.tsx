import { lazy } from 'react';
import { Navigate, Route } from 'react-router-dom';
import { DEFAULT_REPORT } from './constants/report-catalogue';

// Each page is its own chunk, loaded on first visit — see `Suspense` in the shell.
const ReportsPage = lazy(() => import('./pages/reports-page'));

export const reportsRoutes = [
  // The nav item's path. Reports opens on a report, so this only redirects.
  <Route key="reports" path="/reports" element={<Navigate to={`/reports/${DEFAULT_REPORT}`} replace />} />,
  <Route key="reports-report" path="/reports/:report" element={<ReportsPage />} />,
];
