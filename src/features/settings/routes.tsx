import { lazy } from 'react';
import { Navigate, Route } from 'react-router-dom';
import { SectionPlaceholder } from '../../components/common';
import { APPOINTMENT_TAB_ID_DEFAULT } from './constants/appointment-constants/appointment-constants';
import { DEFAULT_MASTER_TAB } from './constants/master-constants/master-constants';
import { PROVIDER_TAB_ID_DEFAULT } from './constants/provider-constants/provider-constants';

// Each page is its own chunk, loaded on first visit — see `Suspense` in the shell.
// A design on sample data (`data/ai-agents.ts`): dropped, page and route, from a build on the real API.
const AiAgentsPage = import.meta.env.VITE_USE_DUMMY_DATA === 'true' ? lazy(() => import('./pages/ai-agents-page')) : null;
const EstimateRulesPage = import.meta.env.VITE_USE_DUMMY_DATA === 'true' ? lazy(() => import('./pages/estimate-rules-page')) : null;
const ProviderUpdatePage = import.meta.env.VITE_USE_DUMMY_DATA === 'true' ? lazy(() => import('./pages/provider-update-page')) : null;
const AppointmentAvailabilityPage = lazy(() => import('./pages/appointment-availability-page'));
const NoteTemplateBuilderPage = lazy(() => import('./pages/note-template-builder-page'));
const NoteTemplatesPage = lazy(() => import('./pages/note-templates-page'));
const AppointmentPage = lazy(() => import('./pages/appointment-page'));
const MasterPage = lazy(() => import('./pages/master-page'));
const PracticeLocationPage = lazy(() => import('./pages/practice-location-page'));
const PracticeRolePage = lazy(() => import('./pages/practice-role-page'));
const PracticePage = lazy(() => import('./pages/practice-page'));
const ProviderPage = lazy(() => import('./pages/provider-page'));
const SettingsReportsPage = lazy(() => import('./pages/settings-reports-page'));
const SettingsPage = lazy(() => import('./pages/settings-page'));

/**
 * Settings routes. Spread into the authenticated branch of `App.tsx`, so they
 * render behind `<ProtectedRoute>` and inside the `<AppLayout>` navbar shell.
 *
 * The wildcard catches every `/settings/<group>/<screen>` row the landing cards
 * link to. Those screens are not built yet, and `App.tsx` ends in a catch-all
 * that redirects unknown paths to `/login` — without this, clicking a card row
 * would sign the user out instead of dead-ending politely.
 */
export const settingsRoutes = [
  <Route key="settings" path="/settings" element={<SettingsPage />} />,
  // Bare `/settings/appointment` has no screen of its own, so it opens the first tab.
  <Route
    key="settings-appointment-index"
    path="/settings/appointment"
    element={<Navigate to={`/settings/appointment/${APPOINTMENT_TAB_ID_DEFAULT}`} replace />}
  />,
  <Route
    key="settings-appointment"
    path="/settings/appointment/:tab"
    element={<AppointmentPage />}
  />,
  /*
   * One provider's own preferences, below the availability list. Declared before
   * the wildcard so these four-segment paths reach the page rather than the
   * "coming soon" placeholder.
   */
  <Route
    key="settings-availability"
    // The tab is optional so a bare `/availability/<id>` still lands somewhere:
    // the page falls back to the first tab, and clicking a tab fills the segment
    // in. That beats a redirect component, which this file cannot export
    // alongside `settingsRoutes` without breaking fast refresh.
    path="/settings/appointment/availability/:providerId/:tab?"
    element={<AppointmentAvailabilityPage />}
  />,
  // Bare `/settings/provider` has no screen of its own, so it opens the first tab.
  <Route
    key="settings-provider-index"
    path="/settings/provider"
    element={<Navigate to={`/settings/provider/${PROVIDER_TAB_ID_DEFAULT}`} replace />}
  />,
  <Route key="settings-provider" path="/settings/provider/:tab" element={<ProviderPage />} />,
  // Bare `/settings/practice` opens the first tab the role may read (the page picks it), not always
  // Profile — a role without Profile was bounced out of Settings (KAN-2456).
  <Route key="settings-practice-index" path="/settings/practice" element={<PracticePage />} />,
  <Route key="settings-practice" path="/settings/practice/:tab" element={<PracticePage />} />,
  /*
   * Add and edit for one location, below the Locations tab. Declared before the
   * wildcard so these four-segment paths reach the form rather than the
   * "coming soon" placeholder. `new` is the reserved id for creating.
   */
  <Route
    key="settings-practice-location"
    path="/settings/practice/locations/:locationId"
    element={<PracticeLocationPage />}
  />,
  // The permission editor for one role, below the Roles tab.
  <Route
    key="settings-practice-role"
    path="/settings/practice/roles/:roleId"
    element={<PracticeRolePage />}
  />,
  // Bare `/settings/master` has no list to show, so it opens the first one.
  <Route
    key="settings-master-index"
    path="/settings/master"
    element={<Navigate to={`/settings/master/${DEFAULT_MASTER_TAB}`} replace />}
  />,
  <Route key="settings-master" path="/settings/master/:tab" element={<MasterPage />} />,
  /*
   * Documents & Templates. The two tabs are two routes so a bookmarked Macros
   * tab opens on Macros. Only templates have a builder below them — a macro is
   * two fields and is written in a dialog. `new` is the reserved id for
   * creating. Declared before the wildcard, like the rest.
   */
  <Route
    key="settings-note-templates"
    path="/settings/documents/note-templates"
    element={<NoteTemplatesPage />}
  />,
  <Route
    key="settings-note-template-builder"
    path="/settings/documents/note-templates/:templateId"
    element={<NoteTemplateBuilderPage />}
  />,
  <Route key="settings-macros" path="/settings/documents/macros" element={<NoteTemplatesPage />} />,
  // The audit log is the Reports card's Audit Logs tab now (change request #43); old links still land on it.
  <Route key="settings-audit-log" path="/settings/audit-log/all-activity" element={<Navigate to="/settings/reports/audit-logs" replace />} />,
  // Payer allowed amounts are entered on the procedure (Masters → CPT → Add / Edit); the old screen's link lands there.
  <Route key="settings-billing-fee-schedule" path="/settings/billing/fee-schedule" element={<Navigate to="/settings/master/cpt-codes" replace />} />,
  // Settings → Reports (change request #43): Time Reports, Recall Reports, Audit Logs and Complications, one tab each.
  <Route key="settings-reports" path="/settings/reports/:tab" element={<SettingsReportsPage />} />,
  <Route key="settings-reports-index" path="/settings/reports" element={<Navigate to="/settings/reports/time-reports" replace />} />,
  // The Time Report moved to the Reports section; old bookmarks still land on it.
  <Route
    key="settings-time-report"
    path="/settings/time-clock/report"
    element={<Navigate to="/reports/time" replace />}
  />,
  ...(EstimateRulesPage ? [<Route key="settings-estimate-rules" path="/settings/ai-agents/estimate-rules" element={<EstimateRulesPage />} />] : []),
  ...(ProviderUpdatePage ? [<Route key="settings-provider-update" path="/settings/ai-agents/provider-update" element={<ProviderUpdatePage />} />] : []),
  ...(AiAgentsPage ? [<Route key="settings-ai-agents" path="/settings/ai-agents/manage?" element={<AiAgentsPage />} />] : []),
  <Route
    key="settings-section"
    path="/settings/*"
    element={
      <SectionPlaceholder
        title="Settings"
        description="This settings screen is coming soon."
      />
    }
  />,
];
