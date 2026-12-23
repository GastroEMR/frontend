import { useEffect, useMemo, useRef, useState } from 'react';
import dayjs from '../../../lib/dayjs';
import { Box, IconButton, Typography } from '@mui/material';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { CardSkeleton, CustomButton, MaterialSymbol } from '../../../components/common';
import { useSnackbar } from '../../../hooks/use-snackbar';
import { describeApiError } from '../../../lib/api-error';
import { downloadBlob } from '../../../lib/download';
import { DATETIME_FORMAT } from '../../../lib/formatters';
import { getKioskLock } from '../../../lib/kiosk-lock';
import { printPdfBlob } from '../../../lib/print-to-pdf';
import { palette } from '../../../theme/palette';
import { NAVBAR_HEIGHT } from '../../navbar';
import PermissionGate from '../../auth/components/permission-gate';
import { useKioskAccess } from '../../auth/hooks/use-permissions';
import CheckInCompleteDialog from '../components/check-in/check-in-complete-dialog';
import CheckInDocumentPane, { DocumentActions } from '../components/check-in/check-in-document-pane';
import CheckInPrintSheet, { type PrintJob } from '../components/check-in/check-in-print-sheet';
import { ArrivalPane, DirectivesPane, NotesPane } from '../components/check-in/check-in-questions';
import CheckInRail from '../components/check-in/check-in-rail';
import KioskConsentFlow from '../components/check-in/kiosk-consent-flow';
import type { CheckInDocument } from '../../../sdk/schemas';
import { CHECKIN_SECTIONS, SIGNABLE_DOCUMENTS, type CheckInSectionId, type SignableDocument } from '../constants/check-in';
import { clinicTime } from '../data/clinic-time';
import { missingAnswers, outstandingSections, sectionDone } from '../data/check-in-progress';
import { checkInSummary } from '../data/check-in-record';
import { useCheckIn } from '../hooks/use-check-in';
import { checkInSchema, emptyCheckIn, type CheckInValues } from '../validation/check-in-schema';
import { MSG } from '../constants/messages';

const card = { border: `1px solid ${palette.neutral['10']}`, borderRadius: '12px', backgroundColor: palette.solid.white } as const;
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
const RAIL_WIDTH = 260;

/**
 * Patient Check-in (design `screens/check-in.html`) — a procedure patient's
 * paperwork before they are checked in: three signed documents, advance
 * directives, arrival/discharge and notes. A rail of steps and one pane. Moving
 * between steps saves a draft; Complete Check-In needs every step but the notes.
 *
 * All panes stay mounted and are hidden, never unmounted — a half-drawn
 * signature survives a trip to another step and back. Kiosk mode turns this
 * same screen to the patient: only the unsigned documents, full screen.
 */
export default function CheckInPage() {
  const { uuid = '' } = useParams();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const kioskAccess = useKioskAccess();
  const { showError, showSuccess, snackbar } = useSnackbar();
  const ci = useCheckIn(uuid);
  const { appointment, checkIn } = ci;

  const form = useForm<CheckInValues>({ resolver: zodResolver(checkInSchema), defaultValues: emptyCheckIn, mode: 'onTouched' });
  const values = useWatch({ control: form.control }) as CheckInValues;
  const [current, setCurrent] = useState<CheckInSectionId>('procedure');
  // The document Next refused to leave unsigned; its pane says "Signature is required."
  const [needsSignature, setNeedsSignature] = useState<SignableDocument | null>(null);
  // The question steps Next / Complete Check-In refused; their panes name each missing answer until it is given.
  const [flagged, setFlagged] = useState<ReadonlySet<CheckInSectionId>>(new Set());
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  // The documents Kiosk mode opened with, fixed for its whole run: derived live
  // they shrink the moment the first one is signed, and the second goes blank.
  const [kioskDocs, setKioskDocs] = useState<CheckInDocument[] | null>(null);

  // Seed the form from the server once; later refetches (kiosk polling) only
  // bring signatures and must not clobber what the desk is typing.
  const seeded = useRef(false);
  useEffect(() => {
    if (!checkIn || seeded.current) return;
    seeded.current = true;
    form.reset(Object.fromEntries(Object.keys(emptyCheckIn).map((k) => [k, checkIn[k as keyof CheckInValues] ?? ''])) as CheckInValues);
    // KAN-1906: a reload while the patient had the device reopens their signing
    // screen on what is still unsigned; with nothing left, `KioskLockGuard` holds the lock screen.
    if (getKioskLock() === pathname && !checkIn.completed_at) {
      const unsigned = checkIn.documents.filter((d) => d.sign && !checkIn.consents.some((c) => c.document === d.code));
      /* eslint-disable-next-line react-hooks/set-state-in-effect -- the seeded check-in decides it, once */
      if (unsigned.length) setKioskDocs(unsigned);
    }
  }, [checkIn, form, pathname]);

  // One print job at a time: the sheet mounts, rasterises, resolves, unmounts.
  const [job, setJob] = useState<PrintJob | null>(null);
  const jobResolve = useRef<(pdf: Blob | null) => void>(null);
  const makePdf = (next: PrintJob) =>
    new Promise<Blob | null>((resolve) => { jobResolve.current = resolve; setJob(next); });

  const signed = useMemo(() => new Set(checkIn?.consents.map((c) => c.document)), [checkIn]);
  const readOnly = Boolean(checkIn?.completed_at);
  const index = CHECKIN_SECTIONS.findIndex((s) => s.id === current);
  const isLast = index === CHECKIN_SECTIONS.length - 1;

  if (ci.isLoading) {
    return <Box sx={{ p: 3 }}><CardSkeleton fields={8} /></Box>;
  }
  if (!appointment || !checkIn) {
    return <Typography sx={{ p: 3, color: palette.negative.main }}>{describeApiError(ci.error, 'Could not load this check-in.')}</Typography>;
  }
  if (appointment.care_type !== 'procedure') {
    return <Typography sx={{ p: 3 }}>Only procedure appointments go through check-in.</Typography>;
  }

  /** Saves the answers when they changed — on every step move. */
  const autosave = async () => {
    if (readOnly || !form.formState.isDirty) return;
    const valid = await form.trigger();
    if (!valid) return;
    try {
      const snapshot = form.getValues();
      await ci.save(snapshot);
      form.reset(snapshot, { keepValues: true });
    } catch (error) {
      showError(describeApiError(error, 'The check-in could not be saved.'));
    }
  };

  const go = async (id: CheckInSectionId) => {
    // Moving on never needs an answer, but what is typed has to be right: an invalid
    // driver phone keeps the step (and its message) on screen until it is fixed.
    if (!readOnly && !(await form.trigger())) {
      setCurrent(stepWithError());
      return;
    }
    void autosave();
    setNeedsSignature(null);
    setCurrent(id);
  };

  /** Next only: a document is not left unsigned, nor a question step half answered. The rail still lets the desk work ahead while the patient signs. */
  const next = () => {
    const doc = current as SignableDocument;
    if (!readOnly && SIGNABLE_DOCUMENTS.includes(doc) && !sectionDone(doc, values, signed)) {
      setNeedsSignature(doc);
      return;
    }
    if (!readOnly && (current === 'directives' || current === 'arrival') && !sectionDone(current, values, signed)) {
      setFlagged((s) => new Set(s).add(current));
      return;
    }
    void go(CHECKIN_SECTIONS[index + 1].id);
  };

  /** The step that owns the first field with an error — the only ones that validate are the driver's and the notes. */
  const stepWithError = (): CheckInSectionId => {
    const fields = Object.keys(form.formState.errors);
    if (fields.some((f) => f.startsWith('driver_'))) return 'arrival';
    if (fields.includes('notes')) return 'notes';
    return current;
  };

  const runPdf = async (next: PrintJob, name: string, action: 'print' | 'download') => {
    setBusy(true);
    try {
      const pdf = await makePdf(next);
      if (!pdf) { showError('The PDF could not be made.'); return; }
      if (action === 'print') printPdfBlob(pdf);
      else downloadBlob(`${slug(name)}.pdf`, pdf);
    } finally {
      setBusy(false);
    }
  };

  /** W4: each signed consent → a PDF in the chart's Documents. A failure here never undoes the check-in. */
  const fileConsents = async () => {
    // Local time in the portal's format — not `toISOString()`, which is UTC.
    const stamp = dayjs().format(DATETIME_FORMAT);
    for (const consent of checkIn.consents) {
      const document = checkIn.documents.find((d) => d.code === consent.document);
      if (!document) continue;
      try {
        const pdf = await makePdf({ documents: [document] });
        if (!pdf) throw new Error('no pdf');
        await ci.fileConsent(appointment.patient.uuid, `${document.title} — ${stamp}`, pdf);
      } catch {
        showError(`Consent saved; filing the ${document.title} PDF to the chart failed — Download it from here.`);
      }
    }
  };

  // Built on click, not during render: the submit handler reads refs.
  // An invalid field on another step is shown, not silently refused.
  const confirm = () => form.handleSubmit(async (answers) => {
    // Every step but Additional Notes must be done: name them and open the first one left.
    const left = outstandingSections(answers, signed);
    if (left.length) {
      showError(MSG.checkInIncomplete(left.map((s) => s.title)));
      setFlagged(new Set(left.map((s) => s.id)));
      setCurrent(left[0].id);
      return;
    }
    setBusy(true);
    try {
      await ci.save(answers, true);
      form.reset(answers);
      await fileConsents();
      setDone(true);
    } catch (error) {
      showError(describeApiError(error, 'The check-in could not be completed.'));
    } finally {
      setBusy(false);
    }
  }, () => setCurrent(stepWithError()))();

  const sectionTitle = CHECKIN_SECTIONS[index].title;
  const unsignedDocs = SIGNABLE_DOCUMENTS.filter((d) => !signed.has(d));
  const signableDocs = checkIn.documents.filter((d) => d.sign);
  const recordJob: PrintJob = { documents: signableDocs, summary: checkInSummary(appointment, checkIn) };
  const start = clinicTime(appointment.start_datetime, appointment.timezone);
  const missing = missingAnswers(values);

  return (
    <Box
      sx={{
        height: `calc(100vh - ${NAVBAR_HEIGHT}px)`, display: 'flex', flexDirection: 'column', minHeight: 0,
        px: { xs: 1.5, md: 3 }, pb: { xs: 1.5, md: 2 },
      }}
    >
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, py: 1.5, flexWrap: 'wrap' }}>
        <IconButton aria-label="Back to the scheduler" onClick={() => navigate('/schedule')} size="small" sx={{ color: palette.text.primary }}>
          <MaterialSymbol name="chevron_left" size={24} />
        </IconButton>
        <Box sx={{ flex: 1, minWidth: 200 }}>
          <Typography component="h1" sx={{ fontSize: 20, fontWeight: 600, color: palette.text.primary, lineHeight: 1.2 }}>Patient Check-in</Typography>
          <Typography sx={{ fontSize: 13, color: palette.text.secondary }}>
            {appointment.patient.name} · #{appointment.patient.mrn} · {appointment.appointment_type?.name ?? 'Procedure'} · {start.format(`ddd, ${DATETIME_FORMAT}`)} · {appointment.provider.name}
          </Typography>
        </Box>
        {kioskAccess && !readOnly && unsignedDocs.length > 0 && (
          <PermissionGate permission="schedule.complete_checkin">
            <CustomButton
              variant="outline"
              icon={<MaterialSymbol name="assignment" size={16} />}
              onClick={() => setKioskDocs(signableDocs.filter((d) => unsignedDocs.includes(d.code as SignableDocument)))}
            >
              Kiosk mode
            </CustomButton>
          </PermissionGate>
        )}
      </Box>

      <Box
        sx={{
          flex: 1, minHeight: 0, display: 'grid', gap: 1.5,
          gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: `${RAIL_WIDTH}px minmax(0, 1fr)` },
          gridTemplateRows: { xs: 'auto minmax(0, 1fr)', md: 'minmax(0, 1fr)' },
        }}
      >
        <CheckInRail current={current} onSelect={(id) => void go(id)} isDone={(id) => sectionDone(id, values, signed)} />

        <Box component="main" sx={{ ...card, display: 'flex', flexDirection: 'column', minHeight: 0 }}>
          <Box
            sx={{
              display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2, flexWrap: 'wrap',
              px: { xs: 2, md: 3 }, py: 1.5, borderBottom: `1px solid ${palette.neutral['10']}`,
            }}
          >
            <Typography component="h2" sx={{ fontSize: 17, fontWeight: 600, color: palette.text.primary }}>{sectionTitle}</Typography>
            {SIGNABLE_DOCUMENTS.includes(current as SignableDocument) && (
              <DocumentActions
                busy={busy}
                onPrint={() => void runPdf({ documents: signableDocs.filter((d) => d.code === current) }, sectionTitle, 'print')}
                onDownload={() => void runPdf({ documents: signableDocs.filter((d) => d.code === current) }, `${sectionTitle} ${appointment.patient.name}`, 'download')}
              />
            )}
          </Box>

          <Box sx={{ flex: 1, minHeight: 0, overflowY: 'auto', p: { xs: 2, md: 3 } }}>
            {SIGNABLE_DOCUMENTS.map((code) => {
              const document = checkIn.documents.find((d) => d.code === code);
              if (!document) return null;
              return (
                <Box key={code} hidden={current !== code}>
                  <CheckInDocumentPane
                    appointmentUuid={uuid}
                    document={document}
                    consent={checkIn.consents.find((c) => c.document === code)}
                    signerName={appointment.patient.name}
                    esignNotice={checkIn.esign_notice}
                    readOnly={readOnly}
                    signing={ci.isSigning}
                    required={needsSignature === code}
                    patientIsMinor={checkIn.patient_is_minor}
                    onSign={(signedName, signer) =>
                      ci.sign(code, signedName, signer).catch((error) => {
                        showError(describeApiError(error, 'The signature could not be saved.'));
                        throw error;
                      })}
                    onSignAgain={() => void ci.unsign(code).catch((error) => showError(describeApiError(error, 'Could not withdraw the signature.')))}
                  />
                </Box>
              );
            })}
            <Box hidden={current !== 'directives'}>
              <DirectivesPane control={form.control} setValue={form.setValue} readOnly={readOnly} missing={flagged.has('directives') ? missing : undefined} />
            </Box>
            <Box hidden={current !== 'arrival'}><ArrivalPane control={form.control} readOnly={readOnly} missing={flagged.has('arrival') ? missing : undefined} /></Box>
            <Box hidden={current !== 'notes'}><NotesPane control={form.control} readOnly={readOnly} /></Box>
          </Box>

          <Box
            sx={{
              display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2,
              px: { xs: 2, md: 3 }, py: 1.5, borderTop: `1px solid ${palette.neutral['10']}`,
            }}
          >
            <CustomButton variant="outline" disabled={index === 0} onClick={() => void go(CHECKIN_SECTIONS[index - 1].id)}>
              Previous
            </CustomButton>
            {!isLast ? (
              <CustomButton onClick={next}>Next</CustomButton>
            ) : readOnly ? (
              <PermissionGate permission={['schedule.start_encounter', 'schedule.view_encounters']}>
                <CustomButton onClick={() => navigate(`/encounters/${uuid}`)}>Open Encounter</CustomButton>
              </PermissionGate>
            ) : (
              <PermissionGate permission="schedule.complete_checkin">
                <CustomButton loading={busy || ci.isSaving} onClick={() => void confirm()}>Complete Check-In</CustomButton>
              </PermissionGate>
            )}
          </Box>
        </Box>
      </Box>

      {job && (
        <CheckInPrintSheet
          appointment={appointment}
          consents={checkIn.consents}
          job={job}
          onDone={(pdf) => { setJob(null); jobResolve.current?.(pdf); }}
        />
      )}

      {kioskDocs && (
        <KioskConsentFlow
          firstName={appointment.patient.name.split(' ')[0]}
          documents={kioskDocs}
          esignNotice={checkIn.esign_notice}
          busy={ci.isSigning}
          patientIsMinor={checkIn.patient_is_minor}
          onSign={(code, signedName, signer) => ci.sign(code, signedName, signer)}
          onFinished={() => { setKioskDocs(null); showSuccess(MSG.consentsSigned); }}
          lockOnFinish
          exitLabel="Exit kiosk mode"
          onExit={() => setKioskDocs(null)}
        />
      )}

      <CheckInCompleteDialog
        open={done}
        patientName={appointment.patient.name}
        summary={checkInSummary(appointment, checkIn)}
        busy={busy}
        onPrint={() => void runPdf(recordJob, 'check-in record', 'print')}
        onDownload={() => void runPdf(recordJob, `check-in record ${appointment.patient.name}`, 'download')}
        onClose={() => setDone(false)}
        // Done: back to the appointments, where the visit now reads Ready for
        // encounter and its Start opens the encounter.
        onBack={() => navigate('/schedule')}
      />
      {snackbar}
    </Box>
  );
}
