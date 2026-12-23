import { lazy } from 'react';
import { Route } from 'react-router-dom';

// Each page is its own chunk, loaded on first visit — see `Suspense` in the shell.
const SchedulePage = lazy(() => import('./pages/schedule-page'));
const CheckInPage = lazy(() => import('./pages/check-in-page'));

/** `/schedule` and `/schedule/waitlist` — the tab rides in the path, like leads.
 *  `/schedule/check-in/<appointment uuid>` is a procedure's paperwork before check-in.
 *  `/encounters/<appointment uuid>` lives in `features/encounters`. */
export const scheduleRoutes = [
  <Route key="schedule" path="/schedule" element={<SchedulePage />} />,
  <Route key="schedule-tab" path="/schedule/:tab" element={<SchedulePage />} />,
  <Route key="check-in" path="/schedule/check-in/:uuid" element={<CheckInPage />} />,
];
