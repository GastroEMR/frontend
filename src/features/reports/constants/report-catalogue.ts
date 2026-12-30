import type { PermissionRequirement } from '../../navbar/nav-items';
import { HAS_REPORT_SCHEDULES } from '../data/report-schedules-data';

export interface ReportEntry {
  id: string;
  label: string;
  /** Who may open it; the rail leaves it off for everyone else. Unset = anyone who reaches Reports. */
  permission?: PermissionRequirement;
  /** Where its data is. Unset = the EMR. `glenwood` = the billing software, which needs a connection. */
  source?: 'glenwood';
}

/** Designs on the dummy data: referral conversion on sample rows, and the billing and claim reports that are pulled from Glenwood. */
export const DESIGN_REPORTS: ReportEntry[] = [
  { id: 'referral-conversion', label: 'Referral Conversion by Referring Provider', permission: 'reports.view_reports' },
  { id: 'glenwood-claim-status', label: 'Claim Status (Glenwood)', permission: 'reports.view_reports', source: 'glenwood' },
  { id: 'glenwood-claim-denials', label: 'Claim Denials (Glenwood)', permission: 'reports.view_reports', source: 'glenwood' },
  { id: 'glenwood-ar-aging', label: 'AR Aging (Glenwood)', permission: 'reports.view_reports', source: 'glenwood' },
];

/** Rail order. A new report is one entry here plus a case in `ReportsPage`. */
export const REPORTS: ReportEntry[] = [
  // Real data (`appointments/activity/`): Service, Procedure & Patient and Appointment Count, switched by tab.
  { id: 'general', label: 'General', permission: 'reports.view_reports' },
  { id: 'time', label: 'Time Report' },
  // Change requests #36–#41: the managers' review queue — the server refuses it to anyone else.
  { id: 'time-exceptions', label: 'Time Exceptions', permission: 'reports.view_all_time' },
  // Real data (`billing/reports/ar-activity/`), so it ships everywhere — to the roles that read practice reports.
  { id: 'end-of-year-ar', label: 'End of year AR', permission: 'reports.view_reports' },
  // Real data (`billing/reports/procedure-activity/`), shared with RRM and RRM Procedures.
  { id: 'dpgi-tb', label: 'DPGI TB', permission: 'reports.view_reports' },
  // Real data (`billing/reports/…`), so they ship everywhere — to the roles that read practice reports.
  { id: 'patient-by-carrier', label: 'Patient by Carrier', permission: 'reports.view_reports' },
  { id: 'payment-analysis', label: 'Payment Analysis', permission: 'reports.view_reports' },
  { id: 'posted-procedures', label: 'Posted Procedures', permission: 'reports.view_reports' },
  { id: 'productivity-analysis', label: 'Productivity Analysis', permission: 'reports.view_reports' },
  { id: 'rrm', label: 'RRM', permission: 'reports.view_reports' },
  { id: 'rrm-procedures', label: 'RRM Procedures', permission: 'reports.view_reports' },
  // Real data (`appointments/cancellations/`), so it ships everywhere — to the roles that read practice reports.
  { id: 'appointment-cancellation-report', label: 'Appointment Cancellation Report', permission: 'reports.view_reports' },
  // Real data (`encounters/procedure/quality/`): both colonoscopy quality measures read signed colonoscopy reports.
  { id: 'ademona-detection-rate', label: 'Adenoma Detection Rate', permission: 'reports.view_reports' },
  {
    id: 'asc-09-follow-up-interval-average-risk-patients',
    label: 'ASC-09 Follow-up Interval for Average Risk Patients',
    permission: 'reports.view_reports',
  },
  // Real data (`encounters/procedure/cahps/`): the OAS CAHPS file the ASC sends its survey vendor.
  { id: 'cahps-report', label: 'CAHPS Report', permission: 'reports.cahps_report' },
  // A design on the dummy data: reports that run on their own and are emailed (`docs/ai-agents/23-scheduled-reports.md`).
  ...(HAS_REPORT_SCHEDULES ? [...DESIGN_REPORTS, { id: 'scheduled', label: 'Scheduled Reports', permission: 'reports.view_reports' }] : []),
];

export const DEFAULT_REPORT = REPORTS[0].id;
