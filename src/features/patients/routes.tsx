import { lazy } from 'react';
import { Route } from 'react-router-dom';

// Each page is its own chunk, loaded on first visit — see `Suspense` in the shell.
const PatientAddPage = lazy(() => import('./pages/patient-add-page'));
const PatientChartPage = lazy(() => import('./pages/patient-chart-page'));
const PatientDirectoryPage = lazy(() => import('./pages/patient-directory-page'));
const PatientInterviewPrintPage = lazy(() => import('./pages/patient-interview-print-page'));

/**
 * Patients routes: the directory, registration and the chart. Spread into the
 * authenticated branch, behind `<ProtectedRoute>` inside `<AppLayout>`.
 */
export const patientsRoutes = [
  <Route key="patients" path="/patients" element={<PatientDirectoryPage />} />,
  <Route key="patients-new" path="/patients/new" element={<PatientAddPage />} />,
  // A section with tabs keeps its tab in the path: `/patients/<uuid>/history/social`.
  <Route key="patients-chart-tab" path="/patients/:uuid/:section/:tab" element={<PatientChartPage />} />,
  <Route key="patients-chart" path="/patients/:uuid/:section?" element={<PatientChartPage />} />,
  <Route
    key="patients-interview-print"
    path="/patients/:uuid/interview/print"
    element={<PatientInterviewPrintPage />}
  />,
];
