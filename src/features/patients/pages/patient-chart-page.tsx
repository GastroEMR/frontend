import { useState, type ComponentType } from 'react';
import { Box, Skeleton } from '@mui/material';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import { CardSkeleton, CustomButton, ListEmptyState } from '../../../components/common';
import AlertsSummaryDialog from '../components/patient-chart-components/alerts-summary-dialog';
import ChartBanner from '../components/patient-chart-components/chart-banner';
import ChartPrintLetterhead from '../components/patient-chart-components/chart-print-letterhead';
import ChartSidebar from '../components/patient-chart-components/chart-sidebar';
import { SectionPlaceholder } from '../components/patient-chart-components/chart-primitives';
import { bodySx, workspaceSx } from '../components/patient-chart-components/patient-chart-styles';
import AllergiesModule from '../components/patient-chart-components/allergies-module';
import ClinicalModule from '../components/patient-chart-components/clinical-module';
import BillingModule from '../components/patient-chart-components/billing-module';
import AppointmentsModule from '../components/patient-chart-components/appointments-module';
import DiagnosesModule from '../components/patient-chart-components/diagnoses-module';
import OrdersModule from '../components/patient-chart-components/orders-module';
import HistoryModule from '../components/patient-chart-components/history-module';
import DocumentsModule from '../components/patient-chart-components/documents-module';
import PatientFormsModule from '../components/patient-forms-components/patient-forms-module';
import MedicationsModule from '../components/patient-chart-components/medications-module';
import NotesModule from '../components/patient-chart-components/notes-module';
import ProfileModule from '../components/patient-chart-components/profile-module';
import TasksModule from '../components/patient-chart-components/tasks-module';
import VisitNotesModule from '../components/patient-chart-components/visit-notes-module';
import VitalsModule from '../components/patient-chart-components/vitals-module';
import AccessDenied from '../../auth/components/access-denied';
import NoAccessPage from '../../auth/pages/no-access-page';
import { useCan, usePermissionCheck } from '../../auth/hooks/use-permissions';
import { CHART_NAV, type ChartSectionId } from '../constants/patient-chart-constants';
import { chartSectionPath, useChartSection } from '../hooks/use-chart-section';
import { chartAlertsSeen } from '../hooks/use-chart-alerts-session';
import { usePatientChart } from '../hooks/use-patient-chart';
import { usePatientAlertNotes } from '../hooks/use-patient-notes';
import { usePatientAllergies } from '../hooks/use-patient-allergies';
import { usePatientDiagnoses } from '../hooks/use-patient-diagnoses';
import type { ChartPatient } from '../types';
import { chartPageSx, chartStateSx } from './patient-chart-page-styles';

/** Without a page from the caller: the lot, as the alert notes are fetched. */
const ALL = { page_size: 200 };

/** Sections with a module behind them; the rest show the "releasing soon" panel. */
const CHART_MODULES: Partial<Record<ChartSectionId, ComponentType<{ patient: ChartPatient }>>> = {
  profile: ProfileModule,
  clinical: ClinicalModule,
  appointments: AppointmentsModule,
  'visit-notes': VisitNotesModule,
  vitals: VitalsModule,
  notes: NotesModule,
  documents: DocumentsModule,
  forms: PatientFormsModule,
  history: HistoryModule,
  tasks: TasksModule,
  diagnoses: DiagnosesModule,
  allergies: AllergiesModule,
  medication: MedicationsModule,
  orders: OrdersModule,
  billing: BillingModule,
};

/**
 * Patient chart: banner over a sidebar + workspace. The section lives in the
 * URL (`/patients/<uuid>/profile`) so every tab is linkable and Back
 * walks the sections.
 */
export default function PatientChartPage() {
  const navigate = useNavigate();
  const { uuid = '', section: sectionParam } = useParams<{ uuid: string; section: string }>();
  const { patient, isLoading, isError, isForbidden, refetch } = usePatientChart(uuid);
  const section = useChartSection();
  // Same query key as the Notes module, so the two share one request.
  const { activeAlerts, isLoading: alertsLoading } = usePatientAlertNotes(uuid);
  const { rows: allergies, isLoading: allergiesLoading } = usePatientAllergies(uuid, 'Active', ALL);
  const { rows: problems, isLoading: problemsLoading } = usePatientDiagnoses(uuid, 'Active', ALL);
  const digestReady = !alertsLoading && !allergiesLoading && !problemsLoading;
  const hasDigest = activeAlerts.length > 0 || allergies.length > 0 || problems.length > 0;
  // The digest opens once per chart opening (KAN-2037): switching sections, refreshing or
  // coming back from a visit summary must not bring it back; reopening the chart does
  // (KAN-109 AC5) — `useChartAlertsSession` in the app shell ends the session.
  const [digestSeenFor, setDigestSeenFor] = useState<string | null>(() => (chartAlertsSeen.is(uuid) ? uuid : null));
  const dismissDigest = () => {
    chartAlertsSeen.set(uuid);
    setDigestSeenFor(uuid);
  };
  const row = CHART_NAV.find((entry) => entry.id === section);
  const canSee = useCan(row?.permission);
  // A bare `/patients/<uuid>` opens on Profile; a role without that tab lands on its first one instead.
  const can = usePermissionCheck();
  const firstAllowed = CHART_NAV.find((entry) => can(entry.permission))?.id;

  if (isLoading) {
    return (
      <Box sx={chartPageSx} aria-busy aria-label="Loading chart">
        <Skeleton variant="rounded" height={96} sx={{ mb: 2, borderRadius: '10px' }} />
        <CardSkeleton fields={6} />
      </Box>
    );
  }

  if (isForbidden) {
    return (
      <Box sx={chartPageSx}>
        <AccessDenied message="You do not have permission to view this patient chart." />
      </Box>
    );
  }

  if (isError || !patient) {
    return (
      <Box sx={chartPageSx}>
        <Box sx={chartStateSx}>
          <ListEmptyState
            icon="warning"
            title="Couldn't load this chart"
            text="The patient may not exist, or the request failed."
          />
          <CustomButton variant="outline" onClick={() => refetch()}>
            Try again
          </CustomButton>
        </Box>
      </Box>
    );
  }

  const Module = CHART_MODULES[section];
  const label = row?.label ?? section;

  return (
    <Box sx={chartPageSx}>
      {digestReady && hasDigest && digestSeenFor !== uuid && (
        <AlertsSummaryDialog
          alerts={activeAlerts}
          allergies={allergies}
          problems={problems}
          onClose={dismissDigest}
          onReview={() => {
            dismissDigest();
            navigate(chartSectionPath(uuid, 'notes', 'alerts'));
          }}
        />
      )}
      <ChartPrintLetterhead />
      <ChartBanner patient={patient} />
      <Box sx={bodySx}>
        <ChartSidebar uuid={uuid} active={section} />
        <Box component="section" aria-label={label} sx={workspaceSx}>
          {!canSee ? (
            !sectionParam && firstAllowed ? <Navigate to={chartSectionPath(uuid, firstAllowed)} replace /> : <NoAccessPage />
          ) : Module ? (
            <Module key={section} patient={patient} />
          ) : (
            <SectionPlaceholder title={label} description={`${label} is releasing soon. We are putting the finishing touches on it.`} />
          )}
        </Box>
      </Box>
    </Box>
  );
}
