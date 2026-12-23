import { lazy } from 'react';
import { Route } from 'react-router-dom';

const KioskPage = lazy(() => import('./pages/kiosk-page'));

/** `/kiosk` — the lobby tablet. Rendered outside `AppLayout`: no nav a patient could walk into. */
export const kioskRoutes = [<Route key="kiosk" path="/kiosk" element={<KioskPage />} />];
