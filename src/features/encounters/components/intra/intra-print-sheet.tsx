import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Box, Typography } from '@mui/material';
import { useEncountersProcedureDocumentsRetrieve, useEncountersProcedureLogsList } from '../../../../sdk/encounters';
import { useInventoryMedicationsList } from '../../../../sdk/inventory';
import type { EncounterDetail } from '../../../../sdk/schemas';
import { palette } from '../../../../theme/palette';
import { LOGS, NURSING_TIMES, withdrawalLabel, type LogColumn, type LogKey, type LogRow } from '../../constants/logs';
import { formatDate, formatTime } from '../../../../lib/formatters';
import { medicationCategoryLabel } from './add-medication-schema';
import { breakLongWords, formatSignedAt, PRINT_CHUNK, PRINT_CHUNK_FALLBACKS } from '../../data/format';
import { fieldsOf } from '../../data/spec-values';
import type { IntraTab } from '../../constants/steps';
import PrintSheet, { PrintSection } from '../print-sheet';

const INTRA_LOGS = ['times', 'vitals', 'aldrete', 'iv', 'oxygen', 'meds-given'] as const satisfies readonly (LogKey & IntraTab)[];
// Cells wrap at word boundaries: 'break-word' (not 'anywhere') keeps a column at least as wide as its longest
// word, so "Smith" / "Resulted" never split (KAN-1975). A run past `PRINT_CHUNK` characters is chunked
// (`breakLongWords`), so one long unbroken value cannot widen its column off the page.
const cell = { py: 0.6, px: 0.75, borderBottom: `1px solid ${palette.neutral['10']}`, textAlign: 'left' as const, verticalAlign: 'top' as const, whiteSpace: 'normal' as const, overflowWrap: 'break-word' as const };
// Auto layout: a column is at least as wide as its header's longest word, and the values (which may break
// anywhere) give up the room — KAN-1873, "Consciousness" / "Dischargeable" no longer split mid-word.
const tableSx = { width: '100%', tableLayout: 'auto', borderCollapse: 'collapse', fontSize: 10.5, '& tr:last-of-type td': { borderBottom: 0 } } as const;
const head = { ...cell, overflowWrap: 'normal' as const, fontSize: 10.5, fontWeight: 600, color: palette.text.secondary, backgroundColor: palette.neutral['05'] };
const empty = { fontSize: 11.5, color: palette.text.secondary, px: 1.5, py: 1 } as const;

/** A text cell, chunked where a run is too long to fit (KAN-1975); a composed cell (date over time) as is. */
const printable = (value: ReactNode, size: number) => (typeof value === 'string' ? breakLongWords(value, size) : value);

/**
 * The chunk size a table prints with: `PRINT_CHUNK`, and only while the table is still wider than its section
 * (several long values in one row), the tighter fallbacks in turn. Measured before paint, so the PDF snapshot
 * only ever sees the table that fits (re-checked when the sheet's margins change its width); a table that fits never changes. A sheet is mounted per print job, so
 * every printout starts again from `PRINT_CHUNK`.
 */
function useFittingChunk(rows: unknown) {
  const tableRef = useRef<HTMLTableElement>(null);
  const [size, setSize] = useState<number>(PRINT_CHUNK);
  useLayoutEffect(() => {
    const table = tableRef.current;
    const box = table?.parentElement;
    if (!table || !box) return undefined;
    const fit = () => {
      const next = PRINT_CHUNK_FALLBACKS.find((s) => s < size);
      if (next && table.scrollWidth > box.clientWidth + 1) setSize(next);
    };
    fit();
    // The sheet's margins arrive with the print configuration, after the first layout: check again when the room changes.
    const observer = new ResizeObserver(fit);
    observer.observe(box);
    return () => observer.disconnect();
  }, [size, rows]);
  return { tableRef, size };
}

/**
 * One log as a printed table — the same columns the screen shows. Pathology's and Complications' sheets print
 * their log through this too; `filter` keeps the printout to the rows the screen's filters show (KAN-1958).
 */
export function LogSection({ encounterUuid, logKey, hideEmpty = false, filter }: { encounterUuid: string; logKey: LogKey; hideEmpty?: boolean; filter?: (r: LogRow) => boolean }) {
  const def = LOGS[logKey];
  const query = useEncountersProcedureLogsList(encounterUuid, logKey);
  const all = (query.data?.data ?? []) as unknown as LogRow[];
  const rows = filter ? all.filter(filter) : all;
  const { tableRef, size } = useFittingChunk(query.data);
  // Only drop it once loaded: a pending section still holds the sheet.
  if (hideEmpty && query.isSuccess && rows.length === 0) return null;
  return (
    <PrintSection title={def.title} flush pending={query.isPending}>
      {query.isError ? <Typography sx={empty}>This log could not be read for the printout — print again.</Typography>
        : rows.length === 0 ? <Typography sx={empty}>{def.emptyText}</Typography> : (
        <Box component="table" ref={tableRef} sx={tableSx}>
          <thead><tr>{def.columns.map((c) => <Box component="th" key={c.id} sx={{ ...head, textAlign: c.align ?? 'left' }}>{c.label}</Box>)}</tr></thead>
          <tbody>{rows.map((r) => <tr key={r.uuid}>{def.columns.map((c) => <Box component="td" key={c.id} sx={{ ...cell, textAlign: c.align ?? 'left', ...(c.multiline ? { whiteSpace: c.nowrap ? 'pre' as const : 'pre-line' as const } : {}), ...(c.nowrap ? { overflowWrap: 'normal' as const } : {}) }}>{printable(c.render(r), size)}</Box>)}</tr>)}</tbody>
        </Box>
      )}
    </PrintSection>
  );
}

// --- Intra's own sheet (KAN-2100 design): ruled headings with a count, plain tables, IV / Oxygen split as on screen ---

const rule = `1px solid ${palette.neutral['20']}`;
const plainHead = { ...cell, overflowWrap: 'normal' as const, fontSize: 10.5, fontWeight: 600, color: palette.text.primary, borderBottom: rule };
const plainCell = { ...cell, py: 0.9 };
const entries = (n: number) => `${n} ${n === 1 ? 'entry' : 'entries'}`;

/** The print-only columns where the design's sheet says more than the screen's table (oxygen: start and stop times apart; SpO₂ at start and Indication are not recorded — KAN-2655). */
const PRINT_COLUMNS: Partial<Record<LogKey, LogColumn[]>> = {
  oxygen: [
    { id: 'started_at', label: 'Started at', render: (r) => formatTime(r.started_at as string | null) },
    { id: 'delivery', label: 'Delivery method', render: (r) => String(r.delivery || '—') },
    { id: 'flow_lpm', label: 'Flow', render: (r) => (r.flow_lpm == null ? '—' : `${Number(r.flow_lpm)} L/min`) },
    { id: 'stopped_at', label: 'Stopped at', render: (r) => formatTime(r.stopped_at as string | null) },
    { id: 'note', label: 'Notes', render: (r) => String(r.note || '—') },
    { id: 'initials', label: 'By', align: 'right', render: (r) => String(r.created_by_name || r.initials || '—') },
  ],
};

/** Title, then the facts on one line over a heavy rule (design). */
function IntraHeader({ title, encounter }: { title: string; encounter: EncounterDetail }) {
  const facts: [string, string][] = [
    ['Patient', encounter.patient.name], ['MRN', String(encounter.patient.mrn ?? '—')], ['Procedure', encounter.procedure_name || 'Procedure'],
    ['Date', formatDate(encounter.start_datetime)], ['Recorded by', 'RN'],
  ];
  return (
    <Box sx={{ borderBottom: `2px solid ${palette.text.primary}`, pb: 1.25, mb: 2.5 }}>
      <Typography component="h1" sx={{ fontSize: 20, fontWeight: 700, mb: 1 }}>{title}</Typography>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', columnGap: 2.5, rowGap: 0.5, fontSize: 11.5 }}>
        {facts.map(([label, value]) => <Box key={label} component="span"><Box component="span" sx={{ color: palette.text.secondary }}>{label}:</Box> {value}</Box>)}
      </Box>
    </Box>
  );
}

function Section({ title, count, pending = false, children }: { title: string; count?: number; pending?: boolean; children: ReactNode }) {
  return (
    <Box component="section" data-pending={pending ? '' : undefined} sx={{ mb: 2.5, breakInside: 'avoid' }}>
      <Typography component="h2" sx={{ fontSize: 15, fontWeight: 600, pb: 0.75, mb: 1, borderBottom: rule }}>
        {title}{count !== undefined && <Box component="span" sx={{ fontSize: 11, fontWeight: 400, color: palette.text.secondary, ml: 1 }}>{entries(count)}</Box>}
      </Typography>
      {children}
    </Box>
  );
}

function Rows({ columns, rows, emptyText }: { columns: LogColumn[]; rows: LogRow[]; emptyText: string }) {
  const { tableRef, size } = useFittingChunk(rows);
  if (rows.length === 0) return <Typography sx={{ ...empty, px: 0, fontStyle: 'italic' }}>{emptyText}</Typography>;
  return (
    <Box component="table" ref={tableRef} sx={tableSx}>
      <thead><tr>{columns.map((c) => <Box component="th" key={c.id} sx={{ ...plainHead, textAlign: c.align ?? 'left' }}>{c.label}</Box>)}</tr></thead>
      <tbody>{rows.map((r) => <tr key={r.uuid}>{columns.map((c) => <Box component="td" key={c.id} sx={{ ...plainCell, textAlign: c.align ?? 'left', ...(c.multiline ? { whiteSpace: 'pre-line' as const } : {}) }}>{printable(c.render(r), size)}</Box>)}</tr>)}</tbody>
    </Box>
  );
}

/** One intra log: Times as its markers on a line, IV / Oxygen as Running now over Completed / Stopped, the rest one table. */
function IntraLog({ encounterUuid, logKey }: { encounterUuid: string; logKey: LogKey }) {
  const def = LOGS[logKey];
  const query = useEncountersProcedureLogsList(encounterUuid, logKey);
  const rows = (query.data?.data ?? []) as unknown as LogRow[];
  const columns = PRINT_COLUMNS[logKey] ?? def.columns;
  if (query.isError) return <Section title={def.title}><Typography sx={{ ...empty, px: 0 }}>This log could not be read for the printout — print again.</Typography></Section>;
  if (logKey === 'times') {
    const at = (marker: string) => rows.find((r) => r.marker === marker)?.recorded_at as string | undefined;
    return (
      <Section title={def.title} pending={query.isPending}>
        <Box sx={{ display: 'flex', flexWrap: 'wrap', columnGap: 2.5, rowGap: 0.5, fontSize: 11.5 }}>
          {[
            ...NURSING_TIMES.map((marker) => [marker, formatTime(at(marker))]),
            ['Withdrawal Time', withdrawalLabel(at(NURSING_TIMES[1]), at(NURSING_TIMES[2]))],
          ].map(([label, value]) => (
            <Box key={label} component="span"><Box component="span" sx={{ color: palette.text.secondary }}>{label}:</Box> {value}</Box>
          ))}
        </Box>
      </Section>
    );
  }
  const { split } = def;
  return (
    <Section title={def.title} count={rows.length} pending={query.isPending}>
      {split ? ([[split.activeLabel, true], [split.doneLabel, false]] as const).map(([label, active]) => (
        <Box key={label} sx={{ mb: 1.25 }}>
          <Typography component="h3" sx={{ fontSize: 13, fontWeight: 500, mb: 0.5 }}>{label}</Typography>
          <Rows columns={columns} rows={rows.filter((r) => (r[split.field] === split.active) === active)} emptyText={active ? 'Nothing is running' : `Nothing ${label.toLowerCase()} yet`} />
        </Box>
      )) : <Rows columns={columns} rows={rows} emptyText={def.emptyText} />}
    </Section>
  );
}

/**
 * Intra-procedure Management on paper, as the design's sheet: a tab's Print is that tab alone under the header
 * (KAN-1863); `'all'` (Print all) is every section in order, an empty one saying so. Each section holds the sheet
 * (`data-pending`) until its rows load.
 */
export default function IntraPrintSheet({ encounter, scope, title, onDone }: { encounter: EncounterDetail; scope: IntraTab | 'all'; title: string; onDone: (pdf: Blob | null) => void }) {
  const shows = (part: IntraTab) => scope === 'all' || scope === part;
  const cart = useInventoryMedicationsList({ page_size: 100, status: 1 }, { query: { enabled: shows('med-inventory') } });
  const recovery = useEncountersProcedureDocumentsRetrieve(encounter.uuid, 'to-recovery', { query: { enabled: shows('to-recovery') } });
  const aldrete = useEncountersProcedureLogsList(encounter.uuid, 'aldrete', { query: { enabled: shows('to-recovery') } });
  const doc = recovery.data?.data;
  const meds = cart.data?.data.results ?? [];
  const ready = (doc?.data as { ready?: boolean } | undefined)?.ready;
  const fields = doc ? fieldsOf(doc.spec) : [];
  const criteria = fields.find((f) => f.key === 'criteria')?.options ?? [];
  // The score the discharge gate reads: the newest Discharge-phase one (`to-recovery-tab`).
  const latest = [...((aldrete.data?.data ?? []) as unknown as LogRow[])].reverse().find(LOGS.aldrete.latest as (r: LogRow) => boolean);
  return (
    <PrintSheet onDone={onDone}>
      <IntraHeader title={title} encounter={encounter} />
      {INTRA_LOGS.filter(shows).map((key) => <IntraLog key={key} encounterUuid={encounter.uuid} logKey={key} />)}
      {/* The practice's cart at print time — the same list the tab shows, not a per-encounter record. */}
      {shows('med-inventory') && (
        <Section title="Medication inventory" count={meds.length} pending={cart.isPending}>
          {cart.isError ? <Typography sx={{ ...empty, px: 0 }}>The cart could not be read for the printout — print again.</Typography> : (
            <Rows
              emptyText="No medication in the cart"
              rows={meds as unknown as LogRow[]}
              columns={[
                { id: 'name', label: 'Medication Name', render: (m) => String(m.name) },
                { id: 'strength', label: 'Strength', render: (m) => (m.strength == null ? '—' : String(Number(m.strength))) },
                { id: 'unit', label: 'Unit', render: (m) => String(m.unit || '—') },
                { id: 'category', label: 'Category', render: (m) => (m.category ? medicationCategoryLabel(String(m.category)) : '—') },
              ]}
            />
          )}
        </Section>
      )}
      {shows('to-recovery') && (
        <Section title="Patient discharge status" pending={recovery.isPending || aldrete.isPending}>
          <Typography component="h3" sx={{ fontSize: 13, fontWeight: 500, mb: 0.5 }}>Discharge criteria checklist</Typography>
          <Box component="ul" sx={{ m: 0, mb: 1.25, pl: 2.5, fontSize: 11.5, lineHeight: 1.7 }}>
            {criteria.map((c) => <li key={c.value}>{c.label}</li>)}
          </Box>
          <Box sx={{ display: 'flex', flexWrap: 'wrap', columnGap: 2.5, rowGap: 0.5, fontSize: 11.5 }}>
            <span><Box component="span" sx={{ color: palette.text.secondary }}>Latest Aldrete score:</Box> {latest ? `${String(latest.total)}/10` : 'Not yet assessed'}</span>
            <span><Box component="span" sx={{ color: palette.text.secondary }}>Ready to discharge from procedure room:</Box> {ready ? 'Yes' : 'No'}</span>
            {doc?.status === 'signed' && (
              <span><Box component="span" sx={{ color: palette.text.secondary }}>Signed:</Box> {doc.signed_name}{doc.signer_role ? `, ${doc.signer_role}` : ''} · {formatSignedAt(doc.signed_at)}</span>
            )}
          </Box>
        </Section>
      )}
    </PrintSheet>
  );
}
