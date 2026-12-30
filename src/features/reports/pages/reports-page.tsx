import { useState } from 'react';
import { Box, IconButton, Typography } from '@mui/material';
import MenuIcon from '@mui/icons-material/Menu';
import { Link, Navigate, useParams } from 'react-router-dom';
import { CustomDrawer } from '../../../components/common';
import {
  bodySx,
  drawerRailSx,
  headActionsSx,
  headSx,
  pageSx,
  paneSx,
  railCaptionSx,
  railRowSx,
  railSx,
  railToggleSx,
  titleSx,
} from '../components/reports-styles';
import { REPORTS } from '../constants/report-catalogue';
import { usePermissionCheck } from '../../auth/hooks/use-permissions';
import ArActivityTable from '../components/ar-activity-table';
import PatientByCarrierTable from '../components/patient-by-carrier-table';
import PaymentAnalysisTable from '../components/payment-analysis-table';
import PostedProceduresTable from '../components/posted-procedures-table';
import ProcedureActivityTable from '../components/procedure-activity-table';
import AppointmentCancellationReport from '../components/appointment-cancellation-report';
import QualityReportTable from '../components/quality-report-table';
import CahpsReportTable from '../components/cahps-report-table';
import GeneralReport from '../components/general-report';
import ScheduledReports from '../components/scheduled-reports';
import { GlenwoodReport, ReferralConversionReport } from '../components/design-reports';
import TimeReportPage from './time-report-page';
import TimeExceptionsPage from './time-exceptions-page';
import { ReportActionsSlot } from '../components/report-actions-slot';
import type { ReportBy } from '../components/ar-activity-table';

const END_OF_YEAR_AR_BY: ReportBy[] = [
  { value: 'location', label: 'Location' },
  { value: 'billing_provider', label: 'Billing Provider' },
  { value: 'cpt_code', label: 'CPT Code' },
];
const PRODUCTIVITY_BY: ReportBy[] = [
  { value: 'cpt_code', label: 'Procedure Code' },
  { value: 'location', label: 'Location' },
  { value: 'performing_provider', label: 'Performing Provider' },
];

/**
 * Reports is one screen that opens on a report: the catalogue down a rail on
 * the left, the chosen report filling the rest. No landing hub, no back arrow.
 * The chosen report's controls sit in the page head, across from the title.
 */
export default function ReportsPage() {
  const { report } = useParams();
  const [actionsSlot, setActionsSlot] = useState<HTMLElement | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const can = usePermissionCheck();
  const reports = REPORTS.filter((entry) => can(entry.permission));
  if (!reports.some((entry) => entry.id === report)) {
    return <Navigate to={`/reports/${reports[0].id}`} replace />;
  }

  const railRows = reports.map((entry) => (
    <Box
      key={entry.id}
      component={Link}
      to={`/reports/${entry.id}`}
      aria-current={entry.id === report ? 'page' : undefined}
      onClick={() => setDrawerOpen(false)}
      // The open report stays in view when it sits below the rail's fold.
      ref={entry.id === report ? (el: HTMLElement | null) => el?.scrollIntoView({ block: 'nearest' }) : undefined}
      sx={railRowSx}
    >
      {entry.label}
    </Box>
  ));

  return (
    <ReportActionsSlot.Provider value={actionsSlot}>
      <Box sx={pageSx}>
        <Box sx={headSx} data-no-print>
          <IconButton aria-label="Open reports menu" onClick={() => setDrawerOpen(true)} sx={railToggleSx}>
            <MenuIcon />
          </IconButton>
          <Typography component="h1" sx={titleSx}>
            Reports
          </Typography>
          <Box ref={setActionsSlot} sx={headActionsSx} />
        </Box>

        {/* Below `md` the catalogue lives here instead of the rail. */}
        <CustomDrawer open={drawerOpen} title="Reports" drawerWidth={{ xs: '85vw', sm: '360px' }} onClose={() => setDrawerOpen(false)} closeOnBackdropClick>
          <Box component="nav" aria-label="Reports" sx={drawerRailSx}>
            {railRows}
          </Box>
        </CustomDrawer>

        <Box sx={bodySx}>
          <Box component="nav" aria-label="Reports" sx={railSx} data-no-print>
            <Typography sx={railCaptionSx}>Reports</Typography>
            {railRows}
          </Box>

          <Box sx={paneSx}>
            {report === 'time' && <TimeReportPage />}
            {report === 'time-exceptions' && <TimeExceptionsPage />}
            {report === 'end-of-year-ar' && <ArActivityTable title="End of year AR" name="end-of-year-ar" reportBy={END_OF_YEAR_AR_BY} />}
            {report === 'dpgi-tb' && <ProcedureActivityTable title="DPGI TB" name="dpgi-tb" />}
            {report === 'patient-by-carrier' && <PatientByCarrierTable />}
            {report === 'payment-analysis' && <PaymentAnalysisTable />}
            {report === 'posted-procedures' && <PostedProceduresTable />}
            {report === 'productivity-analysis' && <ArActivityTable title="Productivity Analysis" name="productivity-analysis" reportBy={PRODUCTIVITY_BY} />}
            {report === 'rrm' && <ProcedureActivityTable title="RRM" name="rrm" />}
            {report === 'rrm-procedures' && <ProcedureActivityTable title="RRM Procedures" name="rrm-procedures" proceduresOnly />}
            {report === 'appointment-cancellation-report' && <AppointmentCancellationReport />}
            {report === 'ademona-detection-rate' && <QualityReportTable measure="adr" />}
            {report === 'asc-09-follow-up-interval-average-risk-patients' && <QualityReportTable measure="asc09" />}
            {report === 'cahps-report' && <CahpsReportTable />}
            {report === 'general' && <GeneralReport />}
            {report === 'scheduled' && <ScheduledReports />}
            {report === 'referral-conversion' && <ReferralConversionReport />}
            {report?.startsWith('glenwood-') && <GlenwoodReport key={report} id={report} />}
          </Box>
        </Box>
      </Box>
    </ReportActionsSlot.Provider>
  );
}
