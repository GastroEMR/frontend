import { useState } from 'react';
import { Box, Typography } from '@mui/material';
import { CustomSearchFilter, DataTable, Paginator, PillTabs, type DataTableColumn, type PillTabOption } from '../../../../components/common';
import { formatDate, formatDateTime } from '../../../../lib/formatters';
import { palette } from '../../../../theme/palette';
import { BLANK } from '../../constants/patient-chart-constants';
import { useChartPage } from '../../hooks/use-chart-page';
import {
  ACTIVE_MEDICATIONS,
  PAST_MEDICATIONS,
  PROCEDURE_MEDICATIONS,
  type ActiveMedication,
  type PastMedication,
  type ProcedureMedication,
} from '../../data/patient-medications';
import PatientToneChip from '../patient-add-components/patient-tone-chip';
import { Clip, ModuleFrame } from './chart-primitives';
import { chartTableSx } from './patient-chart-styles';

type MedicationTab = 'active' | 'past' | 'procedure';

const TABS: PillTabOption<MedicationTab>[] = [
  { value: 'active', label: 'Active' },
  { value: 'past', label: 'Past' },
  { value: 'procedure', label: 'During Procedure' },
];

const or = (value: string) => value || BLANK;
const orDate = (iso: string) => (iso ? formatDate(iso) : BLANK);

/** Drug name in the brand colour over a muted second line (the Dx, or the procedure). */
function MedicationName({ name, sub }: { name: string; sub?: string }) {
  return (
    <>
      <Typography sx={{ fontSize: 14, fontWeight: 600, color: palette.primary.main }}>{name}</Typography>
      {sub && (
        <Typography component="div" sx={{ fontSize: 12, color: palette.text.secondary }}>
          <Clip text={sub} maxWidth={260} />
        </Typography>
      )}
    </>
  );
}

const ACTIVE_COLUMNS: DataTableColumn<ActiveMedication>[] = [
  { id: 'name', label: 'Medication', width: '26%', render: (m) => <MedicationName name={m.name} sub={m.dx && `Dx1: ${m.dx}`} /> },
  { id: 'quantity', label: 'Quantity', render: (m) => or(m.quantity) },
  { id: 'unit', label: 'Dosage Unit', render: (m) => or(m.unit) },
  { id: 'frequency', label: 'Frequency', render: (m) => <Clip text={m.frequency} maxWidth={220} /> },
  { id: 'lot', label: 'Lot', render: (m) => or(m.lot) },
  { id: 'start', label: 'Start Date', render: (m) => orDate(m.startDate) },
  { id: 'end', label: 'End Date', render: (m) => orDate(m.endDate) },
  { id: 'prescriber', label: 'Prescriber', render: (m) => or(m.prescriber) },
];

const PAST_COLUMNS: DataTableColumn<PastMedication>[] = [
  { id: 'name', label: 'Medication', width: '24%', render: (m) => <MedicationName name={m.name} sub={m.dx && `Dx1: ${m.dx}`} /> },
  { id: 'quantity', label: 'Quantity', render: (m) => or(m.quantity) },
  { id: 'unit', label: 'Dosage Unit', render: (m) => or(m.unit) },
  { id: 'frequency', label: 'Frequency', render: (m) => <Clip text={m.frequency} maxWidth={220} /> },
  { id: 'start', label: 'Start Date', render: (m) => orDate(m.startDate) },
  { id: 'end', label: 'End Date', render: (m) => orDate(m.endDate) },
  { id: 'prescriber', label: 'Prescriber', render: (m) => or(m.prescriber) },
  {
    id: 'status',
    label: 'Status',
    render: (m) => <PatientToneChip label={m.status} tone={m.status === 'Discontinued' ? 'negative' : 'neutral'} />,
  },
];

const PROCEDURE_COLUMNS: DataTableColumn<ProcedureMedication>[] = [
  { id: 'name', label: 'Medication', width: '22%', render: (m) => <MedicationName name={m.name} sub={m.procedure} /> },
  { id: 'dose', label: 'Dose', render: (m) => m.dose },
  { id: 'route', label: 'Route', render: (m) => m.route },
  { id: 'type', label: 'Type', render: (m) => <PatientToneChip label={m.type} tone="neutral" /> },
  { id: 'given', label: 'Given', render: (m) => formatDateTime(m.givenAt) },
  { id: 'location', label: 'Location', render: (m) => m.location },
  { id: 'by', label: 'Administered By', render: (m) => m.administeredBy },
];

/** Case-insensitive match on any of a row's text fields. */
const matches = (query: string, ...fields: string[]) =>
  !query || fields.some((field) => field.toLowerCase().includes(query.toLowerCase()));

/**
 * Medication: what the patient takes now, what they stopped, and what was given
 * during a procedure. UI only — rows are fixtures until a medication API exists.
 */
export default function MedicationModule() {
  const [tab, setTab] = useState<MedicationTab>('active');
  const [search, setSearch] = useState('');
  const query = search.trim();

  // Fixtures, so filtered and paged here; the API will do both once it exists.
  const paging = useChartPage(`${tab}|${query}`);
  const rows = {
    active: ACTIVE_MEDICATIONS.filter((m) => matches(query, m.name, m.dx, m.prescriber)),
    past: PAST_MEDICATIONS.filter((m) => matches(query, m.name, m.dx, m.prescriber, m.status)),
    procedure: PROCEDURE_MEDICATIONS.filter((m) => matches(query, m.name, m.procedure, m.type, m.administeredBy)),
  }[tab];
  const start = paging.page * paging.rowsPerPage;
  const pageOf = <T,>(list: T[]) => list.slice(start, start + paging.rowsPerPage);

  const shared = {
    fillHeight: true,
    minWidth: 960,
    emptyMessage: 'No Record Found.',
    footer: (
      <Paginator
        page={paging.page}
        totalPages={Math.ceil(rows.length / paging.rowsPerPage)}
        totalRecord={rows.length}
        defaultSize={paging.rowsPerPage}
        onPageChange={paging.handlePageChange}
        onRecordsPerPageChange={paging.handleRowsPerPageChange}
      />
    ),
  };

  const table =
    tab === 'active' ? (
      <DataTable<ActiveMedication> {...shared} columns={ACTIVE_COLUMNS} rows={pageOf(rows as ActiveMedication[])} getRowKey={(m) => m.id} />
    ) : tab === 'past' ? (
      <DataTable<PastMedication> {...shared} columns={PAST_COLUMNS} rows={pageOf(rows as PastMedication[])} getRowKey={(m) => m.id} />
    ) : (
      <DataTable<ProcedureMedication> {...shared} columns={PROCEDURE_COLUMNS} rows={pageOf(rows as ProcedureMedication[])} getRowKey={(m) => m.id} />
    );

  return (
    <ModuleFrame
      title="Medication"
      hideTitle
      tabs={
        <>
          <PillTabs value={tab} options={TABS} onChange={setTab} ariaLabel="Medication tabs" variant="track" />
          {/* In the head row itself, not `actions`, so on a phone it can take the full width. */}
          <Box sx={{ ml: { sm: 'auto' }, width: { xs: '100%', sm: '16rem' } }} data-no-print>
            <CustomSearchFilter textData={{ placeholder: 'Search' }} onSearch={setSearch} hasStartSearchIcon width="100%" />
          </Box>
        </>
      }
    >
      <Box sx={chartTableSx}>{table}</Box>
    </ModuleFrame>
  );
}
