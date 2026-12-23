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
import { BLANK, DIAGNOSIS_STATUS_TONE } from '../../constants/patient-chart-constants';
import { useChartPage } from '../../hooks/use-chart-page';
import { usePatientDiagnoses } from '../../hooks/use-patient-diagnoses';
import type { ChartPatient, DiagnosisRow } from '../../types';
import PatientToneChip from '../patient-add-components/patient-tone-chip';
import { Clip, ModuleFrame } from './chart-primitives';
import DiagnosisFormDialog from './diagnosis-form-dialog';
import { diagnosisLabel, type DiagnosisFormValues } from './diagnosis-form-schema';
import { HistoryViewDialog } from './history-form-dialogs';
import { chartTableSx } from './patient-chart-styles';

const STATUS_FILTER_ITEMS = [{ value: '', label: 'All Status' }, ...Object.keys(DIAGNOSIS_STATUS_TONE).map((value) => ({ value, label: value }))];

const orDate = (iso: string) => (iso ? formatDate(iso) : BLANK);
const statusChip = (row: DiagnosisRow) => <PatientToneChip label={row.status} tone={DIAGNOSIS_STATUS_TONE[row.status] ?? 'neutral'} />;

type Pending = { kind: 'add' } | { kind: 'view' | 'edit' | 'delete'; row: DiagnosisRow } | null;

/**
 * Diagnoses: the chart's ICD-10 problem list, filterable by status. Entries
 * made here carry no appointment — only an encounter sends one.
 */
export default function DiagnosesModule({ patient }: { patient: ChartPatient }) {
  const gate = useItemGate();
  const [status, setStatus] = useState('');
  const [pending, setPending] = useState<Pending>(null);
  const { showSuccess, showError, snackbar } = useSnackbar();
  const paging = useChartPage(status);
  const { rows, count, isLoading, create, update, remove, isSaving } = usePatientDiagnoses(patient.uuid, status, paging.params);

  const columns: DataTableColumn<DiagnosisRow>[] = [
    { id: 'diagnosis', label: 'Diagnosis', render: (row) => <Clip text={diagnosisLabel(row)} maxWidth={320} /> },
    { id: 'type', label: 'Type', render: (row) => row.type },
    { id: 'onset', label: 'Onset Date', render: (row) => orDate(row.onsetDate) },
    { id: 'resolve', label: 'Resolve Date', render: (row) => orDate(row.resolveDate) },
    { id: 'recorded', label: 'Recorded Date', render: (row) => orDate(row.recordedDate) },
    { id: 'status', label: 'Status', render: statusChip },
    { id: 'note', label: 'Note', render: (row) => (row.note ? <Clip text={row.note} maxWidth={240} /> : BLANK) },
    {
      id: 'actions',
      label: '',
      width: ACTIONS_COLUMN_WIDTH,
      align: 'center',
      render: (row) => (
        <ActionMenu
          ariaLabel="Diagnosis actions"
          items={[
            { label: 'View', icon: <VisibilityOutlinedIcon />, onClick: () => setPending({ kind: 'view', row }) },
            gate({ label: 'Edit', icon: <EditOutlinedIcon />, disabled: patient.locked, onClick: () => setPending({ kind: 'edit', row }) }, 'chart.edit_diagnoses'),
            gate({ label: 'Delete', icon: <DeleteOutlineIcon />, color: palette.negative.main, disabled: patient.locked, onClick: () => setPending({ kind: 'delete', row }) }, 'chart.edit_diagnoses'),
          ]}
        />
      ),
    },
  ];

  const save = (values: DiagnosisFormValues) => {
    const editing = pending?.kind === 'edit' ? pending.row : null;
    const body = {
      icd: values.icdUuid,
      diagnosis_type: values.type,
      status: values.status,
      onset_date: values.onsetDate,
      resolve_date: values.resolveDate || null,
      note: values.note,
    };
    return (editing ? update(editing.uuid, body) : create({ ...body, appointment: null })).then(() => {
      showSuccess(editing ? 'Diagnosis updated successfully.' : 'Diagnosis added successfully.');
      setPending(null);
    });
  };

  const removeRow = () => {
    if (pending?.kind !== 'delete') return;
    remove(pending.row.uuid)
      .then(() => {
        showSuccess('Diagnosis deleted successfully.');
        setPending(null);
      })
      .catch((error) => showError(describeApiError(error, 'Could not delete the diagnosis.')));
  };

  return (
    <ModuleFrame
      title="Diagnoses"
      fillRow
      actions={
        <>
          <Box sx={{ width: 160 }}>
            <CustomSelect
              name="diagnosisStatus"
              ariaLabel="Filter by status"
              placeholder="Select"
              value={status}
              items={STATUS_FILTER_ITEMS}
              enableDeselect={false}
              onChange={(event) => setStatus(event.target.value)}
            />
          </Box>
          <PermissionGate permission="chart.edit_diagnoses">
            <CustomButton size="sm" icon={<AddIcon sx={{ fontSize: 16 }} />} disabled={patient.locked} onClick={() => setPending({ kind: 'add' })}>
              Add Diagnosis
            </CustomButton>
          </PermissionGate>
        </>
      }
    >
      <Box sx={chartTableSx}>
        <DataTable<DiagnosisRow>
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
        <DiagnosisFormDialog initial={pending.kind === 'edit' ? pending.row : undefined} saving={isSaving} onCancel={() => setPending(null)} onSave={save} />
      )}

      {pending?.kind === 'view' && (
        <HistoryViewDialog
          title="Diagnosis Details"
          onClose={() => setPending(null)}
          fields={[
            { label: 'Diagnosis', value: diagnosisLabel(pending.row), wide: true },
            { label: 'Type', value: pending.row.type },
            { label: 'Status', value: statusChip(pending.row) },
            { label: 'Onset Date', value: orDate(pending.row.onsetDate) },
            { label: 'Resolve Date', value: orDate(pending.row.resolveDate) },
            { label: 'Recorded Date', value: orDate(pending.row.recordedDate) },
            { label: 'Note', value: pending.row.note, wide: true },
          ]}
        />
      )}

      <ConfirmationPopUp
        open={pending?.kind === 'delete'}
        destructive
        title="Delete Diagnosis?"
        confirmLabel="Delete"
        message="Are you sure you want to delete this diagnosis? This action cannot be undone."
        onClose={() => setPending(null)}
        loading={isSaving}
        onConfirm={removeRow}
      />
      {snackbar}
    </ModuleFrame>
  );
}
