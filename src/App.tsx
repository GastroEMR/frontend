import { Suspense } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { authRoutes } from './features/auth'
import ProtectedRoute from './features/auth/components/protected-route'
import { AppLayout } from './features/navbar'
import { PdfViewerHost, RouteFallback } from './components/common'
import { billingRoutes } from './features/billing'
import { communicationRoutes } from './features/communication'
import { dashboardRoutes } from './features/dashboard'
import { encountersPublicRoutes, encountersRoutes } from './features/encounters'
import { leadsRoutes, leadsPublicRoutes } from './features/leads'
import { patientPortalRoutes } from './features/patient-portal'
import { complicationsRoutes } from './features/complications'
import { inventoryRoutes } from './features/inventory'
import { KioskLockGuard, kioskRoutes } from './features/kiosk'
import { patientsRoutes } from './features/patients'
import { profileRoutes } from './features/profile'
import { referralsRoutes } from './features/referrals'
import { reportsRoutes } from './features/reports'
import { schedulePublicRoutes, scheduleRoutes } from './features/schedule'
import { settingsRoutes } from './features/settings'
import { tasksRoutes } from './features/tasks'

/**
 * Every built navbar section contributes its own `Route[]` from
 * `features/<feature>/routes.tsx`. Spreading them here keeps this file a table
 * of contents rather than a place where route details accumulate, and keeps the
 * navbar's invariant checkable in one place: one entry per `ALL_NAV` item
 * (guarded by `features/navbar/nav-items.test.ts`, which imports this list).
 */
// The nav invariant test needs the real route list, not a mirror of it.
// eslint-disable-next-line react-refresh/only-export-components
export const FEATURE_ROUTES = [
  ...dashboardRoutes,
  ...leadsRoutes,
  ...patientsRoutes,
  ...referralsRoutes,
  ...scheduleRoutes,
  ...encountersRoutes,
  ...complicationsRoutes,
  ...inventoryRoutes,
  ...reportsRoutes,
  ...communicationRoutes,
  ...billingRoutes,
  ...tasksRoutes,
  ...settingsRoutes,
  // Reached from the navbar avatar rather than from a nav item, so this adds no
  // `ALL_NAV` entry — `nav-items.test.ts` checks that direction, not this one.
  ...profileRoutes,
]

function App() {
  return (
    // The boundary for the public pages, which sit outside both shells; each
    // shell has its own around its `<Outlet />`, so a page load inside one
    // never blanks the navbar.
    <>
    <Suspense fallback={<RouteFallback />}>
    <Routes>
      <Route path="/" element={<Navigate to="/login" replace />} />

      {/* Public auth routes */}
      {authRoutes}

      {/* Public lead registration — the clinic website's form */}
      {leadsPublicRoutes}

      {/* The patient's own check-in and procedure time: designs on the dummy data */}
      {schedulePublicRoutes}

      {/* The exam-room kiosk tablet: a design on the dummy data */}
      {encountersPublicRoutes}

      {/*
        Two portals behind one login. `ProtectedRoute` takes the portal it
        guards, so a session belonging to the other one is sent to its own home
        rather than shown a screen it has no right to — see `auth-storage`'s
        `portalOf`, and the backend's `user_type`.
      */}

      {/* The EHR: auth gate -> navbar shell -> pages */}
      <Route element={<ProtectedRoute portal="provider" />}>
        {/* While kiosk mode is on, every URL here leads back to the kiosk. */}
        <Route element={<KioskLockGuard />}>
          <Route element={<AppLayout />}>{FEATURE_ROUTES}</Route>
          {/* The lobby kiosk: signed in by staff, but no navbar for a patient to use. */}
          {kioskRoutes}
        </Route>
      </Route>

      {/*
        The patient portal. Its own gate and, in time, its own shell: the
        design gives it a sidebar and top bar of its own, so `AppLayout` — the
        practice's navbar — deliberately does not wrap these.
      */}
      <Route element={<ProtectedRoute portal="patient" />}>{patientPortalRoutes}</Route>

      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes>
    </Suspense>
    {/* Every PDF the app shows (invoices, receipts, statements, remits) opens in this reader, not a new tab. */}
    <PdfViewerHost />
    </>
  )
}

export default App
