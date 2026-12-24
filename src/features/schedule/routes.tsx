import { lazy } from 'react';
import { Route } from 'react-router-dom';
import { HAS_PROCEDURE_ORDERS } from './hooks/use-procedure-orders';
import { HAS_SELF_CHECK_IN } from './hooks/use-self-check-in';

// Each page is its own chunk, loaded on first visit — see `Suspense` in the shell.
const SchedulePage = lazy(() => import('./pages/schedule-page'));
const PickATimePage = lazy(() => import('./pages/pick-a-time-page'));
const SelfCheckInPage = lazy(() => import('./pages/self-check-in-page'));
const CheckInPage = lazy(() => import('./pages/check-in-page'));

/** `/schedule` and `/schedule/waitlist` — the tab rides in the path, like leads.
 *  `/schedule/check-in/<appointment uuid>` is a procedure's paperwork before check-in.
 *  `/encounters/<appointment uuid>` lives in `features/encounters`. */
export const scheduleRoutes = [
  <Route key="schedule" path="/schedule" element={<SchedulePage />} />,
  <Route key="schedule-tab" path="/schedule/:tab" element={<SchedulePage />} />,
  <Route key="check-in" path="/schedule/check-in/:uuid" element={<CheckInPage />} />,
];

/** The patient's own pages, check-in and picking a procedure time: public, so spread OUTSIDE ProtectedRoute. Designs on the dummy data. */
export const schedulePublicRoutes = [
  ...(HAS_SELF_CHECK_IN ? [<Route key="self-check-in" path="/self-check-in" element={<SelfCheckInPage />} />] : []),
  ...(HAS_PROCEDURE_ORDERS ? [<Route key="pick-a-time" path="/pick-a-time" element={<PickATimePage />} />] : []),
];
