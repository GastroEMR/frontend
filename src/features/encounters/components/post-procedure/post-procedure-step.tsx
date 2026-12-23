import { useMemo, useState } from 'react';
import { Box, Popover, Typography } from '@mui/material';
import { ConfirmationPopUp, CustomButton, CustomDialog, CustomLabel, CustomSelect, MaterialSymbol, PillTabs, StatTiles } from '../../../../components/common';
import { ENCOUNTER_COMPLICATION_TYPES, ENCOUNTER_SEVERITIES, LOGS, letterDelivery, type LogRow } from '../../constants/logs';
import { describeApiError } from '../../../../lib/api-error';
import { formatDateTime } from '../../../../lib/formatters';
import type { EncounterDetail } from '../../../../sdk/schemas';
import { getSettingsPracticeUsersSignatureRetrieveUrl } from '../../../../sdk/settings-practice-users';
import { palette } from '../../../../theme/palette';
import PermissionGate from '../../../auth/components/permission-gate';
import { MSG } from '../../constants/messages';
import { LOG_PERMISSION, PRINT_PROCEDURE_FORMS } from '../../constants/permissions';
import { POST_PROCEDURE_SUBSTEPS, tabsOf, type PostProcedureTab } from '../../constants/steps';
import { useEncounterLog } from '../../hooks/use-encounter-log';
import { pdfFileName, usePdfActions, useSheetJob } from '../../hooks/use-pdf-actions';
import AlertsBand from '../alerts-band';
import DocFrame from '../doc-frame';
import Fact from '../fact';
import { LogSection } from '../intra/intra-print-sheet';
import LogPane from '../logs/log-pane';
import PrintSheet, { PrintHeader, PrintSection, PrintSignature } from '../print-sheet';
import { helperSx, printLabelSx } from '../styles';

const TABS = tabsOf(POST_PROCEDURE_SUBSTEPS);
/** Mild 1, Moderate 2, Severe 3 — the served list is mildest first. */
const SEVERITY_RANK: Record<string, number> = Object.fromEntries(ENCOUNTER_SEVERITIES.map((s, i) => [s.value, i + 1]));

interface PostProcedureStepProps {
  encounter: EncounterDetail;
  substep: PostProcedureTab;
  onTab: (tab: PostProcedureTab) => void;
  onError: (m: string) => void;
  onSuccess: (m: string) => void;
  onClose: () => Promise<void>;
  isClosing: boolean;
}

/** Step 7 (MD): complications, pathology, letters — and the button that closes the encounter. */
export default function PostProcedureStep({ encounter, substep: tab, onTab, onError, onSuccess, onClose, isClosing }: PostProcedureStepProps) {
  const readOnly = encounter.status === 'closed';
  const signedDoc = (key: string) => encounter.documents.some((d) => d.doc_key === key && d.status === 'signed');
  const checkoutSigned = signedDoc('checkout');
  const checklistSigned = signedDoc('checklist');
  // The server's close gate: the check-out, the pre-procedure checklist and every started report signed (409 REPORT_NOT_SIGNED, shown as its toast).
  const reportSigned = encounter.report_status === 'signed';
  const unsigned = [!checkoutSigned && 'the patient check-out', !checklistSigned && 'the pre-procedure checklist', !reportSigned && 'the procedure report']
    .filter(Boolean).join(', ').replace(/, ([^,]*)$/, ' and $1');
  const [confirmClose, setConfirmClose] = useState(false);
  const [filters, setFilters] = useState({ type: '', severity: '' });
  const matches = (r: LogRow) => (!filters.type || r.type === filters.type) && (!filters.severity || r.severity === filters.severity);
  const [viewing, setViewing] = useState<LogRow | null>(null);
  const [addSignal, setAddSignal] = useState(0);
  // One way to print a note, from its row or from its dialog.
  const pdf = usePdfActions({ onSuccess, onError });
  const letter = useSheetJob<LogRow>();
  const printLetter = (row: LogRow) => void pdf.run('print', () => letter.make(row), pdfFileName(String(row.subject || 'Note'), encounter.patient.mrn));
  // Pathology (KAN-1975) and Complications (KAN-1958) print, view and download their list like the other steps.
  const logSheet = useSheetJob<'specimens' | 'complications'>();
  const sheetLog = tab === 'specimens' || tab === 'complications' ? tab : null;
  const runLog = (key: 'specimens' | 'complications', action: 'print' | 'view' | 'download') => void pdf.run(action, () => logSheet.make(key), pdfFileName(LOGS[key].title, encounter.patient.mrn));
  const logPdf = sheetLog
    ? { busy: pdf.action !== null, pdfAction: pdf.action, onPrint: () => runLog(sheetLog, 'print'), onView: () => runLog(sheetLog, 'view'), onDownload: () => runLog(sheetLog, 'download') }
    : {};

  const closeHint = encounter.status === 'closed'
    ? `Closed ${formatDateTime(encounter.closed_at)} by ${encounter.closed_by_name}.`
    : unsigned ? `Sign ${unsigned} before closing the encounter.` : 'Check-out complete — the encounter stays open for pathology.';

  return (
    <DocFrame
      title="Post-procedure" subtitle={POST_PROCEDURE_SUBSTEPS.find((t) => t.id === tab)?.label} role="MD" {...logPdf}
      primary={!readOnly ? <PermissionGate permission={LOG_PERMISSION[tab]}><CustomButton size="sm" icon={<MaterialSymbol name="add" size={16} />} onClick={() => setAddSignal((n) => n + 1)}>{LOGS[tab].addLabel}</CustomButton></PermissionGate> : undefined}
      tabs={<PillTabs value={tab} onChange={(next) => onTab(next)} options={TABS} ariaLabel="Post-procedure substeps" />}
      alerts={<AlertsBand encounter={encounter} />} hint={closeHint}
      actions={!readOnly && <PermissionGate permission="encounters.post_procedure_documentation"><CustomButton size="sm" disabled={Boolean(unsigned)} loading={isClosing} onClick={() => setConfirmClose(true)}>Close encounter</CustomButton></PermissionGate>}
    >
      {tab === 'complications' && (
        <LogPane
          key="complications" encounter={encounter} logKey="complications" readOnly={readOnly} onError={onError} onSuccess={onSuccess} addSignal={addSignal}
          filter={matches}
          above={(rows) => <ComplicationStats encounterUuid={encounter.uuid} rows={rows.filter(matches)} />}
          action={(rows) => <ComplicationFilters rows={rows} filters={filters} matches={matches} onFilters={setFilters} />}
        />
      )}
      {tab === 'specimens' && <LogPane key="specimens" encounter={encounter} logKey="specimens" readOnly={readOnly} onError={onError} onSuccess={onSuccess} addSignal={addSignal} />}
      {logSheet.job && (
        <PrintSheet onDone={logSheet.done}>
          <PrintHeader title={LOGS[logSheet.job].title} encounter={encounter} />
          <LogSection encounterUuid={encounter.uuid} logKey={logSheet.job} filter={logSheet.job === 'complications' ? matches : undefined} />
        </PrintSheet>
      )}
      {tab === 'letters' && (
        <>
          <LogPane
            key="letters" encounter={encounter} logKey="letters" readOnly={readOnly} onError={onError} onSuccess={onSuccess} onView={setViewing} addSignal={addSignal}
            subtitle={readOnly ? undefined : 'Recording a note files it on this encounter and the patient chart; a Patient note also goes to the patient portal, and the patient is notified.'}
            onPrint={printLetter}
          />
          {letter.job && <PrintSheet onDone={letter.done}><LetterPrint row={letter.job} encounter={encounter} /></PrintSheet>}
        </>
      )}
      <ConfirmationPopUp
        open={confirmClose} onClose={() => setConfirmClose(false)} loading={isClosing} confirmLabel="Close encounter" title="Close this encounter?"
        message="Every document, log and the report become read-only. Pathology results already recorded stay on the chart."
        onConfirm={() => { onClose().then(() => { setConfirmClose(false); onSuccess(MSG.encounterClosed); }).catch((e) => onError(describeApiError(e, 'Could not close the encounter.'))); }}
      />
      <LetterDialog row={viewing} printing={pdf.action !== null} onClose={() => setViewing(null)} onPrint={printLetter} />
    </DocFrame>
  );
}

/** The tiles over the complications table: how many, the worst, the most common — of the rows the filters show. */
function ComplicationStats({ encounterUuid, rows }: { encounterUuid: string; rows: LogRow[] }) {
  // The same (cached) query LogPane reads — only its first-load flag is wanted here.
  const { isLoading } = useEncounterLog(encounterUuid, 'complications');
  const stats = useMemo(() => {
    const highest = rows.reduce<string>((best, r) => (SEVERITY_RANK[String(r.severity)] ?? 0) > (SEVERITY_RANK[best] ?? 0) ? String(r.severity) : best, '');
    const counts = new Map<string, number>();
    rows.forEach((r) => counts.set(String(r.type), (counts.get(String(r.type)) ?? 0) + 1));
    const [common, commonCount] = [...counts.entries()].sort((a, b) => b[1] - a[1])[0] ?? ['', 0];
    const ungraded = rows.filter((r) => !r.severity).length;
    return { total: rows.length, highest, common, commonCount, ungraded };
  }, [rows]);
  return (
    <Box sx={{ mb: 1.5 }}>
      <StatTiles tiles={[
        { label: 'Total complications', value: stats.total, icon: 'warning', tone: stats.total ? 'warning' : 'neutral' },
        { label: 'Highest severity', value: stats.highest || '—', icon: 'monitor_heart', tone: stats.highest === 'Severe' ? 'warning' : 'neutral', meta: stats.ungraded ? `${stats.ungraded} ungraded` : undefined },
        { label: 'Most common type', value: stats.common || '—', icon: 'layers', tone: 'info', meta: stats.common ? `${stats.commonCount} of ${stats.total}` : undefined },
      ]} loading={isLoading} />
    </Box>
  );
}

/** The table head's Filters button (type, severity) and, while filtering, how many rows show. */
function ComplicationFilters({ rows, filters, matches, onFilters }: { rows: LogRow[]; filters: { type: string; severity: string }; matches: (r: LogRow) => boolean; onFilters: (f: { type: string; severity: string }) => void }) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const active = [filters.type, filters.severity].filter(Boolean).length;
  const shown = rows.filter(matches).length;
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
      {active > 0 && <Typography sx={helperSx}>{shown ? `Showing ${shown} of ${rows.length}` : 'Nothing matches these filters'}</Typography>}
      <CustomButton variant="outline" size="sm" icon={<MaterialSymbol name="filter_alt" size={16} />} onClick={(e) => setAnchor(e.currentTarget)}>
        {active ? `Filters (${active})` : 'Filters'}
      </CustomButton>
      <Popover open={Boolean(anchor)} anchorEl={anchor} onClose={() => setAnchor(null)} anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }} transformOrigin={{ vertical: 'top', horizontal: 'right' }}>
        <Box sx={{ p: 2, width: 320, display: 'flex', flexDirection: 'column', gap: 1.5 }}>
          <Typography sx={{ fontSize: 14, fontWeight: 600 }}>Filter complications</Typography>
          <Box>
            <CustomLabel label="Type" />
            <CustomSelect name="type" placeholder="Select" value={filters.type} items={ENCOUNTER_COMPLICATION_TYPES} onChange={(e) => onFilters({ ...filters, type: e.target.value })} bgWhite ariaLabel="Filter by type" />
          </Box>
          <Box>
            <CustomLabel label="Severity" />
            <CustomSelect name="severity" placeholder="Select" value={filters.severity} items={ENCOUNTER_SEVERITIES} onChange={(e) => onFilters({ ...filters, severity: e.target.value })} bgWhite ariaLabel="Filter by severity" />
          </Box>
          <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1.5 }}>
            <CustomButton variant="outline" onClick={() => onFilters({ type: '', severity: '' })}>Clear</CustomButton>
            <CustomButton onClick={() => setAnchor(null)}>Done</CustomButton>
          </Box>
        </Box>
      </Popover>
    </Box>
  );
}

function LetterBody({ row }: { row: LogRow }) {
  return (
    <>
      <Typography sx={{ fontSize: 15, fontWeight: 700, mb: 1 }}>{String(row.subject)}</Typography>
      <Typography component="pre" sx={{ m: 0, fontFamily: 'inherit', fontSize: 14, lineHeight: 1.6, whiteSpace: 'pre-wrap' }}>{String(row.body)}</Typography>
    </>
  );
}

const recordedAt = (row: LogRow) => String(row.sent_at || row.created_at);
const recordedBy = (row: LogRow) => String(row.created_by_name || row.initials);

/**
 * The printed note (KAN-2024): patient and procedure box, every fact "Note details" shows (who recorded it among
 * them), the letter, and — change request #32 — the signature of the clinician who performed the procedure, whoever
 * generated the letter: their Settings signature image, or their name when they have none on file.
 */
function LetterPrint({ row, encounter }: { row: LogRow; encounter: EncounterDetail }) {
  const facts: [string, string][] = [
    ['Type', String(row.kind)], ['Recipient', String(row.recipient)], ['Recorded', formatDateTime(recordedAt(row))], ['By', recordedBy(row)],
  ];
  return (
    <>
      <PrintHeader title="Note" encounter={encounter} />
      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 1.25, mb: 2 }}>
        {facts.map(([label, value]) => (
          <Box key={label}>
            <Typography sx={printLabelSx}>{label}</Typography>
            <Typography sx={{ fontSize: 12, fontWeight: 600 }}>{value}</Typography>
          </Box>
        ))}
      </Box>
      <PrintSection title="Note"><LetterBody row={row} /></PrintSection>
      <Box sx={{ mt: 4, width: 260 }}>
        <PrintSignature
          heading="Procedure provider"
          name={encounter.provider.name}
          imagePath={getSettingsPracticeUsersSignatureRetrieveUrl(encounter.provider.user)}
        />
      </Box>
    </>
  );
}

/** A filed note (design "Note details"): the facts, the letter, Close / Print on the practice letterhead. */
function LetterDialog({ row, printing, onClose, onPrint }: { row: LogRow | null; printing: boolean; onClose: () => void; onPrint: (row: LogRow) => void }) {
  const when = row ? formatDateTime(recordedAt(row)) : '';
  return (
    <CustomDialog open={row !== null} onClose={onClose} title="Note details" width={{ xs: '94vw', md: 832 }}>
      {row && (
        <Box>
          <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, mb: 2 }}>
            <Fact label="Recipient" value={String(row.recipient)} />
            <Fact label="Type" value={String(row.kind)} />
            <Fact label="Subject" value={String(row.subject)} />
            <Fact label="Recorded" value={when} />
            <Fact label="By" value={recordedBy(row)} />
            <Fact label="Sent status" value={letterDelivery(row)} />
          </Box>
          <Box sx={{ p: 2, borderRadius: '8px', border: `1px solid ${palette.neutral['10']}`, backgroundColor: palette.solid.white, color: palette.text.primary }}>
            <LetterBody row={row} />
          </Box>
          <Typography sx={{ ...helperSx, mt: 1.5 }}>
            Recorded on this encounter on {when}.
            {row.kind === 'Patient' && ' Shared with the patient in the portal (Health Records > Letters).'}
            {' A queued fax shows its final delivery in Document Out.'}
          </Typography>
          <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1.5, mt: 2.5 }}>
            <CustomButton variant="outline" onClick={onClose}>Close</CustomButton>
            <PermissionGate permission={PRINT_PROCEDURE_FORMS}><CustomButton loading={printing} icon={<MaterialSymbol name="print" size={16} />} onClick={() => onPrint(row)}>Print</CustomButton></PermissionGate>
          </Box>
        </Box>
      )}
    </CustomDialog>
  );
}
