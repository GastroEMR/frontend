import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Box, ButtonBase, Collapse, Typography } from '@mui/material';
import dayjs from '../../../../lib/dayjs';
import {
  CardSkeleton, ConfirmationPopUp, CustomButton, CustomInput, CustomLabel, CustomTextArea, MaterialSymbol, type AutoCompleteOption,
} from '../../../../components/common';
import { describeApiError } from '../../../../lib/api-error';
import { msg } from '../../../../lib/field-schemas';
import { viewPdf } from '../../../../lib/download';
import {
  getEncountersProcedureDefaultsRetrieveQueryKey, useEncountersProcedureDefaultsRetrieve, useEncountersProcedureDefaultsUpdate,
} from '../../../../sdk/encounters';
import { documentBlobQuery } from '../../../../components/common/documents/document-blob';
import { getPatientsDocumentsContentRetrieveUrl, getPatientsDocumentsListQueryKey, usePatientsDocumentsCreate } from '../../../../sdk/patients';
import { useReferralsFaxOutboundCreate } from '../../../../sdk/referrals-fax';
import type { EncounterDetail } from '../../../../sdk/schemas';
import { palette } from '../../../../theme/palette';
import PermissionGate from '../../../auth/components/permission-gate';
import { useCan } from '../../../auth/hooks/use-permissions';
import { detailShown, findingsImpression, followedImpression, MAX_BLOOD_LOSS_ML, type ReportRow } from '../../constants/report';
import { MSG } from '../../constants/messages';
import { PRINT_PROCEDURE_FORMS, REPORT_PERMISSION, SET_DEFAULT_PERMISSION } from '../../constants/permissions';
import { useProcedureReport, type ReportKind } from '../../hooks/use-procedure-report';
import { pdfFileName, usePdfActions, useSheetJob } from '../../hooks/use-pdf-actions';
import AlertsBand from '../alerts-band';
import DocFrame from '../doc-frame';
import ReportBiopsies from './report-biopsies';
import ReportFaxDialog from './report-fax-dialog';
import type { ReportFaxValues } from './report-fax-schema';
import ReportFindings from './report-findings';
import { cardHeadSx, helperSx, reportCardSx, reportH3Sx, requiredMarkSx, twoColSx } from './report-form-styles';
import ReportIndication from './report-indication';
import ReportPhotos from './report-photos';
import ReportPrep from './report-prep';
import ReportPrintSheet from './report-print-sheet';
import ReportProcedures from './report-procedures';
import ReportRecommendations from './report-recommendations';
import ReportSelect from './report-select';
import ReportSignature from './report-signature';
import { DATETIME_FORMAT } from '../../../../lib/formatters';

/** Fax Report sends through Document Out's Send a Fax, so it takes that screen's code. */
const FAX_PERMISSION = 'referrals.send_referral_out';

export interface ReportFormProps {
  encounter: EncounterDetail;
  /** The tab this form writes (`?kind=`): each kind is its own report. */
  kind: ReportKind;
  /** The report-kind tabs, shown under the frame's header row. */
  tabs?: ReactNode;
  onError: (message: string) => void;
  onSuccess: (message: string) => void;
  /** A result that only partly worked (signed, but filing the PDF failed). */
  onWarning?: (message: string) => void;
  onSigned: () => void;
}

type Draft = Pick<ReportRow, 'procedures_performed' | 'indication' | 'prep_type' | 'prep_quality' | 'bbps' | 'details' | 'blood_loss' | 'blood_loss_ml' | 'complications' | 'impression' | 'recommendations' | 'custom_recommendations'>
  & { icd_codes: string[]; recall_interval: number | null; recall_unit: NonNullable<ReportRow['recall_unit']> };

const draftOf = (r: ReportRow): Draft => ({
  procedures_performed: r.procedures_performed ?? [], indication: r.indication ?? '',
  icd_codes: r.icd_details.map((c) => c.uuid), prep_type: r.prep_type ?? '', prep_quality: r.prep_quality ?? '', bbps: r.bbps ?? {},
  // Design defaults for a report never saved (`updated_at` null until the first write): blood loss None, "No immediate complications".
  details: r.details ?? {}, blood_loss: r.blood_loss || (r.updated_at ? '' : 'None'), blood_loss_ml: r.blood_loss_ml ?? null,
  complications: r.complications || (r.updated_at ? '' : 'No immediate complications'), impression: r.impression ?? '', recommendations: r.recommendations ?? [],
  recall_interval: r.recall_interval ?? null, recall_unit: r.recall_unit ?? 'years', custom_recommendations: r.custom_recommendations ?? [],
});

/** The required fields that show an inline message once left empty (Findings shows its own after the first save). */
type RequiredField = 'procedures' | 'codes' | 'indication' | 'impression';

const REPORT_TITLE = { colonoscopy: 'Colonoscopy Report', egd: 'EGD Report', sigmoidoscopy: 'Sigmoidoscopy Report' } as const;
const BIOPSY_TITLE = { colonoscopy: 'Colonoscopy Biopsies / Specimens', egd: 'EGD Biopsies / Specimens', sigmoidoscopy: 'Biopsies / Specimens' } as const;
const outstandingText = (items: string[]) => (items.length <= 3 ? items.join(', ') : `${items.slice(0, 3).join(', ')}, and ${items.length - 3} more`);

/**
 * The typed procedure report (reference "Colonoscopy Report"): procedures and modifiers, indication,
 * preparation, details, blood loss, complications, findings on the diagram, biopsies, impression,
 * recommendations, photos and the endoscopist's typed signature — which also files the PDF into the chart.
 * Text saves on blur (and when the tab is left); ticks and picks save at once.
 */
export default function ReportForm({ encounter, kind, tabs, onError, onSuccess, onWarning, onSigned }: ReportFormProps) {
  const rep = useProcedureReport(encounter.uuid, kind);
  const queryClient = useQueryClient();
  const fileDocument = usePatientsDocumentsCreate();
  const defaultKey = kind === 'egd' ? 'report-egd' : 'report-colonoscopy';
  const savedDefault = useEncountersProcedureDefaultsRetrieve(defaultKey);
  const saveDefault = useEncountersProcedureDefaultsUpdate();
  const [confirmDefault, setConfirmDefault] = useState(false);
  const fax = useReferralsFaxOutboundCreate();
  // Edited copy of the report; null means "what the server has" (re-derived after Sign again).
  const [edits, setDraft] = useState<Draft | null>(null);
  const dirty = useRef(false);
  const [busy, setBusy] = useState(false);
  // Which report action is running (its button spins), the PDF View Report shows, and whether Fax Report is open.
  const [running, setRunning] = useState<'draft' | 'generate' | 'view' | null>(null);
  const [faxOpen, setFaxOpen] = useState(false);
  const pdf = usePdfActions({ onSuccess, onError });
  const sheet = useSheetJob<ReportRow>();
  const [proceduresOpen, setProceduresOpen] = useState<boolean | null>(null);
  // Required fields the endoscopist has been in and left: only these show their inline message.
  const [touched, setTouched] = useState<ReadonlySet<RequiredField>>(new Set());
  const touch = (field: RequiredField) => setTouched((t) => (t.has(field) ? t : new Set(t).add(field)));
  // Labels for ICD codes picked here before the save echoes them back in `icd_details`.
  const [pickedCodes, setPickedCodes] = useState<AutoCompleteOption[]>([]);

  const draft = edits ?? (rep.report ? draftOf(rep.report) : null);
  const closed = encounter.status === 'closed';
  // After close, a report started before it and left unsigned can still be finished and signed (late sign); a tab
  // never saved (`updated_at` null) stays shut. Billed visits are refused by the server (409 ALREADY_BILLED), shown as its toast.
  const locked = !rep.report || rep.report.status === 'signed' || (closed && !rep.report.updated_at);
  // Encounter-wide parts (biopsies are the specimens log, practice defaults) still close with the encounter.
  const closedOrSigned = locked || closed;
  // A role that may not write the report reads it: the fields lock and nothing autosaves (UX only — the API refuses either way).
  const canWrite = useCan(REPORT_PERMISSION);
  const readOnly = closedOrSigned || !canWrite;
  // An amount over the ceiling is flagged on the field and left out of every save (the rest of the draft still
  // files), so one bad number never blocks the ticks and picks that follow it.
  const overLimit = (d: Draft) => (d.blood_loss_ml ?? 0) > MAX_BLOOD_LOSS_ML;
  const savable = (d: Draft) => (overLimit(d) ? { ...d, blood_loss_ml: null } : d);
  const amountError = draft && overLimit(draft) ? msg.max('Estimated Amount', MAX_BLOOD_LOSS_ML) : '';
  // Impression follows the findings as they are added, edited or removed (change request #24) — never on opening
  // the report, and never over text the endoscopist typed (`followedImpression`).
  const autoImpression = rep.report ? findingsImpression(rep.report.findings) : null;
  const lastAuto = useRef<string | null>(null);
  useEffect(() => {
    if (autoImpression === null) return;
    const before = lastAuto.current;
    lastAuto.current = autoImpression;
    if (before === null || !draft || readOnly) return;
    const next = followedImpression(draft.impression ?? '', before, autoImpression);
    if (next === null) return;
    const patched = { ...draft, impression: next };
    setDraft(patched);
    dirty.current = false;
    rep.save(savable(patched)).catch((e) => { dirty.current = true; onError(describeApiError(e, MSG.failedSave('report'))); });
    // Only a change in the findings' summaries moves it; the draft is read as it stands then.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoImpression]);

  /** Typing not yet saved is filed when the box is left — or when this tab is (a tab switch, the next substep). */
  const autosave = async () => {
    if (readOnly || !dirty.current || !draft) return;
    dirty.current = false;
    try { await rep.save(savable(draft)); } catch (e) { dirty.current = true; onError(describeApiError(e, MSG.failedSave('report'))); }
  };
  const leave = useRef(autosave);
  useEffect(() => { leave.current = autosave; });
  useEffect(() => () => { void leave.current(); }, []);

  if (rep.error && !rep.report) {
    return <Box sx={{ p: 3 }}>{tabs && <Box sx={{ mb: 2 }}>{tabs}</Box>}<Typography sx={{ color: palette.negative.main }}>{describeApiError(rep.error, 'Could not load this report.')}</Typography></Box>;
  }
  // The tabs stay put while the next tab's report loads.
  if (rep.isLoading || !rep.report || !draft) return <Box sx={{ p: 3 }}>{tabs && <Box sx={{ mb: 2 }}>{tabs}</Box>}<CardSkeleton fields={10} /></Box>;
  const { report } = rep;
  const { options } = report;
  const signed = report.status === 'signed';
  const colon = kind !== 'egd';

  /** A keystroke: kept locally, saved on blur. */
  const edit = (patch: Partial<Draft>) => { dirty.current = true; setDraft({ ...draft, ...patch }); };
  /** A tick or pick: saved at once, with the value just chosen (not the render's stale copy). */
  const commit = (patch: Partial<Draft>) => {
    const next = { ...draft, ...patch };
    setDraft(next);
    dirty.current = false;
    rep.save(savable(next)).catch((e) => { dirty.current = true; onError(describeApiError(e, MSG.failedSave('report'))); });
  };
  /** Details are saved without any detail they now hide (No AI → no AI Brand). */
  const commitDetails = (details: Record<string, string>) => {
    for (const d of options.details) if (!detailShown(d, details)) delete details[d.key];
    commit({ details });
  };
  const pickDetail = (key: string, value: string) => commitDetails({ ...draft.details, [key]: value });
  // Use Default (KAN-2022): the practice default fills Procedure Details; it asks first when it would replace a pick.
  // The colonoscopy default also serves sigmoidoscopy: only the details this kind lists (no AI on a sigmoidoscopy).
  const template = Object.fromEntries(Object.entries((savedDefault.data?.data.data ?? {}) as Record<string, string>)
    .filter(([k]) => options.details.some((d) => d.key === k)));
  const replacesPick = Object.keys(template).some((k) => draft.details[k] && draft.details[k] !== template[k]);
  const applyDefault = () => {
    setConfirmDefault(false);
    commitDetails({ ...draft.details, ...template });
    onSuccess(MSG.defaultApplied);
  };
  const fileName = pdfFileName(REPORT_TITLE[kind], encounter.patient.mrn);
  const makePdf = () => sheet.make({ ...report, ...draft, icd_details: report.icd_details });
  const buildPdf = async () => { await autosave(); return makePdf(); };
  const runPdf = (action: 'print' | 'view' | 'download') => pdf.run(action, buildPdf, fileName);
  /**
   * Files a PDF of the report into the chart's documents (Endoscopy Report) and records it on the report:
   * View and Fax Report send that exact file. Seconds keep two filings in a minute apart.
   */
  const fileToChart = async (file: Blob) => {
    // The clinic's own clock, as every caption on the page reads it.
    const title = `${REPORT_TITLE[kind]} — ${dayjs().format('YYYY-MM-DD HH:mm:ss')}`;
    const filed = await fileDocument.mutateAsync({ uuid: encounter.patient.uuid, data: { name: title, document_type: 'ENDOSCOPY_REPORT', file: new File([file], `${title}.pdf`, { type: 'application/pdf' }) as unknown as string } });
    await queryClient.invalidateQueries({ queryKey: getPatientsDocumentsListQueryKey(encounter.patient.uuid) });
    await rep.save({ generated_document: filed.data.uuid });
  };
  /** The PDF Generate Report last filed — what View and Fax Report send. */
  const generatedPdf = () => queryClient.fetchQuery(documentBlobQuery(getPatientsDocumentsContentRetrieveUrl(encounter.patient.uuid, report.generated_document!)));
  const viewGenerated = async () => {
    setRunning('view');
    try { viewPdf(await generatedPdf(), REPORT_TITLE[kind]); } catch (e) { onError(describeApiError(e, MSG.pdfFailed)); } finally { setRunning(null); }
  };
  /** Generate Report builds the PDF first: `then` gets it, or the PDF failure is toasted. */
  const withPdf = async (action: 'generate', then: (file: Blob) => Promise<void> | void) => {
    setRunning(action);
    try {
      const file = await buildPdf();
      if (file) await then(file); else onError(MSG.pdfFailed);
    } finally { setRunning(null); }
  };
  const saveDraft = async () => {
    setRunning('draft');
    dirty.current = false;
    try { await rep.save(savable(draft)); onSuccess(MSG.draftSaved(REPORT_TITLE[kind])); } catch (e) { dirty.current = true; onError(describeApiError(e, MSG.failedSave('report'))); } finally { setRunning(null); }
  };
  /** Generate Report: the final report from what is entered, filed to the chart and opened here. */
  const generate = () => withPdf('generate', async (file) => {
    viewPdf(file, REPORT_TITLE[kind]);
    try { await fileToChart(file); onSuccess(MSG.reportGenerated); } catch (e) { onError(describeApiError(e, MSG.failedFile)); }
  });
  const sendFax = async ({ faxNumber, coverComments }: ReportFaxValues) => {
    const file = await generatedPdf();
    await fax.mutateAsync({ data: {
      fax_type: 'SINGLE', to_fax_numbers: [faxNumber], include_cover: Boolean(coverComments),
      cover_subject: REPORT_TITLE[kind], cover_comments: coverComments,
      files: [new File([file], fileName, { type: 'application/pdf' })],
    } });
    setFaxOpen(false);
    onSuccess(MSG.faxQueued);
  };
  const sign = async () => {
    setBusy(true);
    try {
      await autosave();
      await rep.sign();
      try {
        const file = await makePdf();
        if (!file) throw new Error('no pdf');
        await fileToChart(file);
        onSuccess(MSG.signed(REPORT_TITLE[kind]));
      } catch { (onWarning ?? onError)(MSG.reportFilingFailed); }
      onSigned();
    } catch (e) { onError(describeApiError(e, MSG.failedSign('report'))); } finally { setBusy(false); }
  };
  const signAgain = async () => {
    setBusy(true);
    try { await rep.unsign(); setDraft(null); onSuccess(MSG.reopened(REPORT_TITLE[kind])); } catch (e) { onError(describeApiError(e, MSG.failedReopen('report'))); } finally { setBusy(false); }
  };
  const setDefaults = async () => {
    try {
      await saveDefault.mutateAsync({ docKey: defaultKey, data: { data: draft.details } });
      await queryClient.invalidateQueries({ queryKey: getEncountersProcedureDefaultsRetrieveQueryKey(defaultKey) });
      onSuccess(MSG.defaultSaved);
    } catch (e) { onError(describeApiError(e, MSG.failedSave('default'))); }
  };

  const codes: AutoCompleteOption[] = draft.icd_codes.map((uuid) => {
    const known = report.icd_details.find((c) => c.uuid === uuid);
    return known ? { key: uuid, value: `${known.code} - ${known.description}`, chip: known.code } : pickedCodes.find((p) => p.key === uuid) ?? { key: uuid, value: uuid };
  });
  const outstanding = report.outstanding;
  const hint = signed ? `Signed by ${report.signed_name} — filed to the chart.`
    : outstanding.length === 0 ? 'Report complete — nothing left to answer.' : `${outstanding.length} still to answer: ${outstandingText(outstanding)}.`;
  /** "Auto-populate from findings": each finding's short summary, added under whatever is already written. */
  const impressionFromFindings = () => commit({ impression: [draft.impression, findingsImpression(report.findings)].filter(Boolean).join('\n') });
  // Open while nothing is picked (it is required) and while picking — each pick's modifiers are set right below it;
  // after that the endoscopist folds it away.
  const procOpen = proceduresOpen ?? draft.procedures_performed.length === 0;
  const pickedCount = draft.procedures_performed.length;
  // Inline messages from the draft (not the server's `outstanding`, which lags a save behind), once the field was left.
  const typedOnly = draft.procedures_performed.length > 0 && draft.procedures_performed.every((p) => p.typed);
  const missing: Record<RequiredField, string> = {
    procedures: !draft.procedures_performed.length ? msg.selectOne : typedOnly ? 'Pick at least one procedure from the CPT master.' : '',
    codes: draft.icd_codes.length ? '' : msg.selectOne,
    indication: (draft.indication ?? '').trim() ? '' : msg.required('Diagnostic Indication'),
    impression: (draft.impression ?? '').trim() ? '' : msg.required('Impression'),
  };
  const errorOf = (field: RequiredField) => (!readOnly && touched.has(field) ? missing[field] : '');
  const working = busy || rep.isSaving || rep.isSigning || pdf.action !== null || running !== null;
  // Why a report button is off, shown on hover; '' when it is on.
  const generateWhy = outstanding.length ? `Complete the report first — ${outstanding.length} still to answer: ${outstanding.join(', ')}.` : '';
  const generatedWhy = report.generated_document ? '' : 'Generate the report first.';
  const generatedName = report.generated_at ? `${REPORT_TITLE[kind]} — generated ${dayjs(report.generated_at).format(DATETIME_FORMAT)}` : '';

  return (
    <>
      <DocFrame
        title="Procedure" subtitle="Procedure report" role="MD" busy={working} pdfAction={pdf.action}
        onPrint={() => void runPdf('print')} onView={() => void runPdf('view')} onDownload={() => void runPdf('download')} alerts={<AlertsBand encounter={encounter} />} hint={hint} tabs={tabs}
        trailing={(
          <>
            {/* Generate waits for a complete report; View and Fax send the PDF it last filed (generate again to send edits). */}
            <PermissionGate permission={REPORT_PERMISSION}><CustomButton variant="outline" size="sm" tooltip={generateWhy || undefined} disabled={working || outstanding.length > 0} loading={running === 'generate'} onClick={() => void generate()}>Generate Report</CustomButton></PermissionGate>
            <PermissionGate permission={PRINT_PROCEDURE_FORMS}><CustomButton variant="outline" size="sm" tooltip={generatedWhy || generatedName} disabled={working || !!generatedWhy} loading={running === 'view'} onClick={() => void viewGenerated()}>View Report</CustomButton></PermissionGate>
            <PermissionGate permission={FAX_PERMISSION}><CustomButton variant="outline" size="sm" tooltip={generatedWhy || undefined} disabled={working || !!generatedWhy} onClick={() => setFaxOpen(true)}>Fax Report</CustomButton></PermissionGate>
          </>
        )}
        actions={!readOnly && <CustomButton variant="outline" disabled={working} loading={running === 'draft'} onClick={() => void saveDraft()}>Save as Draft</CustomButton>}
      >
        <Typography component="h2" sx={{ fontSize: 16, fontWeight: 600, color: palette.text.primary, mb: 1.5 }}>{REPORT_TITLE[kind]}</Typography>

        <Box component="section" sx={{ ...reportCardSx, p: 0 }}>
          <ButtonBase onClick={() => setProceduresOpen(!procOpen)} aria-expanded={procOpen} sx={{ width: '100%', justifyContent: 'space-between', p: '14px 16px', borderRadius: '8px' }}>
            <Typography component="h3" sx={{ ...reportH3Sx, mb: 0 }}>Procedures &amp; Modifiers<Box component="span" sx={requiredMarkSx}>*</Box></Typography>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, color: palette.text.secondary }}>
              {pickedCount > 0 && <Typography sx={helperSx}>{pickedCount} selected</Typography>}
              <MaterialSymbol name="keyboard_arrow_down" size={20} sx={{ transition: 'transform 150ms', transform: procOpen ? 'rotate(180deg)' : 'none' }} />
            </Box>
          </ButtonBase>
          <Collapse in={procOpen}>
            <Box sx={{ px: 2, pb: 2 }}>
              <ReportProcedures performed={draft.procedures_performed} codes={options.procedure_codes} modifiers={options.modifiers} readOnly={readOnly} error={errorOf('procedures')} onTouched={() => touch('procedures')} onChange={(next) => { setProceduresOpen(true); commit({ procedures_performed: next }); }} />
            </Box>
          </Collapse>
        </Box>

        <Box component="section" sx={reportCardSx}>
          <ReportIndication
            indication={draft.indication ?? ''} scheduleCodes={report.schedule_icd_codes} codes={codes} readOnly={readOnly}
            indicationError={errorOf('indication')} codesError={errorOf('codes')} onCodesTouched={() => touch('codes')}
            onChange={(v) => edit({ indication: v })} onBlur={() => { touch('indication'); void autosave(); }}
            onAppend={(line, code) => {
              // An ICD pick is a chip under "Diagnosis Codes", not a line of the indication text (KAN-2019).
              if (!code) return commit({ indication: draft.indication ? `${draft.indication}\n${line}` : line });
              if (draft.icd_codes.includes(code.key)) return;
              setPickedCodes((p) => [...p.filter((c) => c.key !== code.key), code]);
              commit({ icd_codes: [...draft.icd_codes, code.key] });
            }}
            onRemoveCode={(uuid) => { touch('codes'); commit({ icd_codes: draft.icd_codes.filter((c) => c !== uuid) }); }}
          />
          {colon && (
            <Box sx={{ mt: 2 }}>
              <ReportPrep value={{ prep_type: draft.prep_type ?? '', prep_quality: draft.prep_quality ?? '', bbps: draft.bbps }} options={options} readOnly={readOnly} onCommit={commit} />
            </Box>
          )}
        </Box>

        <Box component="section" sx={reportCardSx}>
          <Box sx={cardHeadSx}>
            <Typography component="h3" sx={{ ...reportH3Sx, mb: 0 }}>Procedure Details</Typography>
            <Box sx={{ display: 'flex', gap: 1 }}>
              {!closedOrSigned && <PermissionGate permission={SET_DEFAULT_PERMISSION}><CustomButton variant="outline" size="sm" loading={saveDefault.isPending} onClick={() => void setDefaults()}>Set Defaults</CustomButton></PermissionGate>}
              {!readOnly && <CustomButton variant="outline" size="sm" disabled={Object.keys(template).length === 0} onClick={() => (replacesPick ? setConfirmDefault(true) : applyDefault())}>Use Default</CustomButton>}
            </Box>
          </Box>
          <Box sx={twoColSx}>
            {options.details.filter((d) => detailShown(d, draft.details)).map((d) => (
              <ReportSelect key={d.key} name={d.key} label={d.label} placeholder="Select" value={draft.details[d.key] ?? ''} items={d.options} disabled={readOnly} other={d.options.includes('Other')} onPick={(v) => pickDetail(d.key, v)} />
            ))}
          </Box>
        </Box>

        <Box component="section" sx={reportCardSx}>
          <Typography component="h3" sx={reportH3Sx}>Blood Loss</Typography>
          <Box sx={twoColSx}>
            <ReportSelect name="blood_loss" label="Blood Loss" placeholder="Select" value={draft.blood_loss ?? ''} items={options.blood_loss} disabled={readOnly} onPick={(v) => commit({ blood_loss: v, ...(v === 'None' ? { blood_loss_ml: null } : {}) })} />
            <Box><CustomLabel label="Estimated Amount (mL)" /><CustomInput name="blood_loss_ml" placeholder="Enter amount" value={draft.blood_loss_ml ?? ''} isNumeric disableField={readOnly || draft.blood_loss === 'None'} hasError={Boolean(amountError)} errorMessage={amountError} bgWhite ariaLabel="Estimated Amount (mL)" onChange={(e) => edit({ blood_loss_ml: e.target.value === '' ? null : Number(e.target.value) })} onBlur={() => void autosave()} /></Box>
          </Box>
        </Box>

        <Box component="section" sx={reportCardSx}>
          <Typography component="h3" sx={reportH3Sx}>Complications</Typography>
          <CustomLabel label="Complications" />
          <CustomTextArea disableResize name="complications" placeholder="Describe any complications or enter 'None'" value={draft.complications ?? ''} minRow={3} isDisabled={readOnly} ariaLabel="Complications" onChange={(e) => edit({ complications: e.target.value })} onBlur={() => void autosave()} />
        </Box>

        <ReportFindings kind={kind} report={report} rep={rep} readOnly={locked} onError={onError} onSuccess={onSuccess} error={!readOnly && report.updated_at && !report.findings.length ? msg.required('Findings') : ''} />

        <ReportBiopsies encounter={encounter} kind={kind} title={BIOPSY_TITLE[kind]} segments={options.segments} readOnly={closedOrSigned} onError={onError} onSuccess={onSuccess} />

        <Box component="section" sx={reportCardSx}>
          <Box sx={cardHeadSx}>
            <Typography component="h3" sx={{ ...reportH3Sx, mb: 0 }}>Impression / Summary<Box component="span" sx={requiredMarkSx}>*</Box></Typography>
            {!locked && <PermissionGate permission={REPORT_PERMISSION}><CustomButton variant="outline" size="sm" disabled={report.findings.length === 0} onClick={impressionFromFindings}>Auto-populate from findings</CustomButton></PermissionGate>}
          </Box>
          <CustomTextArea disableResize name="impression" placeholder="Enter impression or summary of findings" value={draft.impression ?? ''} minRow={4} isDisabled={readOnly} ariaLabel="Impression / Summary" hasError={!!errorOf('impression')} errorMessage={errorOf('impression')} onChange={(e) => edit({ impression: e.target.value })} onBlur={() => { touch('impression'); void autosave(); }} />
        </Box>

        <Box component="section" sx={reportCardSx}>
          <Typography component="h3" sx={reportH3Sx}>Recommendations</Typography>
          <ReportRecommendations
            value={{ recommendations: draft.recommendations, recall_interval: draft.recall_interval, recall_unit: draft.recall_unit, custom_recommendations: draft.custom_recommendations }}
            options={options.recommendations} readOnly={readOnly} onCommit={commit}
          />
        </Box>

        <ReportPhotos encounterUuid={encounter.uuid} photos={report.photos} readOnly={locked} onAdd={rep.addPhoto} onRemove={rep.removePhoto} onError={onError} onSuccess={onSuccess} />

        <ReportSignature
          report={report} readOnly={locked} ready={outstanding.length === 0}
          busy={busy || rep.isSigning} onSign={() => void sign()} onSignAgain={signAgain}
        />
      </DocFrame>

      {sheet.job && <ReportPrintSheet encounter={encounter} report={sheet.job} onDone={sheet.done} />}
      <ConfirmationPopUp
        open={confirmDefault} onClose={() => setConfirmDefault(false)} confirmLabel="Use Default"
        title="Replace with the practice default?"
        message="Some Procedure Details already picked differ from the practice default. Using the default replaces them; you can still edit any field afterwards."
        onConfirm={applyDefault}
      />
      {faxOpen && <ReportFaxDialog title={REPORT_TITLE[kind]} attachment={generatedName} onView={() => void viewGenerated()} onClose={() => setFaxOpen(false)} onSend={sendFax} />}
    </>
  );
}
