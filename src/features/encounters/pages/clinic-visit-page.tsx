import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Box, IconButton, Typography } from '@mui/material';
import { useBlocker, useLocation, useNavigate, useParams } from 'react-router-dom';
import { CardSkeleton, ConfirmationPopUp, CustomButton, MaterialSymbol } from '../../../components/common';
import { useSnackbar } from '../../../hooks/use-snackbar';
import { apiErrorCode, describeApiError } from '../../../lib/api-error';
import { msg } from '../../../lib/field-schemas';
import { useGoBack } from '../hooks/use-go-back';
import { scribeLock, scribeVisitFor, useScribe } from '../hooks/use-scribe';
import { useVisitCoding } from '../hooks/use-visit-coding';
import { useVisitNote } from '../hooks/use-visit-note';
import { usePatientsRetrieve, usePatientsVitalsList } from '../../../sdk/patients';
import { useSchedulingAppointmentsRetrieve } from '../../../sdk/scheduling-appointments';
import { useSchedulingAppointmentsTriageRetrieve } from '../../../sdk/scheduling-triage';
import { palette } from '../../../theme/palette';
import { hiddenScrollbarSx } from '../../../theme/scrollbar';
import { clinicTime } from '../../schedule/data/clinic-time';
import ClinicalRail from '../components/clinical-rail';
import JoinCallControl from '../components/join-call-control';
import PatientCard from '../components/patient-card';
import ScribePanel from '../components/scribe-panel';
import ChartSummaryPanel from '../components/chart-summary-panel';
import SinceVisitPanel from '../components/since-visit-panel';
import RoomKioskPanel from '../components/room-kiosk-panel';
import { chartKiosk, roomKioskFor, useRoomKiosk } from '../hooks/use-room-kiosk';
import { chartSummaryFor, useChartSummary } from '../hooks/use-chart-summary';
import { sinceVisitFor, useSinceVisit } from '../hooks/use-since-visit';
import VisitVitalsPanel from '../components/visit-vitals-panel';
import SignAndLockDialog from '../components/visit-note/sign-and-lock-dialog';
import VisitCodingCard from '../components/visit-note/visit-coding-card';
import { noteCodes, scrollToCoding } from '../components/visit-note/visit-coding-schema';
import WithdrawSignatureDialog from '../components/visit-note/withdraw-signature-dialog';
import VisitNote from '../components/visit-note/visit-note';
import {
  applyNoteInsert, carryAnswers, hasAnswers, isTableValue, withSeeds,
  type NoteInsert, type VisitNoteFacts, type VisitNoteTemplate, type VisitNoteValue,
} from '../constants/visit-note-templates';
import { RAIL_NOTE_FIELD, VITALS_NOTE_FIELDS, findNoteField, vitalsTableFromSets } from '../data/clinical-rail-sections';
import { toCardPatient } from '../data/card-patient';
import { nextBadDates } from '../data/note-values';
import { getSession } from '../../auth/auth-storage';
import { useCan } from '../../auth/hooks/use-permissions';
import { visitFacts, visitSeeds } from '../data/visit-facts';
import AccessDenied from '../../auth/components/access-denied';
import { DATE_FORMAT } from '../../../lib/formatters';

const LEFT_WIDTH = 300;

/**
 * The clinic visit (design `screens/clinic-visit.html`) — what a Clinical
 * appointment opens into once triage is done: the patient on the left, the
 * visit note in the middle, the chart's own record in the rail on the right,
 * which is the same rail the procedure encounter mounts.
 *
 * UI only. The note lives in this page's state: there is no clinical
 * encounter endpoint yet, so Save as Draft and Save & Sign say what they did
 * and file nothing.
 */
export default function ClinicVisitPage() {
  const { uuid = '' } = useParams();
  const navigate = useNavigate();
  // Opened from a patient chart, leaving the note returns there.
  const from = (useLocation().state as { from?: string } | null)?.from;
  const goBack = useGoBack('/schedule');
  const { showError, showSuccess, showWarning, snackbar } = useSnackbar();
  // Open beside the note from md up; on a phone it would take the screen, so it starts as the bottom bar.
  const [railOpen, setRailOpen] = useState(() => !window.matchMedia('(max-width: 899.95px)').matches);
  // The editor's writer for the clinical rail's Copy: fills the section placed from a catalog field (KAN-1910).
  const addToNoteRef = useRef<((catalogKey: string, insert: NoteInsert) => boolean) | null>(null);

  const appointmentQuery = useSchedulingAppointmentsRetrieve(uuid, { query: { enabled: Boolean(uuid) } });
  const appointment = appointmentQuery.data?.data ?? null;
  const patientQuery = usePatientsRetrieve(appointment?.patient.uuid ?? '', { query: { enabled: Boolean(appointment) } });
  // The care type decides which form a note with nothing saved opens on.
  const note = useVisitNote(uuid, appointment?.care_type);
  // What triage recorded — a new note's Current Medications. A visit with no triage simply has none.
  const triage = useSchedulingAppointmentsTriageRetrieve(uuid, { query: { enabled: Boolean(uuid) } });
  const signsAnyEncounter = useCan('encounters.sign_encounter');
  // KAN-2456: signing locks the note, so Final sign-off & lock is needed as well as Sign Encounter.
  const canLock = useCan('encounters.final_signoff');
  // Save & Sign files the answers first (a write), so a role without Create / document visit note would be refused after the click.
  const canWrite = useCan('encounters.create_visit_note');
  // Same cache as the Coding card: its autosave keeps `missing` current, so Save & Sign can stop short of the dialog.
  const coding = useVisitCoding(uuid);
  // The AI scribe: a design on every clinic visit of the dummy data, so there is none on the real API.
  const scribeVisit = appointment ? scribeVisitFor(appointment.patient.mrn, appointment.patient.name) : undefined;
  // A sample encounter that already has a note shows what the scribe drafted; a visit just started asks for consent first.
  const scribe = useScribe(scribeVisit, appointment?.visit_note_status ? appointment.start_datetime : undefined);
  const [scribeOpen, setScribeOpen] = useState(false);
  // What arrived since the last visit, summarized: a design on the dummy data, so there is none on the real API.
  const sinceVisit = sinceVisitFor(appointment?.patient.mrn, appointment?.appointment_type?.name);
  const since = useSinceVisit(uuid);
  const [sinceOpen, setSinceOpen] = useState(false);
  // The earlier signed notes, summarized for reading before the visit: a design on the dummy data.
  // Not for a role refused the note itself: the summary would show what the note may not.
  const chartSummary = note.templatesForbidden ? undefined : chartSummaryFor(appointment?.patient.mrn, appointment?.appointment_type?.name);
  const chart = useChartSummary(appointment?.patient.mrn);
  const [chartOpen, setChartOpen] = useState(false);
  // What the patient entered on the exam-room kiosk, and the visit's time markers: a design on the dummy data.
  const roomKiosk = roomKioskFor(appointment?.patient.mrn);
  const kiosk = useRoomKiosk(uuid);
  const [kioskOpen, setKioskOpen] = useState(false);

  if (appointmentQuery.isPending || note.isLoading || triage.isPending) {
    return <Box sx={{ p: 3 }}><CardSkeleton fields={8} /></Box>;
  }
  if (!appointment) {
    return <Typography sx={{ p: 3, color: palette.negative.main }}>{describeApiError(appointmentQuery.error, 'Could not open this visit.')}</Typography>;
  }

  const start = clinicTime(appointment.start_datetime, appointment.timezone);
  const patient = toCardPatient(patientQuery.data?.data ?? null, appointment.patient.name, appointment.patient.mrn);

  // Telehealth only. Join Call opens the meeting link in a new tab; the note stays open here.
  const isTelehealth = appointment.visit_mode === 'telehealth';
  // The draft goes into the note on the clinician's word: the same people who may sign it.
  const mayScribe = Boolean(scribeVisit && note.template && !note.signed && canWrite && canLock && (signsAnyEncounter || appointment.provider.user === getSession()?.uuid));
  const noScribe = scribeLock(appointment.visit_mode);
  const canScribe = mayScribe && !noScribe;
  const showsScribe = canScribe && scribeOpen;
  // Inserting writes into the note, so it is offered to whoever may write this note, while it is not signed.
  const canSince = Boolean(sinceVisit && note.template && !note.signed && canWrite);
  const showsSince = canSince && sinceOpen && !showsScribe;
  // Read only, so whoever may open the visit may read it.
  const showsChart = Boolean(chartSummary) && chartOpen && !showsScribe && !showsSince;
  const showsKiosk = Boolean(roomKiosk) && kioskOpen && !showsScribe && !showsSince && !showsChart;

  return (
    <Box sx={{ height: '100vh', display: 'flex', flexDirection: 'column', minHeight: 0 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, py: 1.25, px: { xs: 1.5, md: 2 }, flexWrap: 'wrap', borderBottom: `1px solid ${palette.neutral['10']}` }}>
        <IconButton aria-label="Back" onClick={goBack} size="small" sx={{ color: palette.text.primary }}>
          <MaterialSymbol name="chevron_left" size={24} />
        </IconButton>
        <Box sx={{ flex: 1, minWidth: 200 }}>
          <Typography component="h1" sx={{ fontSize: 20, fontWeight: 600, color: palette.text.primary, lineHeight: 1.2 }}>Encounter</Typography>
          <Typography sx={{ fontSize: 13, color: palette.text.secondary }}>
            {[appointment.appointment_type?.name, appointment.provider.name, appointment.location?.name, start.format(DATE_FORMAT)].filter(Boolean).join(' · ')}
          </Typography>
        </Box>
        {isTelehealth && (
          <JoinCallControl link={appointment.meeting_link} />
        )}
        {mayScribe && noScribe ? <Typography sx={{ maxWidth: 260, fontSize: 12, lineHeight: 1.35, color: palette.text.secondary }}>{noScribe}</Typography> : null}
        {roomKiosk && !showsKiosk && (
          <CustomButton variant="outline" size="md" icon={<MaterialSymbol name="how_to_reg" size={18} />} onClick={() => { setScribeOpen(false); setSinceOpen(false); setChartOpen(false); setKioskOpen(true); }}>
            Room kiosk
          </CustomButton>
        )}
        {chartSummary && !showsChart && (
          <CustomButton variant="outline" size="md" icon={<MaterialSymbol name="description" size={18} />} onClick={() => { setScribeOpen(false); setSinceOpen(false); setKioskOpen(false); setChartOpen(true); }}>
            Chart summary
          </CustomButton>
        )}
        {canSince && !showsSince && sinceVisit && (
          <CustomButton variant="outline" size="md" icon={<MaterialSymbol name="inbox" size={18} />} onClick={() => { setScribeOpen(false); setChartOpen(false); setKioskOpen(false); setSinceOpen(true); }}>
            Since last visit ({sinceVisit.items.length})
          </CustomButton>
        )}
        {canScribe && !scribeOpen && (
          <CustomButton variant="outline" size="md" icon={<MaterialSymbol name="mic" size={18} />} onClick={() => { setSinceOpen(false); setChartOpen(false); setKioskOpen(false); setScribeOpen(true); }}>
            {scribe.listening ? 'AI scribe: recording' : 'AI scribe'}
          </CustomButton>
        )}
      </Box>

      <Box sx={{ flex: 1, minHeight: 0, display: 'grid', gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: `${LEFT_WIDTH}px minmax(0, 1fr) ${showsScribe || showsSince || showsChart || showsKiosk ? '420px' : railOpen ? '336px' : '40px'}` }, gridTemplateRows: { xs: 'auto minmax(max(480px, calc(100dvh - 120px)), 1fr) auto', md: 'minmax(0, 1fr)' }, overflowY: { xs: 'auto', md: 'visible' } }}>
        {/* Below md the page scrolls, so the patient panel takes its full height rather than a clipped inner scroll. */}
        <Box sx={{ p: 1.5, overflowY: { md: 'auto' }, minHeight: { md: 0 }, backgroundColor: palette.solid.white, borderRight: { md: `1px solid ${palette.neutral['10']}` }, ...hiddenScrollbarSx }}>
          {patientQuery.isLoading ? <CardSkeleton fields={5} /> : <PatientCard patient={patient} providerName={appointment.provider.name} />}
          {/* Infusion only: its vitals are taken several times over the chair (Vital 1..N). */}
          {appointment.care_type === 'infusion' && (
            <VisitVitalsPanel
              patientUuid={appointment.patient.uuid}
              appointmentUuid={appointment.uuid}
              readOnly={Boolean(note.signed)}
              onError={showError}
            />
          )}
        </Box>

        <Box sx={{ minHeight: 0, overflow: 'hidden' }}>
          {/* Mounted once the saved note has arrived: it seeds the editor's own
              state, so a refetch never overwrites what is being written. */}
          {!note.template && note.templatesForbidden ? (
            <AccessDenied />
          ) : !note.template ? (
            <Typography sx={{ p: 3, color: palette.text.secondary }}>
              No active note templates. Create one in Settings → Documents → Note Templates.
            </Typography>
          ) : (
          <VisitNoteEditor
            templates={note.templates}
            initialTemplate={note.template}
            initialValues={note.values}
            facts={visitFacts(appointment, patientQuery.data?.data ?? null)}
            seeds={{ ...note.intake, ...visitSeeds(appointment, triage.data?.data.medications ?? []) }}
            intake={note.intake}
            isNew={note.isNew}
            isSaving={note.isSaving}
            signed={note.signed}
            // KAN-1918: the signature is the encounter provider's, or a Sign Encounter holder's; the API refuses anyone else too.
            canSign={canLock && canWrite && (signsAnyEncounter || appointment.provider.user === getSession()?.uuid)}
            patientUuid={appointment.patient.uuid}
            addToNoteRef={addToNoteRef}
            codingMissing={!coding.hidden && Boolean(coding.coding?.missing.length)}
            onError={showError}
            // Infusion: the vitals table follows the sets taken in the left panel.
            vitalsAppointment={appointment.care_type === 'infusion' && !note.signed ? appointment.uuid : undefined}
            coding={(noteImpressions, signTried) => (
              <VisitCodingCard
                appointmentUuid={appointment.uuid} noteImpressions={noteImpressions} showMissing={signTried}
                seed={note.isNew ? [...appointment.indications] : undefined} onError={showError}
              />
            )}
            onSave={async (chosen, values) => {
              try {
                await note.save(chosen, values);
                // A draft is put down, not finished: the worklist of notes
                // still waiting for a signature is where it belongs. This page unmounts,
                // so the toast travels as the layout's arrival notice (KAN-1914).
                navigate(from ?? '/schedule/encounters', { state: { notice: 'Draft saved successfully.' } });
              } catch (error) {
                showError(describeApiError(error, 'The note could not be saved.'));
              }
            }}
            onSign={async (chosen, values, signedName) => {
              try {
                await note.signAndLock(chosen, values, signedName);
                // Signed, the note is a document rather than a form: what opens
                // next is the filed copy, not the boxes it was typed into.
                navigate(`/encounters/visit/${uuid}/summary`, { replace: true, state: { from, notice: `${chosen.title} signed and filed to the chart.` } });
              } catch (error) {
                // Missing visit codes are answered inside the dialog, beside a way to the Coding card.
                if (apiErrorCode(error) === 'coding_incomplete') throw error;
                showError(describeApiError(error, 'The note could not be signed.'));
              }
            }}
            onWithdraw={async (reason) => {
              try {
                await note.withdrawSignature(reason);
                showSuccess('Signature withdrawn — the note can be amended.');
                return true;
              } catch (error) {
                showError(describeApiError(error, 'The signature could not be withdrawn.'));
                return false;
              }
            }}
          />
          )}
        </Box>

        {showsScribe && scribeVisit ? (
          <ScribePanel
            visit={scribeVisit}
            run={scribe}
            onCopy={(field, insert) => addToNoteRef.current?.(field, insert) ?? false}
            onClose={() => setScribeOpen(false)}
            onSuccess={showSuccess}
            onError={showError}
          />
        ) : showsSince && sinceVisit ? (
          <SinceVisitPanel
            since={sinceVisit}
            patient={appointment.patient.name}
            run={since}
            onCopy={(field, insert) => addToNoteRef.current?.(field, insert) ?? false}
            onClose={() => setSinceOpen(false)}
            onSuccess={showSuccess}
            onError={showError}
          />
        ) : showsChart && chartSummary ? (
          <ChartSummaryPanel summary={chartSummary} patient={appointment.patient.name} run={chart} kiosk={chartKiosk(roomKiosk, kiosk.state, kiosk.mode)} onClose={() => setChartOpen(false)} />
        ) : showsKiosk && roomKiosk ? (
          <RoomKioskPanel
            visit={roomKiosk}
            visitId={uuid}
            patient={appointment.patient.name}
            run={kiosk}
            canAdd={canWrite}
            onSummary={chartSummary ? () => { setKioskOpen(false); setChartOpen(true); } : undefined}
            onClose={() => setKioskOpen(false)}
            onSuccess={showSuccess}
          />
        ) : (
        <ClinicalRail
          patientUuid={appointment.patient.uuid}
          appointmentUuid={appointment.uuid}
          open={railOpen}
          onToggle={() => setRailOpen((v) => !v)}
          // A signed note is not written to: Add links the row and copies its line instead.
          addToNote={note.signed ? undefined : (catalogKey, insert) => addToNoteRef.current?.(catalogKey, insert) ?? false}
          onError={showError}
          onSuccess={showSuccess}
          onWarning={showWarning}
        />
        )}
      </Box>
      {snackbar}
    </Box>
  );
}


/** The note as it is being written: which template is on the desk and what it
 *  holds. Its own component so the page can mount it with what was saved. */
function VisitNoteEditor({
  templates,
  initialTemplate,
  initialValues,
  facts,
  seeds,
  intake,
  isNew,
  isSaving,
  signed,
  canSign,
  patientUuid,
  addToNoteRef,
  vitalsAppointment,
  coding,
  codingMissing,
  onSave,
  onSign,
  onWithdraw,
  onError,
}: {
  templates: VisitNoteTemplate[];
  initialTemplate: VisitNoteTemplate;
  initialValues: Record<string, VisitNoteValue>;
  facts: VisitNoteFacts;
  /** What a question opens with, by catalog key: the reason, indications, triage medications and the interview's history. */
  seeds: VisitNoteFacts;
  /** The interview's history alone (KAN-2095): a saved draft's blank history questions take it too. */
  intake: VisitNoteFacts;
  /** Nothing saved yet — only then are the seeds filled in on opening. */
  isNew: boolean;
  /** Filled with "append these lines to the field read from `source`" — the rail's Copy uses it. */
  isSaving: boolean;
  signed: { signed_name: string; signed_at: string | null; signer_role?: string } | null;
  canSign: boolean;
  /** The chart the note's lookups (vitals) read. */
  patientUuid: string;
  /** The visit's Coding card, under the note; handed the codes the note's Impressions hold right now
   *  (undefined when the template has no Impressions section), so Copy from Impressions copies what is on screen;
   *  `signTried` once Save & Sign was clicked, so the card marks empty code lists red. */
  coding?: (noteImpressions: string[] | undefined, signTried: boolean) => ReactNode;
  /** The visit still lacks its codes: Save & Sign marks the Coding card and scrolls to it instead of opening the dialog. */
  codingMissing: boolean;
  addToNoteRef: React.MutableRefObject<((catalogKey: string, insert: NoteInsert) => boolean) | null>;
  /** Set for an open infusion note: its vitals table is kept to this visit's sets. */
  vitalsAppointment?: string;
  onSave: (template: VisitNoteTemplate, values: Record<string, VisitNoteValue>) => Promise<void> | void;
  onSign: (template: VisitNoteTemplate, values: Record<string, VisitNoteValue>, signedName: string) => Promise<void>;
  onWithdraw: (reason: string) => Promise<boolean>;
  /** Says why a save did not run (KAN-1817: a date box shows an invalid date). */
  onError: (message: string) => void;
}) {
  const [templateId, setTemplateId] = useState(initialTemplate.id);
  const [withdrawing, setWithdrawing] = useState(false);
  const [values, setValues] = useState(() => withSeeds(initialTemplate, initialValues, isNew ? seeds : intake));
  const [signing, setSigning] = useState(false);
  const [signTried, setSignTried] = useState(false);
  const [signError, setSignError] = useState<string | null>(null);
  // A template picked over written answers, waiting for the confirm (KAN-1913).
  const [pendingTemplate, setPendingTemplate] = useState<string | null>(null);
  // KAN-1817: date boxes showing an invalid date. While any does, nothing saves — the
  // box keeps what was typed and the note keeps its last good date instead of a blank.
  const [badDates, setBadDates] = useState<ReadonlySet<string>>(() => new Set());
  const template = templates.find((row) => row.id === templateId) ?? initialTemplate;
  const visitVitals = usePatientsVitalsList(patientUuid, { appointment: vitalsAppointment, page_size: 50 }, {
    query: { enabled: Boolean(vitalsAppointment) },
  });
  const vitalsField = template.sections.flatMap((section) => section.fields)
    .find((row) => row.source === VITALS_NOTE_FIELDS.table && row.type === 'table');
  const impressionsField = template.sections.flatMap((section) => section.fields).find((row) => row.source === RAIL_NOTE_FIELD.diagnosis);
  useEffect(() => {
    const sets = visitVitals.data?.data.results;
    if (!vitalsField || !sets) return;
    /* eslint-disable-next-line react-hooks/set-state-in-effect -- the visit's sets drive the table */
    setValues((current) => {
      const held = current[vitalsField.key];
      const next = vitalsTableFromSets(isTableValue(held) ? held : [], sets);
      return JSON.stringify(next) === JSON.stringify(held ?? []) ? current : { ...current, [vitalsField.key]: next };
    });
  }, [visitVitals.data, vitalsField]);
  // Answers go with their question; what the new template lacks is dropped, and its empty questions take the seeds.
  const switchTo = (id: string) => {
    const next = templates.find((row) => row.id === id);
    setBadDates(new Set());
    if (next) setValues(withSeeds(next, carryAnswers(template, next, values), seeds));
    setTemplateId(id);
    setPendingTemplate(null);
  };
  // KAN-1915: what was opened (or last filed) — anything else on screen is unsaved, and leaving asks first.
  // The infusion vitals table fills itself from the visit's sets on opening: that is not an edit.
  const snapshot = (answers: Record<string, VisitNoteValue>) =>
    JSON.stringify({ templateId, values: vitalsField ? { ...answers, [vitalsField.key]: undefined } : answers });
  const [baseline] = useState(() => snapshot(values));
  const dirty = !signed && snapshot(values) !== baseline;
  // Set while a save or sign runs, so its own navigation away is never stopped.
  const filing = useRef(false);
  const badDateMessage = () => {
    const [key] = badDates;
    if (!key) return null;
    const label = template.sections.flatMap((section) => section.fields).find((row) => row.key === key)?.label;
    return msg.invalid((label ?? 'Date').replace(/[\s:]+$/, ''));
  };
  // Every save goes through here: Save as Draft and the sign dialog's submit.
  const file = async (run: () => Promise<void> | void) => {
    const blocked = badDateMessage();
    if (blocked) {
      onError(blocked);
      return;
    }
    filing.current = true;
    try { await run(); } finally { filing.current = false; }
  };
  const blocker = useBlocker(() => dirty && !filing.current);
  useEffect(() => {
    if (!dirty) return undefined;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);
  // Kept current after every render, so Copy writes into this template.
  useEffect(() => {
    addToNoteRef.current = (catalogKey, insert) => {
      // By catalog key (the Clinical data tab), else by label (a past visit's section of the same name).
      const field = findNoteField(template.sections.flatMap((section) => section.fields), catalogKey);
      const next = field && applyNoteInsert(field, values[field.key], insert);
      if (!field || next === null || next === undefined) return false;
      // The page stays where it is (QA 04 Nov): the toast says where the lines went.
      setValues((current) => ({ ...current, [field.key]: next }));
      return true;
    };
  });

  return (
    <>
      <VisitNote
        // Field keys are row positions: a new template remounts, so no date box keeps the old one's typed text.
        key={template.id}
        templates={templates}
        template={template}
        values={values}
        facts={facts}
        patientUuid={patientUuid}
        isSaving={isSaving}
        signed={signed}
        canSign={canSign}
        onTemplate={(id) => (id !== template.id && hasAnswers(template, values) ? setPendingTemplate(id) : switchTo(id))}
        onChange={(key, value) => setValues((current) => ({ ...current, [key]: value }))}
        onDateError={(key, message) => setBadDates((current) => nextBadDates(current, key, message))}
        onSaveDraft={() => void file(() => onSave(template, values))}
        onSign={() => {
          setSignTried(true);
          const blocked = badDateMessage();
          if (blocked) onError(blocked);
          else if (codingMissing) scrollToCoding();
          else setSigning(true);
        }}
        onWithdraw={() => setWithdrawing(true)}
        below={coding?.(impressionsField && noteCodes(values[impressionsField.key]), signTried)}
      />
      <ConfirmationPopUp
        open={blocker.state === 'blocked'} onClose={() => blocker.reset?.()} title="Leave without saving?"
        message="This note has unsaved changes. Leave and lose them, or stay and Save as Draft." confirmLabel="Leave" cancelLabel="Stay"
        onConfirm={() => blocker.proceed?.()}
      />
      <ConfirmationPopUp
        open={pendingTemplate !== null} onClose={() => setPendingTemplate(null)} title="Change template?"
        message="Data entered in sections not present in the new template may be lost." confirmLabel="Change"
        onConfirm={() => pendingTemplate && switchTo(pendingTemplate)}
      />
      {withdrawing && signed && (
        <WithdrawSignatureDialog
          signedName={signed.signed_name}
          isSaving={isSaving}
          onClose={() => setWithdrawing(false)}
          onWithdraw={onWithdraw}
        />
      )}
      {signing && (
        <SignAndLockDialog
          isSaving={isSaving}
          error={signError}
          onShowCoding={() => { setSigning(false); setSignError(null); scrollToCoding(); }}
          onClose={() => { setSigning(false); setSignError(null); }}
          onSign={(signedName) => file(async () => {
            setSignError(null);
            // The page re-raises only a refusal for missing codes (`coding_incomplete`): said here, beside Go to Coding.
            try { await onSign(template, values, signedName); setSigning(false); } catch (error) {
              setSignError(describeApiError(error, 'Add the visit codes before signing.'));
            }
          })}
        />
      )}
    </>
  );
}
