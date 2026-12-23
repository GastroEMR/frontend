import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Box, Typography } from '@mui/material';
import { FormProvider, useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { CardSkeleton, ConfirmationPopUp, CustomButton, signedByLabel, signerRelationship } from '../../../components/common';
import { describeApiError } from '../../../lib/api-error';
import { getEncountersProcedureDocumentsSignatureRetrieveUrl } from '../../../sdk/encounters';
import { getSchedulingAppointmentsCheckInConsentsSignatureRetrieveUrl } from '../../../sdk/scheduling-check-in';
import type { DocKeyEnum, EncounterDetail } from '../../../sdk/schemas';
import { palette } from '../../../theme/palette';
import { getSession } from '../../auth/auth-storage';
import PermissionGate from '../../auth/components/permission-gate';
import { useCan } from '../../auth/hooks/use-permissions';
import { DOC_SAVE_PERMISSION, DOC_SIGN_PERMISSION } from '../constants/permissions';
import { MSG } from '../constants/messages';
import { buildDocSchema } from '../data/spec-schema';
import { consentPrintOf, fieldsOf, missingKeys, outstandingOf, seedValues, withoutHidden } from '../data/spec-values';
import { useEncounterDocument } from '../hooks/use-encounter-document';
import { pdfFileName, usePdfActions, useSheetJob } from '../hooks/use-pdf-actions';
import { readSessionDefault, writeSessionDefault } from '../data/session-defaults';
import type { DocSpec, DocValues, SpecSection } from '../types';
import AlertsBand from './alerts-band';
import DocFrame from './doc-frame';
import DocumentPrintSheet, { type PrintJob } from './document-print-sheet';
import PatientSignaturePad, { type PatientMark } from './patient-signature-pad';
import { SignedStamp, SignerNameRow } from './signature-card';
import SpecForm from './spec-form/spec-form';
import { helperSx, sectionCardSx, sectionTitleSx } from './styles';

/**
 * What a document's body gets besides the form itself. The form (values,
 * control, setValue) is shared through `FormProvider` — the body and its
 * widgets read it with `useFormContext` instead of props passed down.
 */
export interface DocumentFormProps {
  spec: DocSpec;
  disabled: boolean;
  /** The signature card(s), to place after a custom body. */
  signature: ReactNode;
  signedName: string | null;
  signedAt: string | null;
  onInfo: (message: string) => void;
  onError: (message: string) => void;
  /** Session "Set as default / Use as default" on the cards the spec marks. */
  sectionActions: (section: SpecSection) => ReactNode;
  /** Required keys still blank once a sign was tried — the form marks them red. */
  missing?: ReadonlySet<string>;
}

interface DocumentStepProps {
  encounter: EncounterDetail;
  docKey: DocKeyEnum;
  /** The step's label in the head row; the spec title follows it. */
  stepLabel: string;
  /** Where the sign button lives: in the signature card (default) or the footer (the checklist's "Update checklist"). */
  signIn?: 'card' | 'footer';
  signLabel?: string;
  /** A custom body (the checklist's widgets); default is the generic form. */
  renderForm?: (props: DocumentFormProps) => ReactNode;
  /** Buttons on the head row after Download PDF (the checklist's defaults). */
  headerActions?: (props: DocumentFormProps) => ReactNode;
  /** Buttons before the sign button (Reschedule). */
  extraActions?: ReactNode;
  /** Rendered above the form (the consent quote). */
  intro?: ReactNode;
  /** An earlier step the signature waits for (the pre-op: the checklist) — a banner, and the sign stays shut. */
  signBlockedBy?: string;
  /** Under the patient's pad while it is unsigned (the consent's Kiosk mode) — on the card's head row. */
  patientExtra?: ReactNode;
  /** The head-row badge when the spec has no signature to name a role (discharge: MD). */
  role?: string;
  /** A `lines` field's printed items by key, in place of the spec's (Orders: the patient's medications). */
  printLines?: Record<string, string[]>;
  /** After a sign (or the Save of a document with no signature) — the page moves on; the toast is raised here. */
  onSigned: () => void;
  onSuccess: (message: string) => void;
  onError: (message: string) => void;
  /** Hints (Print / PDF) — info toasts. */
  onInfo?: (message: string) => void;
  /** A save that only partly went through (leaving with an answer still wrong). */
  onWarning?: (message: string) => void;
}

const outstandingText = (items: string[]) =>
  items.length <= 3 ? items.join(', ') : `${items.slice(0, 3).join(', ')}, and ${items.length - 3} more`;

/**
 * One form-shaped document as a step: the spec rendered as a form that
 * saves when it is signed (or Saved, or left), the footer count of what is left, Print / View /
 * Download, and the signature — typed by the signer in the signature card,
 * plus the patient's typed name or initials (with the e-signature agreement) where the spec asks for one.
 */
export default function DocumentStep(props: DocumentStepProps) {
  const doc = useEncounterDocument(props.encounter.uuid, props.docKey);
  if (doc.error) {
    return <Typography sx={{ p: 3, color: palette.negative.main }}>{describeApiError(doc.error, 'Could not load this document.')}</Typography>;
  }
  if (doc.isLoading || !doc.spec || !doc.document) {
    return <Box sx={{ p: 3 }}><CardSkeleton fields={8} /></Box>;
  }
  // The body mounts once the spec is here, so its form is built with that spec's zod schema.
  return <DocumentStepBody {...props} doc={doc} spec={doc.spec} document={doc.document} />;
}

type EncounterDocumentState = ReturnType<typeof useEncounterDocument>;

function DocumentStepBody({ encounter, docKey, stepLabel, signIn = 'card', signLabel = 'Sign', renderForm, headerActions, extraActions, intro, signBlockedBy, patientExtra, role, printLines, onSigned, onSuccess, onError, onInfo, onWarning, doc, spec, document }: DocumentStepProps & {
  doc: EncounterDocumentState; spec: DocSpec; document: NonNullable<EncounterDocumentState['document']>;
}) {
  // One schema per spec version: a save hands back an equal spec, which must not rebuild the resolver.
  // eslint-disable-next-line react-hooks/exhaustive-deps -- keyed on the version on purpose
  const schema = useMemo(() => buildDocSchema(spec, { start: encounter.start_datetime }), [docKey, spec.version, encounter.start_datetime]);
  // zod checks what is wrong with an answer (range, length) as it is typed; what is missing is the footer count.
  const form = useForm<DocValues>({ defaultValues: {}, resolver: zodResolver(schema), mode: 'onChange' });
  const values = useWatch({ control: form.control }) as DocValues;
  // The last server copy the form was reset to (JSON, as `withoutHidden` files it); null = take the next copy whatever is typed.
  const seeded = useRef<string | null>(null);
  const [busy, setBusy] = useState(false);
  const pdf = usePdfActions({ onSuccess, onError });
  const sheet = useSheetJob<PrintJob>();
  const [mark, setMark] = useState<PatientMark | null>(null);
  // Set by a sign pressed with answers missing: from then on the blank required fields show red until answered.
  const [tried, setTried] = useState(false);
  const [confirmReopen, setConfirmReopen] = useState(false);
  const signerName = getSession()?.full_name ?? '';
  // A role that may not save this document sees it read-only (UX only — the API refuses the save either way).
  const canSave = useCan(DOC_SAVE_PERMISSION[docKey]);
  const signCode = DOC_SIGN_PERMISSION[docKey];
  // The card defaults saved this session, read once and kept here so "Use as default" enables as soon as one is set.
  const [sessionDefaults, setSessionDefaults] = useState<Record<string, DocValues | null>>(
    () => Object.fromEntries(spec.sections.filter((s) => s.defaults).map((s) => [s.id, readSessionDefault(docKey, s.id)])),
  );

  // The server's copy is the form's starting point (it seeds defaults, `prefill` and sibling answers). A newer
  // copy replaces it only while nothing has been typed since: leaving a step and coming straight back mounts on
  // the cached copy before the leave-save lands, and that save's answers must not be lost (E2.1y).
  useEffect(() => {
    const typed = seeded.current !== null && JSON.stringify(withoutHidden(spec, form.getValues())) !== seeded.current;
    if (typed) return;
    const next = seedValues(spec, doc.values);
    seeded.current = JSON.stringify(withoutHidden(spec, next));
    form.reset(next);
  }, [spec, doc.values, form]);

  const signed = document.status === 'signed';
  const readOnly = signed || encounter.status === 'closed';
  const outstanding = useMemo(() => outstandingOf(spec, values), [spec, values]);
  // A document with no signature (discharge instructions) is filed by saving it.
  const signing = spec.signature;
  const needsPatient = Boolean(signing?.patient) && !(spec.quotes_checkin_consent && encounter.checkin_consent);
  const patientFiled = document.has_patient_signature || Boolean(document.patient_signed_name);
  const patientReady = !needsPatient || patientFiled || Boolean(mark);
  const signatureUrl = (who: 'signer' | 'patient') => getEncountersProcedureDocumentsSignatureRetrieveUrl(encounter.uuid, docKey, { who });
  const stillToAnswer = [...outstanding, ...(needsPatient && !patientReady ? ['Patient signature'] : []), ...(signing && !signed ? [signing.heading] : [])];
  // The footer's sign ("Update checklist") has no name box: it files under the signed-in user.
  const nameToSign = signIn === 'footer' ? getSession()?.full_name ?? '' : signerName.trim();
  const canSign = !readOnly && outstanding.length === 0 && patientReady && Boolean(nameToSign);

  // Unsaved = differs from the server's copy. (`formState.isDirty` is read outside render here, so
  // react-hook-form does not keep it current and a select change was being skipped.)
  const filed = () => withoutHidden(spec, form.getValues());
  const unsaved = () => JSON.stringify(filed()) !== JSON.stringify(seedValues(spec, doc.values));
  /**
   * Saved on Update checklist / Sign / Save, when the step is left, and as a draft once typing pauses (KAN-1885: a
   * refresh never unmounts the step) — never per keystroke. An answer still wrong (a number off its range) cannot be
   * filed: the save keeps the server's copy of that answer and, on leaving, says so.
   */
  const saveOnLeave = async (quiet = false) => {
    if (readOnly || !canSave || !unsaved()) return;
    const parsed = schema.safeParse(form.getValues());
    const wrong = parsed.success ? [] : [...new Set(parsed.error.issues.map((i) => String(i.path[0])))];
    const snapshot = filed();
    const stored = seedValues(spec, doc.values);
    for (const key of wrong) snapshot[key] = stored[key];
    try {
      await doc.save(snapshot);
      if (wrong.length && !quiet) onWarning?.(MSG.notSavedOnLeave(fieldsOf(spec).filter((f) => wrong.includes(f.key)).map((f) => f.label)));
    } catch (e) { onError(describeApiError(e, MSG.failedSave('document'))); }
  };
  // Leaving the step (rail click, next substep) keeps what was typed; `saveOnLeave` is read at unmount, so the ref holds the latest.
  const leave = useRef(saveOnLeave);
  const hasUnsaved = useRef(unsaved);
  useEffect(() => { leave.current = saveOnLeave; hasUnsaved.current = unsaved; });
  useEffect(() => () => { void leave.current(); }, []);
  // Draft autosave: 1.5 s after the last change.
  useEffect(() => {
    const timer = window.setTimeout(() => void leave.current(true), 1500);
    return () => window.clearTimeout(timer);
  }, [values]);
  // Refresh / close inside that window (or after a failed save): the browser asks before dropping the answers.
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => { if (!readOnly && canSave && hasUnsaved.current()) e.preventDefault(); };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [readOnly, canSave]);

  const sign = async () => {
    if (!canSign) {
      setTried(true);
      const blank = missingKeys(spec, values);
      if (blank.length) requestAnimationFrame(() => window.document.querySelector('[data-missing]')?.scrollIntoView({ behavior: 'smooth', block: 'center' }));
      // Nothing to mark on the form (the patient's signature, the signer's name): say what is left.
      else onError(MSG.stillToAnswer(stillToAnswer.length ? stillToAnswer : ['Signer name']));
      return;
    }
    setBusy(true);
    try {
      if (unsaved()) await doc.save(filed());
      await doc.sign(mark ? {
        patient_signed_name: mark.name, patient_signer_type: mark.signer.type, patient_signer_relationship: signerRelationship(mark.signer),
      } : {});
      setMark(null);
      onSuccess(docKey === 'patient-consent' ? MSG.consentSigned : MSG.signed(spec.title));
      onSigned();
    } catch (e) { onError(describeApiError(e, MSG.failedSign('document'))); } finally { setBusy(false); }
  };
  const signAgain = async () => {
    setBusy(true);
    try {
      await doc.unsign();
      seeded.current = null;
      setConfirmReopen(false);
      onSuccess(MSG.reopened(spec.title));
    } catch (e) { onError(describeApiError(e, MSG.failedReopen('document'))); } finally { setBusy(false); }
  };
  const saveNow = async () => {
    setBusy(true);
    try {
      await doc.save(filed());
      onSuccess(MSG.saved(spec.title));
      onSigned();
    } catch (e) { onError(describeApiError(e, MSG.failedSave('document'))); } finally { setBusy(false); }
  };
  const runPdf = (action: 'print' | 'view' | 'download') => {
    // The consent prints what its screen shows: the quoted wording, and the check-in mark when the desk filed one.
    const { quote, patient } = consentPrintOf(spec, encounter, {
      filed: patientFiled, name: document.patient_signed_name, at: document.patient_signed_at,
    });
    // A typed signature (check-in or here) has no image: the name prints on the line.
    const patientImage = patient?.via === 'checkin'
      ? encounter.checkin_consent?.method === 'typed' ? null : getSchedulingAppointmentsCheckInConsentsSignatureRetrieveUrl(encounter.appointment, 'procedure')
      : document.has_patient_signature ? signatureUrl('patient') : null;
    return pdf.run(action, () => sheet.make({
      spec, values, quote, lines: printLines,
      signed: signed ? { name: document.signed_name ?? '', at: document.signed_at ?? '', role: document.signer_role ?? '' } : null,
      patient: patient ? {
        name: patient.name, at: patient.at, imagePath: patientImage, atCheckIn: patient.via === 'checkin',
        signedBy: patient.via === 'checkin'
          ? signedByLabel(encounter.checkin_consent?.signer_type, encounter.checkin_consent?.signer_relationship)
          : signedByLabel(document.patient_signer_type, document.patient_signer_relationship),
      } : null,
    }), pdfFileName(spec.title, encounter.patient.mrn));
  };

  // Design footer sentence: "N still to answer: …" / "{title} is complete and signed." / "… is complete." (no signature).
  const hint = signed
    ? `${spec.title} is complete and signed.`
    : stillToAnswer.length === 0 ? (signing ? `${spec.title} complete — nothing left to answer.` : `${spec.title} is complete.`)
      : `${stillToAnswer.length} still to answer: ${outstandingText(stillToAnswer)}.`;

  const reopenButton = signed && encounter.status !== 'closed'
    ? <PermissionGate permission={signCode}><CustomButton variant="outline" loading={busy || doc.isSigning} onClick={() => setConfirmReopen(true)}>Sign again</CustomButton></PermissionGate>
    : null;
  // Not `doc.isSaving`: the 1.5 s draft autosave would spin the buttons after every edit. A click's own save sets `busy`.
  const footerSign = !readOnly && <PermissionGate permission={signCode}><CustomButton loading={busy || doc.isSigning} onClick={() => void sign()}>{signLabel}</CustomButton></PermissionGate>;

  const signature = (
    <>
      {signing && needsPatient && (
        <Box component="section" sx={sectionCardSx}>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1, flexWrap: 'wrap', mb: 0.5 }}>
            <Typography component="h3" sx={sectionTitleSx}>{signing.patient_heading ?? 'Patient signature'}</Typography>
            {!patientFiled && !readOnly && !mark && patientExtra}
          </Box>
          <Typography sx={{ ...helperSx, mb: 1.25 }}>{signing.patient_note ?? 'Patient or authorized representative must sign below'}</Typography>
          {patientFiled ? (
            <SignedStamp
              name={document.patient_signed_name || encounter.patient.name} at={document.patient_signed_at} imageAlt="Patient signature"
              signedBy={signedByLabel(document.patient_signer_type, document.patient_signer_relationship)}
              imagePath={document.has_patient_signature ? signatureUrl('patient') : null}
            />
          ) : readOnly ? (
            <Typography sx={helperSx}>Not signed.</Typography>
          ) : (
            <PatientSignaturePad value={mark} onChange={setMark} patientIsMinor={encounter.patient.is_minor} />
          )}
        </Box>
      )}
      {signing && (
        <Box component="section" sx={sectionCardSx}>
          <Typography component="h3" sx={{ ...sectionTitleSx, mb: 0.5 }}>{signing.heading}</Typography>
          {signing.note && <Typography sx={{ ...helperSx, mb: 1.25 }}>{signing.note}</Typography>}
          {signed ? (
            <Box>
              <SignedStamp
                name={document.signed_name ?? ''} at={document.signed_at} role={document.signer_role}
                imagePath={document.has_signature ? signatureUrl('signer') : null}
              />
              {reopenButton && <Box sx={{ mt: 1 }}>{reopenButton}</Box>}
            </Box>
          ) : readOnly ? (
            <Typography sx={helperSx}>Not signed.</Typography>
          ) : signIn === 'card' ? (
            <SignerNameRow
              value={signerName} onSign={() => void sign()} ready={outstanding.length === 0 && patientReady}
              signLabel={signLabel} busy={busy || doc.isSigning} permission={signCode} blockedBy={signBlockedBy}
            />
          ) : null}
        </Box>
      )}
    </>
  );

  const sectionActions = (section: SpecSection) => {
    if (!section.defaults || readOnly || !canSave) return null;
    const saved = sessionDefaults[section.id];
    return (
      <Box sx={{ display: 'flex', gap: 0.75 }}>
        <CustomButton variant="outline" size="sm" onClick={() => {
          const picked = writeSessionDefault(docKey, section, form.getValues());
          setSessionDefaults((d) => ({ ...d, [section.id]: picked }));
          onSuccess(MSG.defaultSaved);
        }}>Set as default</CustomButton>
        <CustomButton variant="outline" size="sm" disabled={!saved} onClick={() => {
          if (!saved) return;
          for (const [key, value] of Object.entries(saved)) form.setValue(key, value, { shouldDirty: true });
          onSuccess(MSG.defaultApplied);
        }}>Use as default</CustomButton>
      </Box>
    );
  };

  const formProps: DocumentFormProps = {
    sectionActions,
    missing: tried && !readOnly ? new Set(missingKeys(spec, values)) : undefined,
    spec, disabled: readOnly || !canSave, signature,
    signedName: signed ? document.signed_name ?? null : null,
    signedAt: signed ? document.signed_at ?? null : null,
    onInfo: (m) => onInfo?.(m),
    onError,
  };

  return (
    <FormProvider {...form}>
      <DocFrame
        title={stepLabel} subtitle={spec.title} role={signing?.role ?? role} busy={busy || doc.isSigning || pdf.action !== null} pdfAction={pdf.action}
        onPrint={() => void runPdf('print')} onView={() => void runPdf('view')} onDownload={() => void runPdf('download')}
        trailing={headerActions?.(formProps)}
        alerts={<AlertsBand encounter={encounter} />}
        hint={hint}
        actions={!signing
          ? (!readOnly && <PermissionGate permission={DOC_SAVE_PERMISSION[docKey]}><CustomButton loading={busy} onClick={() => void saveNow()}>Save</CustomButton></PermissionGate>)
          : signIn === 'footer' ? <>{!readOnly && extraActions}{reopenButton}{footerSign}</> : undefined}
      >
        {signBlockedBy && !signed && !readOnly && (
          <Box
            role="alert"
            sx={{
              mb: 1.5, p: '10px 14px', borderRadius: '8px', fontSize: 14, fontWeight: 500,
              color: palette.warning['70'], backgroundColor: palette.warning['01'], border: `1px solid ${palette.warning['02']}`,
            }}
          >
            {signBlockedBy}
          </Box>
        )}
        {intro}
        {renderForm ? renderForm(formProps) : <SpecForm {...formProps} after={signIn === 'card' ? signature : null} />}
      </DocFrame>
      {sheet.job && <DocumentPrintSheet encounter={encounter} job={sheet.job} onDone={sheet.done} />}
      <ConfirmationPopUp
        open={confirmReopen} onClose={() => setConfirmReopen(false)} loading={busy} confirmLabel="Sign again"
        title={`Reopen ${spec.title.toLowerCase()}?`}
        message={`The signature${document.signed_name ? ` of ${document.signed_name}` : ''} is withdrawn and the document goes back to draft. It has to be signed again before the step is complete.`}
        onConfirm={() => void signAgain()}
      />
    </FormProvider>
  );
}
