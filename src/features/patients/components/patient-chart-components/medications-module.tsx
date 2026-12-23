import { useState } from 'react';
import { Box, Typography } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import {
  ACTIONS_COLUMN_WIDTH, ConfirmationPopUp, CustomButton, CustomSearchFilter, DataTable, Paginator, PillTabs,
  type DataTableColumn,
} from '../../../../components/common';
import { ActionMenu } from '../../../../components/common/action-menu';
import { useSnackbar } from '../../../../hooks/use-snackbar';
import { describeApiError } from '../../../../lib/api-error';
import { palette } from '../../../../theme/palette';
import PermissionGate from '../../../auth/components/permission-gate';
import { useItemGate } from '../../../auth/hooks/use-permissions';
import { useDebouncedValue } from '../../../../hooks/use-debounced-value';
import { formatDate, formatTime } from '../../../../lib/formatters';
import { medRouteLabel } from '../../../encounters';
import { BLANK, MEDICATION_TABS, type MedicationTab } from '../../constants/patient-chart-constants';
import { useChartMedications } from '../../hooks/use-chart-medications';
import { useChartPage } from '../../hooks/use-chart-page';
import { usePatientMedications } from '../../hooks/use-patient-medications';
import type { ChartPatient, MedicationRow } from '../../types';
import PatientToneChip from '../patient-add-components/patient-tone-chip';
import { Clip, ModuleFrame } from './chart-primitives';
import MedicationFormDialog from './medication-form-dialog';
import type { MedicationFormValues } from './medication-form-schema';
import { orderSearchSx } from './orders-module-styles';
import { chartTableSx, medNameSx, subLineSx } from './patient-chart-styles';

const orBlank = (value: string) => value || BLANK;

/** A reversal agent is the row a reader scans for; otherwise the drug's inventory category. */
const typeChip = (row: MedicationRow) => {
  if (row.isReversal) return <PatientToneChip label="Reversal" tone="warning" />;
  return row.category ? <PatientToneChip label={row.category} tone="neutral" /> : BLANK;
};

const columns: DataTableColumn<MedicationRow>[] = [
  {
    id: 'name',
    label: 'Medication',
    render: (row) => (
      <Box>
        <Typography component="span" sx={medNameSx}>
          <Clip text={row.name} maxWidth={240} />
        </Typography>
        <Typography component="span" sx={subLineSx}>
          <Clip text={row.procedure} maxWidth={240} />
        </Typography>
      </Box>
    ),
  },
  { id: 'dose', label: 'Dose', render: (row) => orBlank(row.dose) },
  { id: 'route', label: 'Route', render: (row) => medRouteLabel(row.route) },
  { id: 'type', label: 'Type', render: typeChip },
  // A current (triage) medication has a visit date but no time given.
  { id: 'given', label: 'Given', render: (row) => [formatDate(row.givenOn), row.givenAt && formatTime(row.givenAt)].filter(Boolean).join(' · ') },
  { id: 'location', label: 'Location', render: (row) => orBlank(row.location) },
  { id: 'givenBy', label: 'Administered By', render: (row) => orBlank(row.givenBy) },
];

type Pending = { kind: 'add' } | { kind: 'edit' | 'delete'; row: MedicationRow } | null;

/**
 * Medication. Active is the Clinical card's list — the current triage
 * medications plus open procedures' and infusions' doses; During Procedure is
 * every procedure's meds-given log, Past the closed ones. Only the medications typed on the chart
 * itself (`chart.edit_medications`) can be added, edited or removed here; the rest are written in
 * triage, the visit note and the procedure's log.
 */
export default function MedicationsModule({ patient }: { patient: ChartPatient }) {
  const [tab, setTab] = useState<MedicationTab>('active');
  const [search, setSearch] = useState('');
  const term = useDebouncedValue(search.trim(), 300);
  const paging = useChartPage(`${tab}|${term}`);
  const { rows, count, isLoading } = usePatientMedications(patient.uuid, tab, term, paging.params);
  const gate = useItemGate();
  const [pending, setPending] = useState<Pending>(null);
  const { showSuccess, showError, snackbar } = useSnackbar();
  const { create, update, remove, isSaving } = useChartMedications(patient.uuid);

  const save = (values: MedicationFormValues) => {
    const editing = pending?.kind === 'edit' ? pending.row : null;
    return (editing ? update(editing.uuid, values) : create(values)).then(() => {
      showSuccess(editing ? 'Medication updated successfully.' : 'Medication added successfully.');
      setPending(null);
    });
  };

  const removeRow = () => {
    if (pending?.kind !== 'delete') return;
    remove(pending.row.uuid)
      .then(() => {
        showSuccess('Medication deleted successfully.');
        setPending(null);
      })
      .catch((error) => showError(describeApiError(error, 'Could not delete the medication.')));
  };

  const tableColumns: DataTableColumn<MedicationRow>[] = [
    ...columns,
    {
      id: 'actions',
      label: 'Action',
      width: ACTIONS_COLUMN_WIDTH,
      align: 'center',
      render: (row) =>
        row.isChartEntry ? (
          <ActionMenu
            ariaLabel="Medication actions"
            items={[
              gate({ label: 'Edit', icon: <EditOutlinedIcon />, disabled: patient.locked, onClick: () => setPending({ kind: 'edit', row }) }, 'chart.edit_medications'),
              gate({ label: 'Delete', icon: <DeleteOutlineIcon />, color: palette.negative.main, disabled: patient.locked, onClick: () => setPending({ kind: 'delete', row }) }, 'chart.edit_medications'),
            ]}
          />
        ) : null,
    },
  ];

  return (
    <ModuleFrame
      title="Medication"
      hideTitle
      fillRow
      tabs={<PillTabs value={tab} options={MEDICATION_TABS} onChange={setTab} ariaLabel="Medication view" variant="track" />}
      actions={
        <>
        {/* Doubled class so the search keeps its own full row over fillRow's equal-share rule. */}
        <Box sx={[orderSearchSx, { '&&': { flex: { xs: '1 0 100%', sm: 'none' } } }]}>
          {/* The column labels each tab's search matches: Active reads the name only, the procedure logs also "given by". */}
          <CustomSearchFilter
            textData={{ placeholder: tab === 'active' ? 'Search by Medication' : 'Search by Medication or Administered By' }}
            onSearch={setSearch}
            hasStartSearchIcon
            width="100%"
          />
        </Box>
        {tab === 'active' && (
          <PermissionGate permission="chart.edit_medications">
            <CustomButton size="sm" icon={<AddIcon sx={{ fontSize: 16 }} />} disabled={patient.locked} onClick={() => setPending({ kind: 'add' })}>
              Add Medication
            </CustomButton>
          </PermissionGate>
        )}
        </>
      }
    >
      <Box sx={chartTableSx}>
        <DataTable<MedicationRow>
          fillHeight
          columns={tableColumns}
          rows={rows}
          getRowKey={(row) => row.uuid}
          loading={isLoading}
          searched={term !== ''}
          minWidth={900}
          footer={
            <Paginator
              page={paging.page}
              totalPages={Math.ceil(count / paging.rowsPerPage)}
              totalRecord={count}
              defaultSize={paging.rowsPerPage}
              onPageChange={paging.handlePageChange}
              onRecordsPerPageChange={paging.handleRowsPerPageChange}
            />
          }
        />
      </Box>

      {(pending?.kind === 'add' || pending?.kind === 'edit') && (
        <MedicationFormDialog initial={pending.kind === 'edit' ? pending.row : undefined} saving={isSaving} onCancel={() => setPending(null)} onSave={save} />
      )}

      <ConfirmationPopUp
        open={pending?.kind === 'delete'}
        destructive
        title="Delete Medication?"
        confirmLabel="Delete"
        message="Are you sure you want to delete this medication? This action cannot be undone."
        onClose={() => setPending(null)}
        loading={isSaving}
        onConfirm={removeRow}
      />
      {snackbar}
    </ModuleFrame>
  );
}
