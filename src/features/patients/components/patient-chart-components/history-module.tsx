import { useState, type ReactNode } from 'react';
import { Box } from '@mui/material';
import { useNavigate, useParams } from 'react-router-dom';
import AddIcon from '@mui/icons-material/Add';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import VisibilityOutlinedIcon from '@mui/icons-material/VisibilityOutlined';
import { ACTIONS_COLUMN_WIDTH, ConfirmationPopUp, CustomButton, CustomSelect, DataTable, Paginator, PillTabs, type DataTableColumn } from '../../../../components/common';
import { ActionMenu, type ActionMenuItem } from '../../../../components/common/action-menu';
import { useSnackbar } from '../../../../hooks/use-snackbar';
import { describeApiError } from '../../../../lib/api-error';
import { formatDate } from '../../../../lib/formatters';
import { palette } from '../../../../theme/palette';
import { useItemGate } from '../../../auth/hooks/use-permissions';
import PermissionGate from '../../../auth/components/permission-gate';
import { BLANK, CONDITION_STATUS_TONE, HISTORY_TABS, toItems, type ConditionStatus, type HistoryTab } from '../../constants/patient-chart-constants';
import { useChartPage } from '../../hooks/use-chart-page';
import { usePatientMedicalHistory, usePatientSocialHistory, usePatientSurgicalHistory } from '../../hooks/use-patient-history';
import type { ChartPatient, MedicalHistoryRow, SocialHistoryRow, SurgicalHistoryRow } from '../../types';
import PatientToneChip from '../patient-add-components/patient-tone-chip';
import { Clip, ModuleFrame } from './chart-primitives';
import { medicalBody, socialBody, surgicalBody } from './history-bodies';
import { HistoryViewDialog, MedicalHistoryDialog, SocialHistoryDialog, SurgicalHistoryDialog } from './history-form-dialogs';
import type { MedicalHistoryValues, SocialHistoryValues, SurgicalHistoryValues } from './history-form-schemas';
import { chartTableSx } from './patient-chart-styles';

const HEAD_ACTION: Record<HistoryTab, string> = { medical: 'Add Condition', surgical: 'Add Procedure', social: 'Record Answer' };
const TAB_IDS = new Set<string>(HISTORY_TABS.map((tab) => tab.value));

const or = (value: string, maxWidth?: number) => (value ? <Clip text={value} maxWidth={maxWidth} /> : BLANK);
const orDate = (iso: string) => (iso ? formatDate(iso) : BLANK);

type Pending<T> = { kind: 'add' } | { kind: 'view' | 'edit' | 'delete'; row: T } | null;

/**
 * History: past medical, surgical and social history, one tab each. The tab
 * lives in the URL (`/patients/<uuid>/history/social`) so each is linkable.
 * Entries made here carry no appointment — only an encounter sends one.
 */
export default function HistoryModule({ patient }: { patient: ChartPatient }) {
  const gate = useItemGate();
  const navigate = useNavigate();
  const param = useParams<{ tab: string }>().tab ?? '';
  const tab: HistoryTab = TAB_IDS.has(param) ? (param as HistoryTab) : 'medical';
  const { showSuccess, showError, snackbar } = useSnackbar();

  const [medicalStatus, setMedicalStatus] = useState<ConditionStatus | ''>('');
  const medicalPaging = useChartPage(medicalStatus);
  const surgicalPaging = useChartPage();
  const socialPaging = useChartPage();
  const medical = usePatientMedicalHistory(patient.uuid, { ...medicalPaging.params, status: medicalStatus || undefined });
  const surgical = usePatientSurgicalHistory(patient.uuid, surgicalPaging.params);
  const social = usePatientSocialHistory(patient.uuid, socialPaging.params);

  const [medicalPending, setMedicalPending] = useState<Pending<MedicalHistoryRow>>(null);
  const [surgicalPending, setSurgicalPending] = useState<Pending<SurgicalHistoryRow>>(null);
  const [socialPending, setSocialPending] = useState<Pending<SocialHistoryRow>>(null);
  const closeAll = () => {
    setMedicalPending(null);
    setSurgicalPending(null);
    setSocialPending(null);
  };

  const openHeadAction = () => {
    if (tab === 'medical') setMedicalPending({ kind: 'add' });
    else if (tab === 'surgical') setSurgicalPending({ kind: 'add' });
    else setSocialPending({ kind: 'add' });
  };

  const menu = <T,>(row: T, setPending: (next: Pending<T>) => void) => {
    const items: ActionMenuItem[] = [
      { label: 'View', icon: <VisibilityOutlinedIcon />, onClick: () => setPending({ kind: 'view', row }) },
      gate({ label: 'Edit', icon: <EditOutlinedIcon />, disabled: patient.locked, onClick: () => setPending({ kind: 'edit', row }) }, 'chart.edit_history'),
      gate({ label: 'Delete', icon: <DeleteOutlineIcon />, color: palette.negative.main, disabled: patient.locked, onClick: () => setPending({ kind: 'delete', row }) }, 'chart.edit_history'),
    ];
    return <ActionMenu ariaLabel="History actions" items={items} />;
  };
  const actionsColumn = <T,>(render: (row: T) => ReactNode): DataTableColumn<T> => ({ id: 'actions', label: 'Actions', width: ACTIONS_COLUMN_WIDTH, align: 'center', render });

  const medicalColumns: DataTableColumn<MedicalHistoryRow>[] = [
    { id: 'condition', label: 'Condition', render: (row) => or(row.condition, 260) },
    { id: 'status', label: 'Status', render: (row) => <PatientToneChip label={row.status} tone={CONDITION_STATUS_TONE[row.status] ?? 'neutral'} /> },
    { id: 'onset', label: 'Onset Date', render: (row) => orDate(row.onsetDate) },
    { id: 'resolved', label: 'Resolved Date', render: (row) => orDate(row.resolvedDate) },
    { id: 'recorded', label: 'Recorded Date', render: (row) => orDate(row.recordedDate) },
    { id: 'by', label: 'Recorded By', render: (row) => or(row.recordedBy, 160) },
    { id: 'note', label: 'Note', render: (row) => or(row.note, 280) },
    actionsColumn((row) => menu(row, setMedicalPending)),
  ];

  const surgicalColumns: DataTableColumn<SurgicalHistoryRow>[] = [
    { id: 'procedure', label: 'Procedure', render: (row) => or(row.procedure, 260) },
    { id: 'date', label: 'Date', render: (row) => orDate(row.date) },
    { id: 'surgeon', label: 'Surgeon', render: (row) => or(row.surgeon, 160) },
    { id: 'facility', label: 'Facility', render: (row) => or(row.facility, 160) },
    { id: 'recorded', label: 'Recorded Date', render: (row) => orDate(row.recordedDate) },
    { id: 'by', label: 'Recorded By', render: (row) => or(row.recordedBy, 160) },
    { id: 'note', label: 'Note', render: (row) => or(row.note, 280) },
    actionsColumn((row) => menu(row, setSurgicalPending)),
  ];

  const socialColumns: DataTableColumn<SocialHistoryRow>[] = [
    { id: 'type', label: 'Problem Type', render: (row) => or(row.problemType) },
    { id: 'response', label: 'Response', render: (row) => or(row.response) },
    { id: 'quantity', label: 'Quantity', render: (row) => or(row.quantity, 240) },
    { id: 'detail', label: 'Detail', render: (row) => or(row.detail, 320) },
    { id: 'recorded', label: 'Recorded Date', render: (row) => orDate(row.recordedDate) },
    { id: 'by', label: 'Recorded By', render: (row) => or(row.recordedBy, 160) },
    actionsColumn((row) => menu(row, setSocialPending)),
  ];

  /** Toast and close on success; a rejection stays in the dialog, under its field. */
  const saved = (message: string) => () => {
    showSuccess(message);
    closeAll();
  };

  const saveMedical = (values: MedicalHistoryValues) => {
    const editing = medicalPending?.kind === 'edit' ? medicalPending.row : null;
    const body = medicalBody(values);
    return (editing ? medical.update(editing.uuid, body) : medical.create({ ...body, appointment: null })).then(
      saved(editing ? 'Condition updated successfully.' : 'Condition added successfully.'),
    );
  };

  const saveSurgical = (values: SurgicalHistoryValues) => {
    const editing = surgicalPending?.kind === 'edit' ? surgicalPending.row : null;
    const body = surgicalBody(values);
    return (editing ? surgical.update(editing.uuid, body) : surgical.create({ ...body, appointment: null })).then(
      saved(editing ? 'Procedure updated successfully.' : 'Procedure added successfully.'),
    );
  };

  const saveSocial = (values: SocialHistoryValues) => {
    const existing = socialPending?.kind === 'edit' ? socialPending.row.uuid : undefined;
    const body = socialBody(values);
    return (existing
      ? social.update(existing, body)
      : social.create({ ...body, problem_type: values.problemType, appointment: null })
    ).then(saved(existing ? 'Answer updated successfully.' : 'Answer recorded successfully.'));
  };

  const deleting =
    medicalPending?.kind === 'delete'
      ? { noun: 'Condition', run: () => medical.remove(medicalPending.row.uuid), saving: medical.isSaving }
      : surgicalPending?.kind === 'delete'
        ? { noun: 'Procedure', run: () => surgical.remove(surgicalPending.row.uuid), saving: surgical.isSaving }
        : socialPending?.kind === 'delete'
          ? { noun: 'Answer', run: () => social.remove(socialPending.row.uuid), saving: social.isSaving }
          : null;

  const confirmDelete = () => {
    if (!deleting) return;
    deleting
      .run()
      .then(saved(`${deleting.noun} deleted successfully.`))
      .catch((error) => showError(describeApiError(error, "We couldn't delete the record. Please try again.")));
  };

  const pager = (paging: ReturnType<typeof useChartPage>, count: number) => (
    <Paginator
      page={paging.page}
      totalPages={Math.ceil(count / paging.rowsPerPage)}
      totalRecord={count}
      defaultSize={paging.rowsPerPage}
      onPageChange={paging.handlePageChange}
      onRecordsPerPageChange={paging.handleRowsPerPageChange}
    />
  );

  return (
    <ModuleFrame
      title="History"
      hideTitle
      fillRow
      tabs={<PillTabs value={tab} options={HISTORY_TABS} onChange={(next) => navigate(`/patients/${patient.uuid}/history/${next}`)} ariaLabel="History tabs" variant="track" />}
      actions={
        <>
          {tab === 'medical' && (
            <Box sx={{ width: 160 }}>
              <CustomSelect
                name="medicalStatus"
                ariaLabel="Filter medical history by status"
                placeholder="Select"
                value={medicalStatus}
                items={[{ value: '', label: 'All Status' }, ...toItems(Object.keys(CONDITION_STATUS_TONE))]}
                enableDeselect={false}
                onChange={(event) => setMedicalStatus(event.target.value as ConditionStatus | '')}
              />
            </Box>
          )}
          <PermissionGate permission="chart.edit_history">
            <CustomButton size="sm" icon={<AddIcon sx={{ fontSize: 16 }} />} disabled={patient.locked} onClick={openHeadAction}>
              {HEAD_ACTION[tab]}
            </CustomButton>
          </PermissionGate>
        </>
      }
    >
      <Box sx={chartTableSx}>
        {tab === 'medical' && (
          <DataTable<MedicalHistoryRow>
            fillHeight
            columns={medicalColumns}
            rows={medical.rows}
            getRowKey={(row) => row.uuid}
            loading={medical.isLoading}
            minWidth={880}
            footer={pager(medicalPaging, medical.count)}
          />
        )}
        {tab === 'surgical' && (
          <DataTable<SurgicalHistoryRow>
            fillHeight
            columns={surgicalColumns}
            rows={surgical.rows}
            getRowKey={(row) => row.uuid}
            loading={surgical.isLoading}
            minWidth={880}
            footer={pager(surgicalPaging, surgical.count)}
          />
        )}
        {tab === 'social' && (
          <DataTable<SocialHistoryRow>
            fillHeight
            columns={socialColumns}
            rows={social.rows}
            getRowKey={(row) => row.uuid}
            loading={social.isLoading}
            minWidth={880}
            footer={pager(socialPaging, social.count)}
          />
        )}
      </Box>

      {(medicalPending?.kind === 'add' || medicalPending?.kind === 'edit') && (
        <MedicalHistoryDialog
          initial={medicalPending.kind === 'edit' ? medicalPending.row : undefined}
          born={patient.born}
          saving={medical.isSaving}
          onCancel={closeAll}
          onSave={saveMedical}
        />
      )}
      {(surgicalPending?.kind === 'add' || surgicalPending?.kind === 'edit') && (
        <SurgicalHistoryDialog
          initial={surgicalPending.kind === 'edit' ? surgicalPending.row : undefined}
          born={patient.born}
          saving={surgical.isSaving}
          onCancel={closeAll}
          onSave={saveSurgical}
        />
      )}
      {(socialPending?.kind === 'add' || socialPending?.kind === 'edit') && (
        <SocialHistoryDialog
          born={patient.born}
          initial={socialPending.kind === 'edit' ? socialPending.row : undefined}
          saving={social.isSaving}
          onCancel={closeAll}
          onSave={saveSocial}
        />
      )}

      {medicalPending?.kind === 'view' && (
        <HistoryViewDialog
          title="Condition Details"
          onClose={closeAll}
          fields={[
            { label: 'Condition', value: medicalPending.row.condition, wide: true },
            { label: 'Status', value: <PatientToneChip label={medicalPending.row.status} tone={CONDITION_STATUS_TONE[medicalPending.row.status] ?? 'neutral'} /> },
            { label: 'Onset Date', value: orDate(medicalPending.row.onsetDate) },
            { label: 'Resolved Date', value: orDate(medicalPending.row.resolvedDate) },
            { label: 'Recorded Date', value: orDate(medicalPending.row.recordedDate) },
            { label: 'Recorded By', value: medicalPending.row.recordedBy },
            { label: 'Note', value: medicalPending.row.note, wide: true },
          ]}
        />
      )}
      {surgicalPending?.kind === 'view' && (
        <HistoryViewDialog
          title="Procedure Details"
          onClose={closeAll}
          fields={[
            { label: 'Procedure', value: surgicalPending.row.procedure, wide: true },
            { label: 'Date', value: orDate(surgicalPending.row.date) },
            { label: 'Surgeon', value: surgicalPending.row.surgeon },
            { label: 'Facility', value: surgicalPending.row.facility },
            { label: 'Recorded Date', value: orDate(surgicalPending.row.recordedDate) },
            { label: 'Recorded By', value: surgicalPending.row.recordedBy },
            { label: 'Note', value: surgicalPending.row.note, wide: true },
          ]}
        />
      )}
      {socialPending?.kind === 'view' && (
        <HistoryViewDialog
          title="Social History Details"
          onClose={closeAll}
          fields={[
            { label: 'Problem Type', value: socialPending.row.problemType },
            { label: 'Response', value: socialPending.row.response },
            { label: 'Quantity', value: socialPending.row.quantity },
            { label: 'Recorded Date', value: orDate(socialPending.row.recordedDate) },
            { label: 'Recorded By', value: socialPending.row.recordedBy },
            { label: 'Detail', value: socialPending.row.detail, wide: true },
          ]}
        />
      )}

      <ConfirmationPopUp
        open={!!deleting}
        destructive
        title={deleting ? `Delete ${deleting.noun}?` : ''}
        confirmLabel="Delete"
        message={`Are you sure you want to delete this ${deleting?.noun.toLowerCase() ?? 'entry'}? This action cannot be undone.`}
        onClose={closeAll}
        loading={deleting?.saving}
        onConfirm={confirmDelete}
      />
      {snackbar}
    </ModuleFrame>
  );
}
