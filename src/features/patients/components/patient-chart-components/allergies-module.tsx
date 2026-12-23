import { useState } from 'react';
import { Box } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import VisibilityOutlinedIcon from '@mui/icons-material/VisibilityOutlined';
import { ACTIONS_COLUMN_WIDTH, ConfirmationPopUp, CustomButton, CustomSelect, DataTable, Paginator, type DataTableColumn } from '../../../../components/common';
import { ActionMenu } from '../../../../components/common/action-menu';
import { useSnackbar } from '../../../../hooks/use-snackbar';
import { describeApiError } from '../../../../lib/api-error';
import { formatDate } from '../../../../lib/formatters';
import { palette } from '../../../../theme/palette';
import { useItemGate } from '../../../auth/hooks/use-permissions';
import PermissionGate from '../../../auth/components/permission-gate';
import { ALLERGY_SEVERITY_TONE, ALLERGY_STATUS_TONE, BLANK } from '../../constants/patient-chart-constants';
import { useChartPage } from '../../hooks/use-chart-page';
import { usePatientAllergies } from '../../hooks/use-patient-allergies';
import type { AllergyRow, ChartPatient } from '../../types';
import PatientToneChip from '../patient-add-components/patient-tone-chip';
import AllergyFormDialog from './allergy-form-dialog';
import type { AllergyFormValues } from './allergy-form-schema';
import { Clip, ModuleFrame } from './chart-primitives';
import { HistoryViewDialog } from './history-form-dialogs';
import { chartTableSx } from './patient-chart-styles';

const STATUS_FILTER_ITEMS = [{ value: '', label: 'All Status' }, ...Object.keys(ALLERGY_STATUS_TONE).map((value) => ({ value, label: value }))];

const orDate = (iso: string) => (iso ? formatDate(iso) : BLANK);
const severityChip = (row: AllergyRow) => <PatientToneChip label={row.severity} tone={ALLERGY_SEVERITY_TONE[row.severity] ?? 'neutral'} />;
const statusChip = (row: AllergyRow) => <PatientToneChip label={row.status} tone={ALLERGY_STATUS_TONE[row.status] ?? 'neutral'} />;

type Pending = { kind: 'add' } | { kind: 'view' | 'edit' | 'delete'; row: AllergyRow } | null;

/**
 * Allergies: what the patient reacts to, filterable by status. Entries made
 * here carry no appointment — only an encounter sends one.
 */
export default function AllergiesModule({ patient }: { patient: ChartPatient }) {
  const gate = useItemGate();
  const [status, setStatus] = useState('');
  const [pending, setPending] = useState<Pending>(null);
  const { showSuccess, showError, snackbar } = useSnackbar();
  const paging = useChartPage(status);
  const { rows, count, isLoading, create, update, remove, isSaving } = usePatientAllergies(patient.uuid, status, paging.params);

  const columns: DataTableColumn<AllergyRow>[] = [
    { id: 'allergen', label: 'Allergies', render: (row) => <Clip text={row.allergen} maxWidth={240} /> },
    { id: 'type', label: 'Type', render: (row) => row.type },
    { id: 'severity', label: 'Severity', render: severityChip },
    { id: 'reaction', label: 'Reaction', render: (row) => (row.reaction ? <Clip text={row.reaction} maxWidth={200} /> : BLANK) },
    { id: 'onset', label: 'Onset Date', render: (row) => orDate(row.onsetDate) },
    { id: 'recorded', label: 'Recorded Date', render: (row) => orDate(row.recordedDate) },
    { id: 'status', label: 'Status', render: statusChip },
    {
      id: 'actions',
      label: 'Action',
      width: ACTIONS_COLUMN_WIDTH,
      align: 'center',
      render: (row) => (
        <ActionMenu
          ariaLabel="Allergy actions"
          items={[
            { label: 'View', icon: <VisibilityOutlinedIcon />, onClick: () => setPending({ kind: 'view', row }) },
            gate({ label: 'Edit', icon: <EditOutlinedIcon />, disabled: patient.locked, onClick: () => setPending({ kind: 'edit', row }) }, 'chart.edit_allergies'),
            gate({ label: 'Delete', icon: <DeleteOutlineIcon />, color: palette.negative.main, disabled: patient.locked, onClick: () => setPending({ kind: 'delete', row }) }, 'chart.edit_allergies'),
          ]}
        />
      ),
    },
  ];

  const save = (values: AllergyFormValues) => {
    const editing = pending?.kind === 'edit' ? pending.row : null;
    const body = {
      allergen: values.allergen,
      allergy_type: values.type,
      severity: values.severity,
      reaction: values.reaction,
      status: values.status,
      onset_date: values.onsetDate || null,
      note: values.note,
    };
    return (editing ? update(editing.uuid, body) : create({ ...body, appointment: null })).then(() => {
      showSuccess(editing ? 'Allergy updated successfully.' : 'Allergy added successfully.');
      setPending(null);
    });
  };

  const removeRow = () => {
    if (pending?.kind !== 'delete') return;
    remove(pending.row.uuid)
      .then(() => {
        showSuccess('Allergy deleted successfully.');
        setPending(null);
      })
      .catch((error) => showError(describeApiError(error, 'Could not delete the allergy.')));
  };

  return (
    <ModuleFrame
      title="Allergies"
      fillRow
      actions={
        <>
          <Box sx={{ width: 160 }}>
            <CustomSelect
              name="allergyStatus"
              ariaLabel="Filter by status"
              placeholder="Select"
              value={status}
              items={STATUS_FILTER_ITEMS}
              enableDeselect={false}
              onChange={(event) => setStatus(event.target.value)}
            />
          </Box>
          <PermissionGate permission="chart.edit_allergies">
            <CustomButton size="sm" icon={<AddIcon sx={{ fontSize: 16 }} />} disabled={patient.locked} onClick={() => setPending({ kind: 'add' })}>
              Add Allergy
            </CustomButton>
          </PermissionGate>
        </>
      }
    >
      <Box sx={chartTableSx}>
        <DataTable<AllergyRow>
          fillHeight
          columns={columns}
          rows={rows}
          getRowKey={(row) => row.uuid}
          loading={isLoading}
          filtered={status !== ''}
          minWidth={960}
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
        <AllergyFormDialog born={patient.born} initial={pending.kind === 'edit' ? pending.row : undefined} saving={isSaving} onCancel={() => setPending(null)} onSave={save} />
      )}

      {pending?.kind === 'view' && (
        <HistoryViewDialog
          title="Allergy Details"
          onClose={() => setPending(null)}
          fields={[
            { label: 'Allergy', value: pending.row.allergen, wide: true },
            { label: 'Type', value: pending.row.type },
            { label: 'Severity', value: severityChip(pending.row) },
            { label: 'Reaction', value: pending.row.reaction || BLANK },
            { label: 'Status', value: statusChip(pending.row) },
            { label: 'Onset Date', value: orDate(pending.row.onsetDate) },
            { label: 'Recorded Date', value: orDate(pending.row.recordedDate) },
            { label: 'Note', value: pending.row.note, wide: true },
          ]}
        />
      )}

      <ConfirmationPopUp
        open={pending?.kind === 'delete'}
        destructive
        title="Delete Allergy?"
        confirmLabel="Delete"
        message="Are you sure you want to delete this allergy? This action cannot be undone."
        onClose={() => setPending(null)}
        loading={isSaving}
        onConfirm={removeRow}
      />
      {snackbar}
    </ModuleFrame>
  );
}
