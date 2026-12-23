export { patientsRoutes } from './routes';
// Mounted in the app shell: ends the chart's acknowledged-alerts session once the user leaves the chart.
export { useChartAlertsSession } from './hooks/use-chart-alerts-session';
/** The Appointment Details drawer's Patient Interview button — the Forms tab's drawer. */
export { default as PatientInterviewButton } from './components/patient-forms-components/patient-interview-button';
// The practice letterhead + margins the interview prints with — reused by the
// scheduler's check-in consents so every printed page carries the same header.
export { InterviewPrintHeader as PrintLetterhead } from './components/patient-chart-components/interview-print-letterhead';
export { default as ChartPrintLetterhead } from './components/patient-chart-components/chart-print-letterhead';
// Moved into Settings with the print constants; re-exported so the print sheets' import stays put.
export { marginInchesOf } from '../settings';
// The chart's vitals formatting, reused by the encounter's Clinical data rail
// so the two never disagree on units.
export { toVitalRow } from './hooks/use-patient-vitals';
export { socialQuantity } from './hooks/use-patient-history';
export { DocumentAddDialog, DocumentEditDialog, VitalsAddDialog, VitalsEditDialog } from './components/patient-chart-components/rail-add-dialogs';
export { default as HistoryQuickEdit, type HistoryKind, type HistoryPending } from './components/patient-chart-components/history-quick-edit';
// The eligibility answer as the gEstimator's step 2 shows it — one reading of a 271 for both screens.
export { codeLabel, groupBenefits, eligibilityErrorMessage, moneyOrNA, type BenefitRow } from './components/eligibility/eligibility-benefits';
export { default as EligibilityResultDialog, EligibilityStatusChip, EligibilityStatusLine } from './components/eligibility/eligibility-result-dialog';
// Billing's claim menu checks the secondary policy with the same call.
export { useEligibilityCheck, useLatestPolicyEligibility } from './hooks/use-eligibility-checks';
// Every screen's Check eligibility: for the appointment (the screen's, else the upcoming one) with its provider → refused, or no appointment → Change Provider.
export { useEligibilityWithProvider } from './hooks/use-eligibility-with-provider';
// Add Card through Stripe's own card field — the desk's Collect Payment and the portal's.
export { default as StripeCardDialog } from './components/patient-chart-components/stripe-card-dialog';
// Edit Card (number read-only) — the chart's and the portal's.
export { default as EditCardDialog } from './components/patient-chart-components/edit-card-dialog';
