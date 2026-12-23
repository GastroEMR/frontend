import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Box, ButtonBase, IconButton, Skeleton, Tooltip, Typography } from '@mui/material';
import CheckIcon from '@mui/icons-material/Check';
import ContentCopyOutlinedIcon from '@mui/icons-material/ContentCopyOutlined';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import type { TriageMedication } from '../../schedule/constants/triage';
import { ConfirmationPopUp, CustomButton, ListEmptyState, MaterialSymbol, PillTabs } from '../../../components/common';
import { formatDate, formatDateTime } from '../../../lib/formatters';
import { useEncountersProcedureList } from '../../../sdk/encounters';
import { useQueryClient } from '@tanstack/react-query';
import {
  getPatientsClinicalSummaryRetrieveQueryKey,
  getPatientsVitalsListQueryKey,
  patientsAllergiesPartialUpdate, patientsVitalsCreate, patientsVitalsPartialUpdate, patientsDiagnosesPartialUpdate, patientsHistoryMedicalPartialUpdate,
  patientsHistorySocialPartialUpdate, patientsHistorySurgicalPartialUpdate,
  usePatientsAllergiesList, usePatientsClinicalSummaryRetrieve, usePatientsDiagnosesList, usePatientsDocumentsList,
  usePatientsHistoryMedicalList, usePatientsHistorySocialList, usePatientsHistorySurgicalList, usePatientsVitalsList,
} from '../../../sdk/patients';
import RailMedicationAdd from './rail-medication-add';
import { saveTriageMedications, toTriageMedications, useRefreshMedications } from '../hooks/use-rail-medications';
import { DocumentAddDialog, DocumentEditDialog, HistoryQuickEdit, VitalsAddDialog, VitalsEditDialog, toVitalRow, type HistoryKind, type HistoryPending } from '../../patients';
import { useCan } from '../../auth/hooks/use-permissions';
import { describeApiError } from '../../../lib/api-error';
import type { PatientVital } from '../../../sdk/schemas';
import { useSchedulingTriageList, useSchedulingVisitNotesList } from '../../../sdk/scheduling-triage';
import { clinicTime } from '../../schedule/data/clinic-time';
import { palette } from '../../../theme/palette';
import {
  allergyItems, diagnosisItems, documentItems, itemLine, LINKABLE_SECTIONS, medicalItems, medicationItems, noteLineOf, RAIL_NOTE_FIELD, railSections,
  sectionText, socialItems, surgicalItems, vitalItems, copyPlan, type RailItem, type RailSection,
} from '../data/clinical-rail-sections';
import type { NoteInsert } from '../constants/visit-note-templates';
import { vitalLabel } from '../hooks/use-lookup-options';
import { entryText, historyEntries } from '../data/encounter-history';
import { useNoteTemplates } from '../hooks/use-visit-note';
import {
  cardDotSx, cardHeadSx, cardSx, cardTitleSx, caretSx, copySx, emptySx, footSx, itemCopySx, itemDeleteSx, itemMetaSx, itemNumSx, itemSx,
  itemsSx, itemTextSx, noteSx, railActionSx, railBodySx, railSx, railTitleSx, tagSx,
} from './clinical-rail-styles';
import { useCopied } from '../../../hooks/use-copied';

/** Both copies: into the encounter (`onCopy`), or else to the clipboard, saying so through `onCopied`. */
interface CopyProps { label: string; text: string; onCopy?: (done: () => void) => void; onCopied?: (message: string) => void }

function SectionCopy({ label, text, onCopy, onCopied }: CopyProps) {
  const { copied, copy, done } = useCopied();
  return (
    <ButtonBase aria-label={onCopy ? `Copy all of ${label} into the encounter` : `Copy all of ${label} to the clipboard`} onClick={() => (onCopy ? onCopy(done) : void copy(text).then((ok) => ok && onCopied?.(`${label} copied to clipboard.`)))} sx={copySx(copied)}>
      {copied ? <CheckIcon /> : <ContentCopyOutlinedIcon />}{copied ? 'Copied' : 'Copy'}
    </ButtonBase>
  );
}

function ItemCopy({ text, label, onCopy, onCopied }: CopyProps) {
  const { copied, copy, done } = useCopied();
  return (
    <Tooltip title={copied ? 'Copied' : 'Copy'} placement="left">
      <IconButton className={`rail-item-copy${copied ? ' is-copied' : ''}`} aria-label={`Copy ${label}`} onClick={() => (onCopy ? onCopy(done) : void copy(text).then((ok) => ok && onCopied?.(`${label} copied to clipboard.`)))} sx={itemCopySx(copied)}>
        {copied ? <CheckIcon /> : <ContentCopyOutlinedIcon />}
      </IconButton>
    </Tooltip>
  );
}

/** Ties an existing chart row to this visit, by its id (the row's own PATCH). */
const LINK: Record<string, (patient: string, row: string, appointment: string) => Promise<unknown>> = {
  diagnosis: (patient, row, appointment) => patientsDiagnosesPartialUpdate(patient, row, { appointment }),
  allergies: (patient, row, appointment) => patientsAllergiesPartialUpdate(patient, row, { appointment }),
  medical: (patient, row, appointment) => patientsHistoryMedicalPartialUpdate(patient, row, { appointment }),
  surgical: (patient, row, appointment) => patientsHistorySurgicalPartialUpdate(patient, row, { appointment }),
  social: (patient, row, appointment) => patientsHistorySocialPartialUpdate(patient, row, { appointment }),
};

/**
 * A vitals set copied into this encounter becomes one of its sets: one entered on the chart (no
 * visit) is linked to it; one taken at another visit is filed again for this one, with its own
 * date and time, so the other visit keeps it. One already this visit's needs nothing.
 */
async function bindVitals(row: PatientVital, patientUuid: string, appointmentUuid: string) {
  if (row.appointment === appointmentUuid) return false;
  if (!row.appointment) {
    await patientsVitalsPartialUpdate(patientUuid, row.uuid, { appointment: appointmentUuid });
    return true;
  }
  await patientsVitalsCreate(patientUuid, {
    appointment: appointmentUuid, recorded_on: row.recorded_on, recorded_time: row.recorded_time,
    height_in: row.height_in, weight_lb: row.weight_lb, bmi: row.bmi, blood_pressure: row.blood_pressure,
    pulse: row.pulse, temperature: row.temperature, respiratory_rate: row.respiratory_rate, pain_score: row.pain_score,
  });
  return true;
}

/**
 * What the rail's Add does: link each chart row to this visit by its id, then
 * write its line into the note section that matches (`addToNote`). The lines
 * always go to the clipboard too (KAN-1951), so without a section (the procedure
 * encounter, a signed note, a section the template does not have) they are
 * pasted where they belong — and the button turns "Copied" and a toast names the section (KAN-1949).
 */
export interface RailAdd {
  patientUuid: string;
  appointmentUuid: string;
  /** Writes into the note section placed from catalog field `catalogKey` (or labelled so); false when there is none. */
  addToNote?: (catalogKey: string, insert: NoteInsert) => boolean;
  onError?: (message: string) => void;
  /** Said (in green, with a tick) once the lines are in the note or on the clipboard. */
  onSuccess?: (message: string) => void;
  /** Said when the note was meant to take the lines but its template has no section for them (KAN-1951). */
  onWarning?: (message: string) => void;
}

function useRailAdd(add: RailAdd | undefined) {
  const queryClient = useQueryClient();
  const { copy } = useCopied();
  // Vitals sets already bound (or being bound) to this visit: a second press, before the rail has
  // re-read the chart, must not file the same set again.
  const bound = useRef(new Set<string>());
  /**
   * Copy into the encounter: each item into its own note section (a social answer into Tobacco /
   * Alcohol, the vitals set into Vital Signs), each chart row linked to this visit by its id.
   * Everything copied also goes on the clipboard (KAN-1951), to paste wherever it is wanted —
   * the only way in for what the note's template has no section for.
   */
  return async (section: RailSection, items: RailItem[], done: () => void) => {
    if (!add) return;
    const inserted: RailItem[] = [];
    const missing: RailItem[] = [];
    // Something had a note section to go to, but this note's template has none of them.
    let noSection = false;
    for (const step of copyPlan(section, items, vitalLabel)) {
      const ok = step.tries.some((attempt) => Boolean(add.addToNote?.(attempt.field, attempt.insert)));
      (ok ? inserted : missing).push(...step.items);
      if (!ok && add.addToNote && step.tries.length) noSection = true;
    }
    const row = section.id === 'vitals' ? section.vitals : undefined;
    // Started before any await: the browser only lets the clipboard be written inside the click.
    // A vitals set pastes as its one dated line, not as its readings without a date.
    const clipboard = copy(row ? vitalLabel(row) : items.map(noteLineOf).join('\n'));
    // The section's own Copy passes `section.items` itself: name the section, not its only row.
    const name = (rows: RailItem[]) => (items !== section.items && rows.length === 1 ? rows[0].text : section.label);
    const what = missing.length === items.length ? name(missing) : missing.map((item) => item.text).join(', ');
    void clipboard.then((copied) => {
      if (inserted.length || copied) done();
      if (!missing.length) add.onSuccess?.(`${name(inserted)} inserted into the note${copied ? ' and copied to clipboard' : ''}.`);
      else if (!copied) add.onError?.(`Could not copy ${what} to the clipboard.`);
      else if (noSection) (add.onWarning ?? add.onSuccess)?.(`This note's template has no section for ${what}: copied to clipboard, paste it where it belongs.`);
      else add.onSuccess?.(`${what} copied to clipboard.`);
    });
    if (row && inserted.length) {
      if (!bound.current.has(row.uuid)) {
        bound.current.add(row.uuid);
        try {
          if (await bindVitals(row, add.patientUuid, add.appointmentUuid)) {
            void queryClient.invalidateQueries({ queryKey: getPatientsVitalsListQueryKey(add.patientUuid) });
            void queryClient.invalidateQueries({ queryKey: getPatientsClinicalSummaryRetrieveQueryKey(add.patientUuid) });
          }
        } catch (error) {
          bound.current.delete(row.uuid);  // not bound: a retry may try again
          add.onError?.(describeApiError(error, 'Could not add the vitals to this visit.'));
        }
      }
    }
    const link = LINK[section.id];
    if (!link || !LINKABLE_SECTIONS.has(section.id)) return;
    try {
      await Promise.all(items.map((item) => link(add.patientUuid, item.key, add.appointmentUuid)));
      void queryClient.invalidateQueries({ queryKey: getPatientsClinicalSummaryRetrieveQueryKey(add.patientUuid) });
    } catch (error) {
      add.onError?.(describeApiError(error, `Could not link the ${section.label.toLowerCase()} to this visit.`));
    }
  };
}

/** The rail cards whose rows can be added, edited and deleted here, as on the chart's History tab. */
const EDITABLE: Partial<Record<string, HistoryKind>> = { diagnosis: 'diagnosis', allergies: 'allergies', medical: 'medical', surgical: 'surgical', social: 'social' };
const EDIT_PERMISSION: Record<HistoryKind, string> = {
  diagnosis: 'chart.edit_diagnoses', allergies: 'chart.edit_allergies', medical: 'chart.edit_history', surgical: 'chart.edit_history', social: 'chart.edit_history',
};

/** Cards whose Add opens one dialog and only adds: the chart's upload and vitals forms, the triage's medication window. */
const ADD_ONLY = new Set(['documents', 'medications', 'vitals']);
/** Every card with an Add stays in the rail even while empty. */
const ADDABLE = new Set([...Object.keys(EDITABLE), ...ADD_ONLY]);

function AddDialog({ id, add, onClose }: { id: string; add: RailAdd; onClose: () => void }) {
  const queryClient = useQueryClient();
  const props = {
    patientUuid: add.patientUuid,
    appointmentUuid: add.appointmentUuid,
    onClose,
    onSaved: (message: string) => {
      onClose();
      void queryClient.invalidateQueries({ queryKey: getPatientsClinicalSummaryRetrieveQueryKey(add.patientUuid) });
      void queryClient.invalidateQueries({ queryKey: getPatientsVitalsListQueryKey(add.patientUuid) });
      add.onSuccess?.(message);
    },
  };
  if (id === 'documents') return <DocumentAddDialog {...props} />;
  if (id === 'vitals') return <VitalsAddDialog {...props} />;
  return <RailMedicationAdd appointmentUuid={add.appointmentUuid} onClose={onClose} onSaved={props.onSaved} onError={(message) => add.onError?.(message)} />;
}

const AddButton = ({ label, onClick }: { label: string; onClick: () => void }) => (
  <ButtonBase aria-label={`Add to ${label}`} onClick={onClick} sx={copySx(false)}>
    <MaterialSymbol name="add" size={14} />Add
  </ButtonBase>
);

/** A section's rows: number · text · copy (· edit · delete), the meta line under the text. */
function ItemList({ id, items, onCopy, onCopied, onEdit, onDelete }: {
  id: string; items: RailItem[]; onCopy?: (item: RailItem, done: () => void) => void; onCopied?: (message: string) => void;
  onEdit?: (item: RailItem) => void; onDelete?: (item: RailItem) => void;
}) {
  return (
    <Box component="ol" id={id} sx={itemsSx}>
      {items.map((item, index) => (
        <Box component="li" key={item.key} sx={itemSx}>
          <Typography component="span" aria-hidden sx={itemNumSx}>{index + 1}.</Typography>
          <Typography component="span" sx={item.pastTag ? { ...itemTextSx, color: palette.text.secondary } : itemTextSx}>
            {item.text}
            {item.pastTag && <Box component="span" sx={{ ...tagSx, ml: 0.75 }}>{item.pastTag}</Box>}
          </Typography>
          <Box sx={{ display: 'flex', alignSelf: 'center' }}>
            {onEdit && (
              <Tooltip title="Edit" placement="left">
                <IconButton className="rail-item-edit" aria-label={`Edit ${item.text}`} onClick={() => onEdit(item)} sx={itemCopySx(false)}><EditOutlinedIcon /></IconButton>
              </Tooltip>
            )}
            {onDelete && (
              <Tooltip title="Delete" placement="left">
                <IconButton className="rail-item-edit" aria-label={`Delete ${item.text}`} onClick={() => onDelete(item)} sx={itemDeleteSx}><DeleteOutlineIcon /></IconButton>
              </Tooltip>
            )}
            <ItemCopy text={itemLine(item)} label={item.text} onCopy={onCopy ? (done) => onCopy(item, done) : undefined} onCopied={onCopied} />
          </Box>
          {item.meta && <Typography component="span" sx={itemMetaSx}>{item.meta}</Typography>}
        </Box>
      ))}
    </Box>
  );
}

function SectionCard({ section, open, onToggle, copyText, footer, add }: {
  section: RailSection;
  open: boolean;
  onToggle: () => void;
  /** What the section's Copy puts on the clipboard; the one-line `sectionText` unless given. */
  copyText?: string;
  footer?: ReactNode;
  /** Present on the Clinical data tab: the Add actions for a section that has somewhere to go. */
  add?: RailAdd;
}) {
  const bodyId = `clinical-${section.id}`;
  const toEncounter = useRailAdd(add);
  const queryClient = useQueryClient();
  const kind = EDITABLE[section.id];
  const isDocuments = section.id === 'documents';
  const canDeleteDocument = useCan('chart.delete_document');
  const canAdd = useCan(kind ? EDIT_PERMISSION[kind] : isDocuments ? 'chart.upload_document' : undefined) && Boolean(add && (kind || isDocuments));
  const canEdit = (canAdd && Boolean(kind)) || (isDocuments && Boolean(add) && canAdd);
  const canDelete = (canAdd && Boolean(kind)) || (isDocuments && Boolean(add) && canDeleteDocument);
  const [pending, setPending] = useState<HistoryPending | null>(null);
  // Chart sections copy into the encounter; Vitals, Documents and past visits copy to the clipboard.
  const intoEncounter = Boolean(add) && (LINKABLE_SECTIONS.has(section.id) || Boolean(RAIL_NOTE_FIELD[section.id]) || section.id === 'vitals'
    || section.items.some((item) => item.noteField));
  return (
    <Box component="section" sx={cardSx}>
      <Box sx={cardHeadSx(open)}>
        <Typography component="h3" sx={cardTitleSx}>{section.label}</Typography>
        {section.tag && <Typography component="span" sx={tagSx}>{section.tag}</Typography>}
        {!section.tag && section.items.length > 0 && <Box component="span" sx={cardDotSx} aria-label={`${section.items.length} recorded`} />}
        <Box sx={{ flex: 1 }} />
        {canAdd && <AddButton label={section.label} onClick={() => setPending({ kind: 'add' })} />}
        {(section.items.length > 0 || canAdd) && (
          <SectionCopy
            label={section.label}
            text={copyText ?? sectionText(section)}
            onCopy={intoEncounter ? (done) => void toEncounter(section, section.items, done) : undefined}
            onCopied={add?.onSuccess}
          />
        )}
        <IconButton aria-expanded={open} aria-controls={bodyId} aria-label={`${open ? 'Collapse' : 'Expand'} ${section.label}`} onClick={onToggle} sx={caretSx(open)}>
          <MaterialSymbol name="keyboard_arrow_down" size={18} />
        </IconButton>
      </Box>
      {open && (
        <>
          {section.note && <Typography sx={noteSx}>{section.note}</Typography>}
          {section.failed ? (
            <Typography id={bodyId} role="alert" sx={emptySx}>Could not load all of {section.label.toLowerCase()}.</Typography>
          ) : section.items.length === 0 ? (
            <Typography id={bodyId} sx={emptySx}>—</Typography>
          ) : (
            <ItemList
              id={bodyId} items={section.items} onCopied={add?.onSuccess}
              onCopy={intoEncounter ? (item, done) => void toEncounter(section, [item], done) : undefined}
              onEdit={canEdit ? (item) => setPending({ kind: 'edit', uuid: item.key }) : undefined}
              onDelete={canDelete ? (item) => setPending({ kind: 'delete', uuid: item.key }) : undefined}
            />
          )}
          {footer && <Box sx={footSx}>{footer}</Box>}
        </>
      )}
      {add && isDocuments && pending?.kind === 'add' && <AddDialog id={section.id} add={add} onClose={() => setPending(null)} />}
      {add && isDocuments && pending && pending.kind !== 'add' && (
        <DocumentEditDialog
          patientUuid={add.patientUuid}
          pending={pending}
          onClose={() => setPending(null)}
          onError={(message) => add.onError?.(message)}
          onSaved={(message) => {
            setPending(null);
            void queryClient.invalidateQueries({ queryKey: getPatientsClinicalSummaryRetrieveQueryKey(add.patientUuid) });
            add.onSuccess?.(message);
          }}
        />
      )}
      {add && kind && pending && (
        <HistoryQuickEdit
          kind={kind}
          patientUuid={add.patientUuid}
          appointmentUuid={add.appointmentUuid}
          pending={pending}
          onClose={() => setPending(null)}
          onError={(message) => add.onError?.(message)}
          onSaved={(message) => {
            setPending(null);
            void queryClient.invalidateQueries({ queryKey: getPatientsClinicalSummaryRetrieveQueryKey(add.patientUuid) });
            add.onSuccess?.(message);
          }}
        />
      )}
    </Box>
  );
}

const SkeletonCards = () => (
  <>
    {[0, 1, 2].map((n) => (
      <Box key={n} sx={{ ...cardSx, p: 1.5 }}><Skeleton variant="text" width="60%" /><Skeleton variant="text" width="85%" /></Box>
    ))}
  </>
);

function LoadFailed({ what, onRetry }: { what: string; onRetry: () => void }) {
  return (
    <Box role="alert" sx={{ ...cardSx, p: 1.5, display: 'flex', alignItems: 'center', gap: 1 }}>
      <Typography sx={{ flex: 1, fontSize: 12.5, color: palette.negative.main }}>Could not load {what}.</Typography>
      <CustomButton variant="text" size="sm" onClick={onRetry}>Retry</CustomButton>
    </Box>
  );
}

// "Show all": the rest of a section from its own list endpoint, one page.
// ponytail: one page capped at 200 rows; paginate if a chart ever holds more.
interface SectionRows { items?: RailItem[]; isPending: boolean; isError: boolean }
const pageOf = (count: number) => ({ page_size: Math.min(count, 200) });
const rowsOf = <T,>(q: { data?: { data: { results: T[] } }; isPending: boolean; isError: boolean }, toItems: (rows: T[]) => RailItem[]): SectionRows => (
  { items: q.data && toItems(q.data.data.results), isPending: q.isPending, isError: q.isError }
);
const ALL_ROWS: Partial<Record<string, (patientUuid: string, count: number) => SectionRows>> = {
  diagnosis: function useDiagnosisRows(uuid, count) { return rowsOf(usePatientsDiagnosesList(uuid, pageOf(count)), diagnosisItems); },
  allergies: function useAllergyRows(uuid, count) { return rowsOf(usePatientsAllergiesList(uuid, { ...pageOf(count), status: 'Active' }), allergyItems); },
  medical: function useMedicalRows(uuid, count) { return rowsOf(usePatientsHistoryMedicalList(uuid, pageOf(count)), medicalItems); },
  surgical: function useSurgicalRows(uuid, count) { return rowsOf(usePatientsHistorySurgicalList(uuid, pageOf(count)), surgicalItems); },
  social: function useSocialRows(uuid, count) { return rowsOf(usePatientsHistorySocialList(uuid, pageOf(count)), socialItems); },
  documents: function useDocumentRows(uuid, count) { return rowsOf(usePatientsDocumentsList(uuid, pageOf(count)), documentItems); },
};

/** One dated set of a section: its heading, and the section it copies as. */
interface DatedSet {
  key: string; when: string; section: RailSection;
  /** A medications set: the triage it was read from, so its rows can be edited and deleted. */
  triage?: { uuid: string; medications: TriageMedication[] };
}

/**
 * Vitals: the chart's latest 10 sets, newest first, read once the card is opened. Each set is a
 * row headed by its date and time; opening it shows the readings. Copy works per set — the set
 * goes into the note whole and is bound to this visit, as the latest set's Copy did.
 */
function VitalsSection(props: ClinicalSectionProps) {
  const { section, patientUuid, open } = props;
  // The API lists vitals newest first, so the first page is the latest sets.
  const list = usePatientsVitalsList(patientUuid, { page_size: 10 }, { query: { enabled: open } });
  const sets = (list.data?.data.results ?? []).map((row): DatedSet => {
    const v = toVitalRow(row);
    const when = row.recorded_time ? `${v.date} · ${v.time}` : v.date;
    return { key: row.uuid, when, section: { ...section, label: `Vitals ${when}`, vitals: row, items: vitalItems(row, false) } };
  });
  return <DatedSetsSection {...props} sets={sets} isError={list.isError} isPending={list.isPending} />;
}

/**
 * Current Medications, as Vitals: every triage that recorded a list, newest first, each headed by
 * its visit's date and time; opening it shows that visit's medications, and Copy puts the list in.
 */
function MedicationsSection(props: ClinicalSectionProps) {
  const { section, patientUuid, open } = props;
  const list = useSchedulingTriageList({ patient: patientUuid, page_size: 200 }, { query: { enabled: open } });
  // ponytail: one page of 200 triages; paginate if a chart ever holds more.
  const sets = (list.data?.data.results ?? []).filter((t) => t.medications?.length).map((t): DatedSet => {
    const at = clinicTime(t.visit.start_datetime, t.visit.timezone);
    const when = `${formatDate(t.visit.start_datetime)} · ${at.format('hh:mm A')}`;
    return {
      key: t.uuid, when, section: { ...section, label: `Current Medications ${when}`, items: medicationItems(t.medications ?? []) },
      triage: { uuid: t.uuid, medications: toTriageMedications(t.medications) },
    };
  });
  return <DatedSetsSection {...props} sets={sets} isError={list.isError} isPending={list.isPending} />;
}

/** A section read as dated sets: each set a row headed by its date, opening on its items, copied whole. */
function DatedSetsSection({ section, open, onToggle, add, sets, isError, isPending }: ClinicalSectionProps & { sets: DatedSet[]; isError: boolean; isPending: boolean }) {
  const toEncounter = useRailAdd(add);
  const [adding, setAdding] = useState(false);
  // A vitals set's edit / delete, or one medication row's: which set, and for a row, which one.
  const [act, setAct] = useState<{ kind: 'edit' | 'delete'; key: string; index?: number } | null>(null);
  const queryClient = useQueryClient();
  const refreshMedications = useRefreshMedications(add?.appointmentUuid ?? '');
  const isVitals = section.id === 'vitals';
  const actSet = act ? sets.find((set) => set.key === act.key) : undefined;
  const actDone = (message: string) => {
    setAct(null);
    if (!add) return;
    void queryClient.invalidateQueries({ queryKey: getPatientsClinicalSummaryRetrieveQueryKey(add.patientUuid) });
    refreshMedications();
    add.onSuccess?.(message);
  };
  const [shown, setShown] = useState<Set<string>>(new Set());
  const flip = (key: string) => setShown((prev) => { const next = new Set(prev); if (next.has(key)) next.delete(key); else next.add(key); return next; });
  const bodyId = `clinical-${section.id}`;
  return (
    <Box component="section" sx={cardSx}>
      <Box sx={cardHeadSx(open)}>
        <Typography component="h3" sx={cardTitleSx}>{section.label}</Typography>
        <Box component="span" sx={cardDotSx} aria-label="Recorded" />
        <Box sx={{ flex: 1 }} />
        {add && <AddButton label={section.label} onClick={() => setAdding(true)} />}
        {/* The latest set, as the summary read it; each set below copies on its own. */}
        {section.items.length > 0 && (
          <SectionCopy
            label={section.label}
            text={sectionText(section)}
            onCopy={add ? (done) => void toEncounter(section, section.items, done) : undefined}
            onCopied={add?.onSuccess}
          />
        )}
        <IconButton aria-expanded={open} aria-controls={bodyId} aria-label={`${open ? 'Collapse' : 'Expand'} ${section.label}`} onClick={onToggle} sx={caretSx(open)}>
          <MaterialSymbol name="keyboard_arrow_down" size={18} />
        </IconButton>
      </Box>
      {open && (
        <Box id={bodyId}>
          {isError ? (
            <Typography role="alert" sx={emptySx}>Could not load all of {section.label.toLowerCase()}.</Typography>
          ) : isPending ? (
            <Box sx={footSx}><Skeleton variant="text" width="70%" /></Box>
          ) : sets.map(({ key, when, section: setSection, triage }) => {
            const setId = `${bodyId}-${key}`;
            const onCopy = add ? (done: () => void) => void toEncounter(setSection, setSection.items, done) : undefined;
            return (
              <Box key={key} sx={{ borderTop: `1px solid ${palette.neutral['10']}`, '&:first-of-type': { borderTop: 'none' } }}>
                <Box sx={{ ...cardHeadSx(false), py: 0.5 }}>
                  <Typography component="h4" sx={{ ...itemTextSx, fontWeight: 500, flex: 1 }}>{when}</Typography>
                  {add && isVitals && (
                    <>
                      <IconButton aria-label={`Edit ${setSection.label}`} onClick={() => setAct({ kind: 'edit', key })} sx={itemCopySx(false)}><EditOutlinedIcon /></IconButton>
                      <IconButton aria-label={`Delete ${setSection.label}`} onClick={() => setAct({ kind: 'delete', key })} sx={itemDeleteSx}><DeleteOutlineIcon /></IconButton>
                    </>
                  )}
                  <SectionCopy label={setSection.label} text={sectionText(setSection)} onCopy={onCopy} onCopied={add?.onSuccess} />
                  <IconButton aria-expanded={shown.has(key)} aria-controls={setId} aria-label={`${shown.has(key) ? 'Collapse' : 'Expand'} ${section.label.toLowerCase()} of ${when}`} onClick={() => flip(key)} sx={caretSx(shown.has(key))}>
                    <MaterialSymbol name="keyboard_arrow_down" size={18} />
                  </IconButton>
                </Box>
                {shown.has(key) && (
                  <ItemList
                    id={setId} items={setSection.items} onCopied={add?.onSuccess}
                    onCopy={onCopy ? (_item, done) => onCopy(done) : undefined}
                    onEdit={add && triage ? () => setAct({ kind: 'edit', key }) : undefined}
                    onDelete={add && triage ? (item) => setAct({ kind: 'delete', key, index: setSection.items.indexOf(item) }) : undefined}
                  />
                )}
              </Box>
            );
          })}
        </Box>
      )}
      {add && adding && <AddDialog id={section.id} add={add} onClose={() => setAdding(false)} />}
      {add && act && isVitals && (
        <VitalsEditDialog
          patientUuid={add.patientUuid} pending={{ kind: act.kind, uuid: act.key }}
          onClose={() => setAct(null)} onSaved={actDone} onError={(message) => add.onError?.(message)}
        />
      )}
      {add && act?.kind === 'edit' && actSet?.triage && (
        <RailMedicationAdd
          appointmentUuid={add.appointmentUuid} triage={actSet.triage}
          onClose={() => setAct(null)} onSaved={actDone} onError={(message) => add.onError?.(message)}
        />
      )}
      {add && act?.kind === 'delete' && actSet?.triage && (
        <ConfirmationPopUp
          open destructive title="Delete Medication?" confirmLabel="Delete" onClose={() => setAct(null)}
          message="Are you sure you want to delete this medication? This action cannot be undone."
          onConfirm={() => {
            const { uuid, medications } = actSet.triage!;
            saveTriageMedications(uuid, medications.filter((_, at) => at !== act.index)).then(() => actDone('Medication deleted successfully.'))
              .catch((error) => { add.onError?.(describeApiError(error, "We couldn't delete the medication. Please try again.")); setAct(null); });
          }}
        />
      )}
    </Box>
  );
}

interface ClinicalSectionProps { section: RailSection; patientUuid: string; open: boolean; onToggle: () => void; add?: RailAdd }

/** Mounted on "Show all" only, so the read happens when asked for. */
function SectionAll({ section, patientUuid, open, onToggle, add, useRows }: ClinicalSectionProps & { useRows: (patientUuid: string, count: number) => SectionRows }) {
  const rows = useRows(patientUuid, section.items.length + (section.more ?? 0));
  return (
    <SectionCard
      section={{ ...section, items: rows.items ?? section.items, failed: rows.isError }}
      open={open}
      onToggle={onToggle}
      add={add}
      footer={rows.isPending ? <Skeleton variant="text" width="70%" /> : undefined}
    />
  );
}

function ClinicalSection(props: ClinicalSectionProps) {
  const [all, setAll] = useState(false);
  if (props.section.id === 'vitals') return <VitalsSection {...props} />;
  if (props.section.id === 'medications') return <MedicationsSection {...props} />;
  const useRows = ALL_ROWS[props.section.id];
  const more = props.section.more ?? 0;
  if (all && useRows) return <SectionAll {...props} useRows={useRows} />;
  return (
    <SectionCard
      {...props}
      footer={more > 0 && useRows ? (
        <CustomButton variant="text" size="sm" onClick={() => setAll(true)}>Show all {props.section.items.length + more}</CustomButton>
      ) : undefined}
    />
  );
}

/** The patient's other visits with what was written in them — mounted with the tab, so read only when opened. */
function EncounterTab({ patientUuid, appointmentUuid, opened, toggle, add }: {
  patientUuid: string; appointmentUuid: string; opened: Set<string>; toggle: (id: string) => void;
  /** Copy puts a past visit's answers into the same sections of this note. */
  add?: RailAdd;
}) {
  const [limit, setLimit] = useState(10);
  const procedures = useEncountersProcedureList({ patient: patientUuid, page_size: limit });
  // By visit date, not filing date: the two lists are merged on it.
  const notes = useSchedulingVisitNotesList({ patient: patientUuid, page_size: limit, ordering: '-start_datetime' });
  const { templates } = useNoteTemplates();

  if (procedures.isError || notes.isError) {
    return <LoadFailed what="past visits" onRetry={() => { void procedures.refetch(); void notes.refetch(); }} />;
  }
  if (procedures.isPending || notes.isPending) return <SkeletonCards />;

  const entries = historyEntries(procedures.data.data.results, notes.data.data.results, appointmentUuid, templates);
  const loaded = procedures.data.data.results.length + notes.data.data.results.length;
  // ponytail: merged lists grow page_size; switch to cursor paging if a patient passes ~100 visits.
  const hasMore = procedures.data.data.count + notes.data.data.count > loaded;
  if (entries.length === 0 && !hasMore) {
    return <ListEmptyState icon="event" title="No other visits on file" text="Past visit notes and procedure reports appear here." />;
  }
  return (
    <>
      {entries.map((entry) => (
        <SectionCard
          key={entry.key}
          section={{ id: entry.key, label: entry.label, tag: entry.status, items: entry.items, loading: false }}
          open={opened.has(entry.key)}
          onToggle={() => toggle(entry.key)}
          copyText={entryText(entry)}
          add={add}
        />
      ))}
      {hasMore && <CustomButton variant="text" size="sm" onClick={() => setLimit((n) => n + 10)}>Show more visits</CustomButton>}
    </>
  );
}

/**
 * The right rail (design `enc__clinical` / `js/lib/clinical-rail.js`): what
 * the chart already knows, one card per section, read in one request from the
 * same tables the patient chart edits. Every section and every row copies.
 * Collapses to a spine. Nothing is invented — a section with nothing in it is
 * not shown.
 */
export default function ClinicalRail({ patientUuid, appointmentUuid, openedAt, open, onToggle, addToNote, onError, onSuccess, onWarning, hideVitals }: {
  patientUuid: string;
  /** Leaves the Vitals card out (the procedure encounter). */
  hideVitals?: boolean;
  appointmentUuid: string;
  /** The visit note's writer: Add puts the item in its matching section. Absent, Add links and copies. */
  addToNote?: RailAdd['addToNote'];
  onError?: (message: string) => void;
  onSuccess?: (message: string) => void;
  onWarning?: (message: string) => void;
  /** Printed at the foot of the rail; omitted while nothing has opened. */
  openedAt?: string;
  open: boolean;
  onToggle: () => void;
}) {
  const [tab, setTab] = useState<'clinical' | 'encounter'>('clinical');
  // Below md the rail sits under the page, so opening it scrolls it into view.
  const asideRef = useRef<HTMLElement>(null);
  useEffect(() => {
    if (open && window.matchMedia('(max-width: 899.95px)').matches) asideRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [open]);
  // Closed to start with, and it stays closed until the caret is pressed: a
  // column that opens on everything the chart holds is a column the clinician
  // has to fold up before they can read it. The dot beside a heading already
  // says which ones hold something.
  const [opened, setOpened] = useState<Set<string>>(new Set());
  const summary = usePatientsClinicalSummaryRetrieve(
    patientUuid, appointmentUuid ? { appointment: appointmentUuid } : undefined, { query: { enabled: open } },
  );

  if (!open) {
    return (
      // A spine beside the page from md up; a full-width bar along the bottom below it.
      <ButtonBase onClick={onToggle} aria-label="Expand clinical data" sx={{ width: { xs: '100%', md: 40 }, height: { xs: 44, md: '100%' }, borderRadius: '12px', border: `1px solid ${palette.neutral['10']}`, backgroundColor: palette.solid.white, flexDirection: { xs: 'row', md: 'column' }, gap: 1, py: { md: 1.5 } }}>
        <Box sx={{ display: 'flex', transform: { xs: 'rotate(90deg)', md: 'none' } }}><MaterialSymbol name="chevron_left" size={20} /></Box>
        <Typography sx={{ writingMode: { md: 'vertical-rl' }, fontSize: 12.5, fontWeight: 600, color: palette.text.secondary }}>Clinical data</Typography>
      </ButtonBase>
    );
  }

  const sections = summary.data ? railSections(summary.data.data, appointmentUuid)
    // An empty history card stays, so its Add is reachable.
    .filter((s) => (s.items.length > 0 || (appointmentUuid && ADDABLE.has(s.id))) && !(hideVitals && s.id === 'vitals')) : [];
  const allOpen = sections.length > 0 && sections.every((s) => opened.has(s.id));
  const toggle = (id: string) => setOpened((prev) => { const next = new Set(prev); if (next.has(id)) next.delete(id); else next.add(id); return next; });

  return (
    <Box component="aside" ref={asideRef} sx={{ ...railSx, height: { xs: '60vh', md: '100%' } }}>
      <Box sx={railTitleSx}>
        <PillTabs value={tab} onChange={setTab} ariaLabel="Rail" options={[{ value: 'clinical', label: 'Clinical data' }, { value: 'encounter', label: 'Encounter' }]} />
        <Box sx={{ flex: 1 }} />
        {tab === 'clinical' && sections.length > 0 && (
          <ButtonBase sx={railActionSx} onClick={() => setOpened(allOpen ? new Set() : new Set(sections.map((s) => s.id)))}>
            {allOpen ? 'Collapse all' : 'Expand all'}
          </ButtonBase>
        )}
        <IconButton size="small" aria-label="Collapse clinical data" onClick={onToggle} sx={{ transform: { xs: 'rotate(90deg)', md: 'none' } }}><MaterialSymbol name="chevron_right" size={20} /></IconButton>
      </Box>
      <Box sx={railBodySx}>
        {tab === 'encounter' ? (
          <EncounterTab
            patientUuid={patientUuid}
            appointmentUuid={appointmentUuid}
            opened={opened}
            toggle={toggle}
            add={appointmentUuid ? { patientUuid, appointmentUuid, addToNote, onError, onSuccess, onWarning } : undefined}
          />
        ) : summary.isError ? (
          <LoadFailed what="the chart" onRetry={() => void summary.refetch()} />
        ) : summary.isPending ? (
          <SkeletonCards />
        ) : sections.length === 0 ? (
          <ListEmptyState icon="stethoscope" title="Nothing recorded yet" text="Chart entries for this patient appear here." />
        ) : (
          sections.map((section) => (
            <ClinicalSection
              key={section.id}
              section={section}
              patientUuid={patientUuid}
              open={opened.has(section.id)}
              onToggle={() => toggle(section.id)}
              add={appointmentUuid ? { patientUuid, appointmentUuid, addToNote, onError, onSuccess, onWarning } : undefined}
            />
          ))
        )}
      </Box>
      {openedAt && (
        <Typography sx={{ px: 1.5, py: 0.75, fontSize: 11, color: palette.text.secondary, borderTop: `1px solid ${palette.neutral['10']}` }}>
          Opened {formatDateTime(openedAt)}
        </Typography>
      )}
    </Box>
  );
}
