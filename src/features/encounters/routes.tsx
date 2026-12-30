import { lazy } from 'react';
import { Route } from 'react-router-dom';
import { HAS_ROOM_KIOSK } from './hooks/use-room-kiosk';

const EncounterPage = lazy(() => import('./pages/encounter-page'));
const ClinicVisitPage = lazy(() => import('./pages/clinic-visit-page'));
const EncounterSummaryPage = lazy(() => import('./pages/encounter-summary-page'));
const RoomKioskPage = lazy(() => import('./pages/room-kiosk-page'));

/** `/encounters/<appointment uuid>` — the procedure-day encounter a scheduled procedure is started into.
 *  `/encounters/visit/<appointment uuid>` — the clinic visit a Clinical appointment's triage hands over to.
 *  `/encounters/visit/<appointment uuid>/summary` — that note once it is signed, as it was filed.
 *  The specific path is declared first: `visit` would otherwise be read as an appointment uuid. */
export const encountersRoutes = [
  <Route key="visit-summary" path="/encounters/visit/:uuid/summary" element={<EncounterSummaryPage />} />,
  <Route key="clinic-visit" path="/encounters/visit/:uuid" element={<ClinicVisitPage />} />,
  <Route key="encounter" path="/encounters/:uuid" element={<EncounterPage />} />,
];

/** The exam-room kiosk tablet, the patient's own page: public, so spread OUTSIDE ProtectedRoute. A design on the dummy data. */
export const encountersPublicRoutes = HAS_ROOM_KIOSK ? [<Route key="room-kiosk" path="/room-kiosk" element={<RoomKioskPage />} />] : [];
