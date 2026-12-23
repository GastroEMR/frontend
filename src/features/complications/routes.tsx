import { Navigate, Route } from 'react-router-dom';

/** The tracker is the Settings → Reports Complications tab now; old links still land on it. */
export const complicationsRoutes = [
  <Route key="complications" path="/complications" element={<Navigate to="/settings/reports/complications" replace />} />,
];
