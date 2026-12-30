import { useCallback, useState, type ReactNode } from 'react';
import { Box, IconButton, Typography } from '@mui/material';
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { CardSkeleton, CustomButton, MaterialSymbol } from '../../../components/common';
import { useSnackbar } from '../../../hooks/use-snackbar';
import { describeApiError } from '../../../lib/api-error';
import { DATETIME_FORMAT, formatDateTime } from '../../../lib/formatters';
import type { EncounterDetail } from '../../../sdk/schemas';
import { palette } from '../../../theme/palette';
import { NAVBAR_HEIGHT } from '../../navbar';
import PermissionGate from '../../auth/components/permission-gate';
import { canReschedule, RescheduleAppointmentDialog } from '../../schedule';
import { EncounterStatusChip } from '../../schedule/components/encounters-panel';
import { clinicTime } from '../../schedule/data/clinic-time';
import ChecklistDefaults from '../components/checklist/checklist-defaults';
import PreCheckSheet from '../components/checklist/pre-check-sheet';
import CheckoutStep from '../components/checkout/checkout-step';
import ClinicalRail from '../components/clinical-rail';
import DocumentStep from '../components/document-step';
import IntraStep from '../components/intra/intra-step';
import PatientCard from '../components/patient-card';
import PostProcedureStep from '../components/post-procedure/post-procedure-step';
import ConsentQuote from '../components/procedure/consent-quote';
import DischargeSheet from '../components/procedure/discharge-sheet';
import JoinCallControl from '../components/join-call-control';
import KioskModeButton from '../components/procedure/kiosk-mode-button';
import MedicationOrders from '../components/procedure/medication-orders';
import SpecForm from '../components/spec-form/spec-form';
import ReportTabs from '../components/procedure/report-tabs';
import StepRail from '../components/step-rail';
import { cardSx } from '../components/styles';
import { MSG } from '../constants/messages';
import { INTRA_SUBSTEPS, POST_PROCEDURE_SUBSTEPS, PROCEDURE_SUBSTEPS, stepById, substepOr, type StepKey } from '../constants/steps';
import { isConsentSigned, isFiled, stepStatusOf, substepStatusOf } from '../data/spec-values';
import { useSchedulingAppointmentsRetrieve } from '../../../sdk/scheduling-appointments';
import DeviceReadingStrip from '../components/device-reading-strip';
import { deviceReadingFor } from '../hooks/use-device-reading';
import { useGoBack } from '../hooks/use-go-back';
import { useEncounter } from '../hooks/use-encounter';
import { useEncounterLog } from '../hooks/use-encounter-log';

const LEFT_WIDTH = 352; // design --encv-left: 22rem

/** The toasts every step raises, and where a step's work moves the rail next. */
interface StepContext {
  encounter: EncounterDetail;
  substep: string | null;
  setSubstep: (id: string) => void;
  selectStep: (id: StepKey, sub?: string) => void;
  toasts: { onSuccess: (m: string) => void; onError: (m: string) => void; onInfo: (m: string) => void; onWarning: (m: string) => void };
  close: () => Promise<void>;
  isClosing: boolean;
  /** Opens the reschedule dialog on this appointment; null while it cannot be moved (or is still loading). */
  reschedule: (() => void) | null;
}

/** The working document of each step, by key — one row per step instead of a chain of ternaries. */
const STEP_BODIES: Record<StepKey, (c: StepContext) => ReactNode> = {
  checklist: (c) => (
    <DocumentStep
      key="checklist" encounter={c.encounter} docKey="checklist" stepLabel="Pre-procedure checklist" signIn="footer" signLabel="Update checklist"
      renderForm={(p) => <PreCheckSheet {...p} dob={c.encounter.patient.date_of_birth} patientUuid={c.encounter.patient.uuid} />}
      headerActions={(p) => <ChecklistDefaults spec={p.spec} disabled={p.disabled} onSuccess={c.toasts.onSuccess} onError={p.onError} />}
      extraActions={<PermissionGate permission="schedule.edit_appointment"><CustomButton variant="outline" onClick={() => c.reschedule?.()} disabled={!c.reschedule}>Reschedule</CustomButton></PermissionGate>}
      onSigned={() => c.selectStep('intra')} {...c.toasts}
    />
  ),
  intra: (c) => (
    <IntraStep
      encounter={c.encounter} tab={substepOr(INTRA_SUBSTEPS, c.substep)} onTab={c.setSubstep}
      onRecoverySigned={() => c.selectStep('pre-anaesthesia')} {...c.toasts}
    />
  ),
  'pre-anaesthesia': (c) => {
    const docKey = c.substep === 'anaes-preop' ? 'anaes-preop' : 'anaes-consent';
    return (
      <DocumentStep
        key={docKey} encounter={c.encounter} docKey={docKey} stepLabel="Pre-anaesthesia assessment"
        onSigned={() => (docKey === 'anaes-preop' ? c.selectStep('post-anaesthesia') : c.setSubstep('anaes-preop'))} {...c.toasts}
      />
    );
  },
  'post-anaesthesia': (c) => (
    <DocumentStep key="post-anaesthesia" encounter={c.encounter} docKey="post-anaesthesia" stepLabel="Post-anaesthesia" onSigned={() => c.selectStep('procedure')} {...c.toasts} />
  ),
  procedure: (c) => <ProcedureStep {...c} />,
  checkout: (c) => <CheckoutStep encounter={c.encounter} onSigned={() => c.selectStep('post-procedure')} {...c.toasts} />,
  'post-procedure': (c) => (
    <PostProcedureStep
      encounter={c.encounter} substep={substepOr(POST_PROCEDURE_SUBSTEPS, c.substep)} onTab={c.setSubstep} onClose={c.close} isClosing={c.isClosing} {...c.toasts}
    />
  ),
};

/**
 * The procedure-day encounter (design `screens/encounter.html`): patient card
 * and 7-step rail on the left, the working document in the middle, the
 * chart's clinical data on the right. The route carries the appointment uuid;
 * the page opens (or re-opens) the encounter and lands on its current step.
 */
export default function EncounterPage() {
  const { uuid = '' } = useParams();
  const navigate = useNavigate();
  const goBack = useGoBack('/schedule');
  const { showError, showSuccess, showInfo, showWarning, snackbar } = useSnackbar();
  const enc = useEncounter(uuid);
  const [step, setStep] = useState<StepKey | null>(null);
  // The substep rides in the URL (`?sub=orders`) so a refresh reopens it; the step itself is kept server-side.
  const [params, setParams] = useSearchParams();
  const location = useLocation();
  const substep = params.get('sub');
  const setSubstep = useCallback((sub: string | null) => setParams((p) => {
    if (sub) p.set('sub', sub); else p.delete('sub');
    return p;
  // Keep the router state: it carries `from`, so Back still returns to the chart / list this was opened from.
  }, { replace: true, state: location.state }), [setParams, location.state]);
  const [railOpen, setRailOpen] = useState(false);
  const [rescheduling, setRescheduling] = useState(false);
  const { encounter, selectStep: persistStep } = enc;
  const picked: StepKey = step ?? encounter?.current_step ?? 'checklist';
  // KAN-1826: the checklist waits for the patient's consent. Until it is signed
  // (at check-in or here), the checklist opens Procedure › Patient consent
  // instead, and that consent's signature brings the rail back to the checklist.
  const consentFirst = Boolean(
    encounter && encounter.status !== 'closed' && picked === 'checklist'
    && !isConsentSigned(encounter) && !isFiled(encounter, 'checklist'),
  );
  const current: StepKey = consentFirst ? 'procedure' : picked;
  const shownSubstep = consentFirst ? 'patient-consent' : substep;
  // The encounter carries no visit mode: the appointment says whether this is a video visit.
  const appointmentQuery = useSchedulingAppointmentsRetrieve(encounter?.appointment ?? '', { query: { enabled: Boolean(encounter?.appointment) } });
  const appointment = appointmentQuery.data?.data;

  const selectStep = useCallback((id: StepKey, sub?: string) => {
    setStep(id);
    setSubstep(sub ?? stepById(id)?.substeps[0]?.id ?? null);
    // The rail selection is kept for the next visit; a closed encounter keeps the step it closed on.
    if (encounter && id !== encounter.current_step && encounter.status !== 'closed') {
      persistStep(id).catch(() => { /* the rail still moves; the server copy catches up on the next write */ });
    }
  }, [encounter, persistStep, setSubstep]);
  const statusOf = useCallback((id: string) => stepStatusOf(encounter?.step_status, id), [encounter]);

  const substepStatus = useCallback((id: string) => (encounter ? substepStatusOf(encounter, id) : null), [encounter]);

  if (enc.isLoading) {
    return <Box sx={{ p: 3 }}><CardSkeleton fields={8} /></Box>;
  }
  if (!encounter) {
    // Still a way out, e.g. a cancelled appointment's "has no encounter" (KAN-1928).
    return (
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, p: 3 }}>
        <IconButton aria-label="Back" onClick={goBack} size="small" sx={{ color: palette.text.primary }}>
          <MaterialSymbol name="chevron_left" size={24} />
        </IconButton>
        <Typography sx={{ color: palette.negative.main }}>{describeApiError(enc.error, 'Could not open this encounter.')}</Typography>
      </Box>
    );
  }
  const start = clinicTime(encounter.start_datetime, encounter.timezone);
  const context: StepContext = {
    encounter, substep: shownSubstep, setSubstep, selectStep,
    toasts: { onSuccess: showSuccess, onError: showError, onInfo: showInfo, onWarning: showWarning },
    close: enc.close, isClosing: enc.isClosing,
    // KAN-1856: the move happens here — the same appointment row moves, so the encounter stays with it.
    // Once the checklist is filed the patient is in the day's flow and the visit can no longer move.
    reschedule: appointment && encounter.status !== 'closed' && !isFiled(encounter, 'checklist') && canReschedule(appointment) ? () => setRescheduling(true) : null,
  };

  return (
    <Box sx={{ height: `calc(100vh - ${NAVBAR_HEIGHT}px)`, display: 'flex', flexDirection: 'column', minHeight: 0, px: { xs: 1.5, md: 3 }, pb: { xs: 1.5, md: 2 } }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, py: 1.5, flexWrap: 'wrap' }}>
        <IconButton aria-label="Back" onClick={goBack} size="small" sx={{ color: palette.text.primary }}>
          <MaterialSymbol name="chevron_left" size={24} />
        </IconButton>
        <Box sx={{ flex: 1, minWidth: 200 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <Typography component="h1" sx={{ fontSize: 20, fontWeight: 600, color: palette.text.primary, lineHeight: 1.2 }}>Encounter</Typography>
            {/* Signed once the procedure report is signed — the encounter's note. */}
            <EncounterStatusChip signed={encounter.report_status === 'signed'} />
          </Box>
          <Typography sx={{ fontSize: 13, color: palette.text.secondary }}>
            {encounter.appointment_type?.name ?? 'Procedure'} · {encounter.provider.name} · {encounter.location?.name ?? '—'} · {start.format(`ddd, ${DATETIME_FORMAT}`)}
          </Typography>
        </Box>
        <Box sx={{ display: { xs: 'none', xl: 'flex' }, gap: 3 }}>
          <HeaderFact label="Procedure" value={encounter.procedure_name || '—'} />
          <HeaderFact label="Endoscopist" value={encounter.provider.name} />
          {appointment?.reschedule_reason && <HeaderFact label="Rescheduled" value={appointment.reschedule_reason} />}
          {encounter.status === 'closed' && <HeaderFact label="Closed" value={formatDateTime(encounter.closed_at)} />}
        </Box>
        {/* Join Call opens the meeting link in a new tab; steps save as they go. */}
        {appointment?.visit_mode === 'telehealth' && <JoinCallControl link={appointment.meeting_link} />}
      </Box>

      <Box sx={{ flex: 1, minHeight: 0, display: 'grid', gap: 1.5, gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: `${LEFT_WIDTH}px minmax(0, 1fr) ${railOpen ? '336px' : '40px'}` }, gridTemplateRows: { xs: 'auto minmax(480px, 1fr) auto', md: 'minmax(0, 1fr)' }, overflowY: { xs: 'auto', md: 'visible' } }}>
        <Box sx={{ ...cardSx, p: 1.25, overflowY: 'auto', minHeight: 0 }}>
          <PatientCard patient={encounter.patient} providerName={encounter.provider.name} />
          <StepRail current={current} substep={shownSubstep} statusOf={statusOf} substepStatusOf={substepStatus} onSelect={selectStep} />
        </Box>

        <Box sx={{ ...cardSx, minHeight: 0, overflow: 'hidden' }}>
          {STEP_BODIES[current](context)}
        </Box>

        <ClinicalRail
          patientUuid={encounter.patient.uuid}
          appointmentUuid={encounter.appointment}
          openedAt={encounter.opened_at}
          hideVitals
          open={railOpen}
          onToggle={() => setRailOpen((v) => !v)}
          onError={showError}
          onSuccess={showSuccess}
        />
      </Box>
      <RescheduleAppointmentDialog
        appointment={rescheduling ? appointment ?? null : null}
        onClose={() => setRescheduling(false)}
        onError={showError}
        // KAN-1856: a rescheduled visit is not today's work — back to the scheduler, carrying the toast.
        onSuccess={(message) => { setRescheduling(false); navigate('/schedule', { state: { notice: message } }); }}
      />
      {snackbar}
    </Box>
  );
}

function HeaderFact({ label, value }: { label: string; value: string }) {
  return (
    <Box>
      <Typography sx={{ fontSize: 11, color: palette.text.secondary }}>{label}</Typography>
      <Typography sx={{ fontSize: 13, fontWeight: 600 }}>{value}</Typography>
    </Box>
  );
}

/** Step 5: the MD's five substeps — three documents, the typed report, the discharge handout. */
/**
 * The Orders document. Its `med-orders` widget is the patient's medication list, kept through its own log
 * endpoints; the printed form lists the same drugs (the active ones), not the spec's standing ranges.
 */
function OrdersStep({ encounter, stepLabel, onSigned, toasts }: { encounter: EncounterDetail; stepLabel: string; onSigned: () => void; toasts: StepContext['toasts'] }) {
  const medOrders = useEncounterLog(encounter.uuid, 'med-orders');
  return (
    <DocumentStep
      encounter={encounter} docKey="orders" stepLabel={stepLabel} onSigned={onSigned} {...toasts}
      printLines={{ sedationMeds: medOrders.rows.filter((r) => r.status !== 'discontinued').map((r) => String(r.name)) }}
      renderForm={(p) => (
        <SpecForm {...p} after={p.signature} widgets={{ 'med-orders': () => <MedicationOrders encounter={encounter} readOnly={p.disabled} onError={toasts.onError} onSuccess={toasts.onSuccess} /> }} />
      )}
    />
  );
}

function ProcedureStep({ encounter, substep, setSubstep, selectStep, toasts }: StepContext) {
  const id = substepOr(PROCEDURE_SUBSTEPS, substep);
  const index = PROCEDURE_SUBSTEPS.findIndex((s) => s.id === id);
  const onNext = () => {
    const next = PROCEDURE_SUBSTEPS[index + 1];
    if (next) setSubstep(next.id); else selectStep('checkout');
  };
  const breadcrumb = 'Procedure';
  // Pre-op vital signs the ASC vitals machine sent (a design on the dummy data).
  const fromAsc = deviceReadingFor('asc');
  switch (id) {
    case 'patient-consent':
      // Consent signed: back into the day's flow — the checklist, when it is still to do.
      return <DocumentStep key={id} encounter={encounter} docKey={id} stepLabel={breadcrumb} intro={<ConsentQuote encounter={encounter} />} patientExtra={<KioskModeButton encounter={encounter} onSuccess={toasts.onSuccess} />} onSigned={isFiled(encounter, 'checklist') ? onNext : () => selectStep('checklist')} {...toasts} />;
    case 'pre-op':
      // KAN-846 AC3: fillable any time, signed once the patient is roomed (the checklist, itself behind consent).
      return <DocumentStep key={id} encounter={encounter} docKey={id} stepLabel={breadcrumb} intro={fromAsc ? <DeviceReadingStrip reading={fromAsc} patient={encounter.patient?.name} /> : undefined} signBlockedBy={isFiled(encounter, 'checklist') ? undefined : MSG.checklistFirst} onSigned={onNext} {...toasts} />;
    case 'orders':
      return <OrdersStep key={id} encounter={encounter} stepLabel={breadcrumb} onSigned={onNext} toasts={toasts} />;
    case 'procedure-report':
      return <ReportTabs key="report" encounter={encounter} onSigned={onNext} {...toasts} />;
    case 'discharge':
      return <DocumentStep key={id} encounter={encounter} docKey={id} stepLabel={breadcrumb} role="MD" renderForm={(p) => <DischargeSheet {...p} encounter={encounter} onInfo={toasts.onInfo} onSuccess={toasts.onSuccess} />} onSigned={() => undefined} {...toasts} />;
  }
}
