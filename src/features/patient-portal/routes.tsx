import { lazy } from 'react';
import { Navigate, Route } from 'react-router-dom';
import PatientPortalLayout from './layouts/patient-portal-layout';
import { PORTAL_ROOT_PATH } from './layouts/patient-portal-nav';

// Each screen is its own chunk, loaded on first visit — see `Suspense` in the layout.
const PatientAppointmentPage = lazy(() => import('./appointment/pages/patient-appointment-page'));
const VisitSummaryPage = lazy(() => import('./appointment/pages/visit-summary-page'));
const PatientBillingPage = lazy(() => import('./billing/pages/patient-billing-page'));
const PatientCollectPaymentPage = lazy(() => import('./billing/pages/patient-collect-payment-page'));
const PatientDashboardPage = lazy(() => import('./dashboard/pages/patient-dashboard-page'));
const PatientDocumentsPage = lazy(() => import('./documents/pages/patient-documents-page'));
const PatientFormsPage = lazy(() => import('./forms/pages/patient-forms-page'));
const PatientInterviewFormPage = lazy(() => import('./forms/pages/patient-interview-form-page'));
const PatientHealthRecordsPage = lazy(() => import('./health-records/pages/patient-health-records-page'));
const PatientMessagesPage = lazy(() => import('./messages/pages/patient-messages-page'));
const PatientProfilePage = lazy(() => import('./profile/pages/patient-profile-page'));
const ProfileDetailsTab = lazy(() => import('./profile/components/profile-details-tab'));
const InsuranceDetailsTab = lazy(() => import('./profile/components/insurance-details-tab'));
// Card Details: local, dev, qa and stage only (see `profile/components/profile-tabs.tsx`).
const CardDetailsTab = lazy(() => import('./profile/components/card-details-tab'));

/**
 * The patient portal's route tree, under `/patient`.
 *
 * Spread into its OWN `<ProtectedRoute portal="patient">` branch in `App.tsx`,
 * never into `FEATURE_ROUTES` — that array is the EHR's, and `navbar`'s
 * `nav-items.test.ts` asserts one route per nav item over it. These screens
 * have no navbar entry and never should: the portal draws its own shell.
 *
 * `PatientPortalLayout` wraps them all as a layout route, so the top bar and
 * sidebar mount once and survive navigation between sections rather than being
 * rebuilt per page.
 *
 * ONE ROUTE PER `PORTAL_NAV` ENTRY, and `patient-portal-nav.test.ts` holds that
 * invariant — a nav row with no route falls through to `App.tsx`'s catch-all,
 * which redirects to sign-in, so a dead link would not 404: it would silently
 * look like the patient got logged out. The EHR learned that one the hard way
 * (see the same guard in `features/navbar`).
 */
export const patientPortalRoutes = [
  <Route key="patient-shell" element={<PatientPortalLayout />}>
    {/* Bare `/patient` — a bookmark, a typed URL, the emailed link's stem.
        One answer to "where does a patient start", shared with `PORTAL_HOME`. */}
    <Route path="/patient" element={<Navigate to={PORTAL_ROOT_PATH} replace />} />

    <Route path="/patient/dashboard" element={<PatientDashboardPage />} />
    {/*
      Profile is itself a layout: its tab bar mounts once and the three tabs
      are child routes, so each tab is a real address — Back works between
      them and a bookmark lands on the tab it was made on. The sidebar keys
      its highlight on the first path segment, so all three light Profile.
    */}
    <Route path="/patient/profile" element={<PatientProfilePage />}>
      <Route index element={<ProfileDetailsTab />} />
      <Route path="insurance" element={<InsuranceDetailsTab />} />
      <Route path="cards" element={<CardDetailsTab />} />
    </Route>
    <Route path="/patient/appointment" element={<PatientAppointmentPage />} />
    {/* A leaf of Appointment: the sidebar keeps Appointment lit (first path segment). */}
    <Route path="/patient/appointment/visit-summary" element={<VisitSummaryPage />} />
    <Route path="/patient/health-records" element={<PatientHealthRecordsPage />} />
    <Route path="/patient/forms" element={<PatientFormsPage />} />
    <Route path="/patient/forms/interview" element={<PatientInterviewFormPage />} />
    <Route path="/patient/documents" element={<PatientDocumentsPage />} />
    <Route path="/patient/messages" element={<PatientMessagesPage />} />
    <Route path="/patient/billing" element={<PatientBillingPage />} />
    {/* A leaf of Billing: the sidebar keeps Billing lit (first path segment). */}
    <Route path="/patient/billing/pay/:uuid" element={<PatientCollectPaymentPage />} />
  </Route>,
];
