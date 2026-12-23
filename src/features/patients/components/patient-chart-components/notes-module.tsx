import { useState } from 'react';
import { Box, Tooltip, Typography } from '@mui/material';
import { useNavigate, useParams } from 'react-router-dom';
import AddIcon from '@mui/icons-material/Add';
import CheckOutlinedIcon from '@mui/icons-material/CheckOutlined';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';
import VisibilityOffOutlinedIcon from '@mui/icons-material/VisibilityOffOutlined';
import VisibilityOutlinedIcon from '@mui/icons-material/VisibilityOutlined';
import {
  ConfirmationPopUp,
  CustomButton,
  CustomDialog,
  CustomTextArea,
  DataTable,
  Paginator,
  PillTabs,
  type DataTableColumn,
} from '../../../../components/common';
import { ActionMenu } from '../../../../components/common/action-menu';
import { useSnackbar } from '../../../../hooks/use-snackbar';
import { describeApiError } from '../../../../lib/api-error';
import { formatDate } from '../../../../lib/formatters';
import type { PatientLetter } from '../../../../sdk/schemas';
import { palette } from '../../../../theme/palette';
import { NOTES_TABS, PRIORITY_TONE, type NotesTab } from '../../constants/patient-chart-constants';
import { useChartPage } from '../../hooks/use-chart-page';
import { chartSectionPath } from '../../hooks/use-chart-section';
import { usePatientAlertNotes, usePatientLetters, usePatientNotes } from '../../hooks/use-patient-notes';
import type { AlertNoteRow, ChartPatient, NoteRow } from '../../types';
import PatientToneChip from '../patient-add-components/patient-tone-chip';
import { ModuleFrame } from './chart-primitives';
import NoteFormDialog from './note-form-dialog';
import type { NoteFormValues } from './note-form-schema';
import { chartTableSx, inactiveInfoSx, itemMetaSx, noteViewTextSx, wrapCellSx } from './patient-chart-styles';
import { useItemGate } from '../../../auth/hooks/use-permissions';
import PermissionGate from '../../../auth/components/permission-gate';

const isAlertRow = (row: NoteRow | AlertNoteRow): row is AlertNoteRow => 'isActive' in row;

type Pending =
  | { kind: 'add' }
  | { kind: 'view'; row: NoteRow | AlertNoteRow }
  | { kind: 'edit'; row: NoteRow | AlertNoteRow }
  | { kind: 'delete'; row: NoteRow }
  | { kind: 'deactivate'; row: AlertNoteRow }
  | { kind: 'letter'; row: PatientLetter };

/**
 * Notes and alert notes on the chart, each a small table with its own add /
 * edit / delete. The tab lives in the URL (`/patients/<uuid>/notes/alerts`) so
 * every "see the alerts" link on the chart lands on the alerts, not the notes.
 */
export default function NotesModule({ patient }: { patient: ChartPatient }) {
  const navigate = useNavigate();
  const param = useParams<{ tab: string }>().tab;
  const tab: NotesTab = param === 'alerts' || param === 'letters' ? param : 'notes';
  const [pending, setPending] = useState<Pending | null>(null);
  const [reason, setReason] = useState('');
  const { showSuccess, showError, snackbar } = useSnackbar();
  const isAlerts = tab === 'alerts';
  const isLetters = tab === 'letters';
  // Alert notes and staff notes are separate permissions in the sheet.
  const noteCode = isAlerts ? 'chart.add_notes' : 'chart.add_staff_note';
  const gate = useItemGate();
  const paging = useChartPage(tab);
  // Both lists mount so the tab switch is instant; only the open tab is paged.
  const notes = usePatientNotes(patient.uuid, tab === 'notes' ? paging.params : undefined);
  const alerts = usePatientAlertNotes(patient.uuid, isAlerts ? paging.params : undefined);
  const letters = usePatientLetters(patient.uuid, isLetters ? paging.params : undefined);
  const count = isLetters ? letters.count : isAlerts ? alerts.count : notes.count;
  const footer = (
    <Paginator
      page={paging.page}
      totalPages={Math.ceil(count / paging.rowsPerPage)}
      totalRecord={count}
      defaultSize={paging.rowsPerPage}
      onPageChange={paging.handlePageChange}
      onRecordsPerPageChange={paging.handleRowsPerPageChange}
    />
  );

  const done = (message: string) => () => {
    showSuccess(message);
    setPending(null);
    setReason('');
  };
  const fail = (message: string) => (error: unknown) => showError(describeApiError(error, message));

  const save = (values: NoteFormValues) => {
    const editing = pending?.kind === 'edit' ? pending.row : null;
    if (isAlerts) {
      const body = { text: values.text, visible_at: values.visibleAt, priority: values.priority };
      (editing ? alerts.update(editing.uuid, body) : alerts.create(body))
        .then(done(editing ? 'Alert note updated successfully.' : 'Alert note added successfully.'))
        .catch(fail('Could not save the alert note.'));
    } else {
      (editing ? notes.update(editing.uuid, values.text) : notes.create(values.text))
        .then(done(editing ? 'Note updated successfully.' : 'Note added successfully.'))
        .catch(fail('Could not save the note.'));
    }
  };

  const noun = isAlerts ? 'Alert note' : 'Note';

  const remove = () => {
    if (pending?.kind !== 'delete') return;
    (isAlerts ? alerts.remove(pending.row.uuid) : notes.remove(pending.row.uuid))
      .then(done(`${noun} deleted successfully.`))
      .catch(fail(`Could not delete the ${noun.toLowerCase()}.`));
  };

  const menuFor = (row: NoteRow | AlertNoteRow) => [
    { label: 'View', icon: <VisibilityOutlinedIcon />, onClick: () => setPending({ kind: 'view', row }) },
    gate({ label: 'Edit', icon: <EditOutlinedIcon />, onClick: () => setPending({ kind: 'edit', row }) }, noteCode),
    ...(isAlertRow(row)
      ? [
          row.isActive
            ? gate({
                label: 'Mark inactive',
                icon: <VisibilityOffOutlinedIcon />,
                onClick: () => setPending({ kind: 'deactivate', row }),
              }, noteCode)
            : gate({
                label: 'Mark active',
                icon: <CheckOutlinedIcon />,
                onClick: () =>
                  alerts.setActive(row.uuid, true).then(done('Alert note marked active successfully.')).catch(fail('Could not mark the alert note active.')),
              }, noteCode),
        ]
      : []),
    gate({
      label: 'Delete',
      icon: <DeleteOutlineIcon />,
      color: palette.negative.main,
      onClick: () => setPending({ kind: 'delete', row }),
    }, noteCode),
  ];

  const noteColumns: DataTableColumn<NoteRow>[] = [
    { id: 'text', label: 'Note', width: '56%', cellSx: wrapCellSx, render: (row) => <span>{row.text}</span> },
    { id: 'author', label: 'Created By', width: '20%', render: (row) => row.author },
    { id: 'date', label: 'Created On', width: '16%', render: (row) => row.date },
    { id: 'actions', label: 'Action', width: '8%', align: 'center', render: (row) => <ActionMenu ariaLabel="Note actions" disabled={patient.locked} items={menuFor(row)} /> },
  ];

  const alertColumns: DataTableColumn<AlertNoteRow>[] = [
    { id: 'text', label: 'Note', width: '32%', cellSx: wrapCellSx, render: (row) => <span>{row.text}</span> },
    { id: 'priority', label: 'Priority', width: '11%', render: (row) => <PatientToneChip label={row.priority} tone={PRIORITY_TONE[row.priority]} /> },
    { id: 'visibleAt', label: 'Visible At', width: '12%', render: (row) => row.visibleAt },
    { id: 'author', label: 'Created By', width: '15%', render: (row) => row.author },
    { id: 'date', label: 'Created On', width: '11%', render: (row) => row.date },
    {
      id: 'status',
      label: 'Status',
      width: '11%',
      render: (row) => (
        <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5 }}>
          <PatientToneChip label={row.isActive ? 'Active' : 'Inactive'} tone={row.isActive ? 'positive' : 'negative'} />
          {!row.isActive && row.inactiveReason && (
            <Tooltip title={row.inactiveReason}>
              <InfoOutlinedIcon sx={inactiveInfoSx} titleAccess={row.inactiveReason} />
            </Tooltip>
          )}
        </Box>
      ),
    },
    { id: 'actions', label: 'Action', width: '8%', align: 'center', render: (row) => <ActionMenu ariaLabel="Alert note actions" disabled={patient.locked} items={menuFor(row)} /> },
  ];

  // Read-only: a letter is written and kept on its encounter; View shows it in full.
  const letterColumns: DataTableColumn<PatientLetter>[] = [
    { id: 'kind', label: 'Type', width: '11%', render: (row) => row.kind },
    { id: 'recipient', label: 'Recipient', width: '17%', cellSx: wrapCellSx, render: (row) => row.recipient },
    { id: 'subject', label: 'Subject', width: '32%', cellSx: wrapCellSx, render: (row) => row.subject },
    { id: 'author', label: 'Recorded By', width: '16%', render: (row) => row.created_by_name || '—' },
    { id: 'date', label: 'Recorded On', width: '14%', render: (row) => formatDate(row.sent_at) },
    {
      id: 'actions', label: 'Action', width: '10%', align: 'center',
      render: (row) => (
        <ActionMenu
          ariaLabel="Letter actions"
          items={[
            { label: 'View', icon: <VisibilityOutlinedIcon />, onClick: () => setPending({ kind: 'letter', row }) },
          ]}
        />
      ),
    },
  ];

  const editing = pending?.kind === 'edit' ? pending.row : null;

  return (
    <ModuleFrame
      title="Notes"
      hideTitle
      tabs={<PillTabs value={tab} options={NOTES_TABS} onChange={(next) => navigate(chartSectionPath(patient.uuid, 'notes', next))} ariaLabel="Notes tabs" variant="track" />}
      actions={
        !isLetters && <PermissionGate permission={noteCode}>
          <CustomButton size="sm" icon={<AddIcon sx={{ fontSize: 16 }} />} disabled={patient.locked} onClick={() => setPending({ kind: 'add' })}>
            {isAlerts ? 'Add Alert Notes' : 'Add Notes'}
          </CustomButton>
        </PermissionGate>
      }
    >
      <Box sx={chartTableSx}>
        {isLetters ? (
          <DataTable<PatientLetter>
            fillHeight
            columns={letterColumns}
            rows={letters.letters}
            getRowKey={(row) => row.uuid}
            loading={letters.isLoading}
            minWidth={760}
            tableLayout="fixed"
            footer={footer}
          />
        ) : isAlerts ? (
          <DataTable<AlertNoteRow>
            fillHeight
            columns={alertColumns}
            rows={alerts.alertNotes}
            getRowKey={(row) => row.uuid}
            loading={alerts.isLoading}
            minWidth={760}
            tableLayout="fixed"
            footer={footer}
          />
        ) : (
          <DataTable<NoteRow>
            fillHeight
            columns={noteColumns}
            rows={notes.notes}
            getRowKey={(row) => row.uuid}
            loading={notes.isLoading}
            minWidth={640}
            tableLayout="fixed"
            footer={footer}
          />
        )}
      </Box>

      {pending?.kind === 'view' && (
        <CustomDialog title={isAlerts ? 'Alert Note' : 'Note'} open onClose={() => setPending(null)} width="34rem">
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5, pt: 0.5 }}>
            {isAlertRow(pending.row) && (
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <PatientToneChip label={pending.row.priority} tone={PRIORITY_TONE[pending.row.priority]} />
                <PatientToneChip label={pending.row.isActive ? 'Active' : 'Inactive'} tone={pending.row.isActive ? 'positive' : 'negative'} />
                <Typography sx={itemMetaSx}>Visible at {pending.row.visibleAt}</Typography>
              </Box>
            )}
            <Typography sx={noteViewTextSx}>{pending.row.text}</Typography>
            <Typography sx={itemMetaSx}>
              {pending.row.author} · {pending.row.date}
            </Typography>
          </Box>
        </CustomDialog>
      )}

      {pending?.kind === 'letter' && (
        <CustomDialog title={`${pending.row.kind} Letter`} open onClose={() => setPending(null)} width="40rem">
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5, pt: 0.5 }}>
            <Typography sx={{ fontWeight: 600 }}>{pending.row.subject}</Typography>
            <Typography sx={itemMetaSx}>
              To {pending.row.recipient} · {pending.row.created_by_name || '—'} · {formatDate(pending.row.sent_at)}
            </Typography>
            <Typography sx={noteViewTextSx}>{pending.row.body}</Typography>
            <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
              <CustomButton variant="outline" size="md" onClick={() => navigate(`/encounters/${pending.row.appointment_uuid}`)}>
                Open encounter
              </CustomButton>
            </Box>
          </Box>
        </CustomDialog>
      )}

      {(pending?.kind === 'add' || pending?.kind === 'edit') && (
        <NoteFormDialog
          title={`${editing ? 'Edit' : 'Add'} ${isAlerts ? 'Alert Note' : 'Note'}`}
          alert={isAlerts}
          initial={
            editing
              ? {
                  text: editing.text,
                  ...(isAlertRow(editing)
                    ? { visibleAt: editing.visibleAt, priority: editing.priority }
                    : {}),
                }
              : undefined
          }
          saving={isAlerts ? alerts.isSaving : notes.isSaving}
          onCancel={() => setPending(null)}
          onSave={save}
        />
      )}

      <ConfirmationPopUp
        open={pending?.kind === 'delete'}
        destructive
        title={isAlerts ? 'Delete Alert Note?' : 'Delete Note?'}
        confirmLabel={isAlerts ? 'Delete Alert Note' : 'Delete Note'}
        message={`Are you sure you want to delete this ${isAlerts ? 'alert note' : 'note'}? The deleted note cannot be restored.`}
        onClose={() => setPending(null)}
        loading={isAlerts ? alerts.isSaving : notes.isSaving}
        onConfirm={remove}
      />

      {pending?.kind === 'deactivate' && (
        <CustomDialog title="Mark Alert Note Inactive?" open onClose={() => setPending(null)} width="28rem">
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 0.5 }}>
            <Typography>Are you sure you want to mark this alert note inactive?</Typography>
            <CustomTextArea name="inactiveReason" value={reason} onChange={(event) => setReason(event.target.value)} minRow={3} placeholder="Reason (optional)" />
            <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1 }}>
              <CustomButton variant="outline" size="md" onClick={() => setPending(null)}>
                Cancel
              </CustomButton>
              <CustomButton
                size="md"
                loading={alerts.isSaving}
                onClick={() =>
                  alerts.setActive(pending.row.uuid, false, reason.trim())
                    .then(done('Alert note marked inactive successfully.'))
                    .catch(fail('Could not mark the alert note inactive.'))
                }
              >
                Mark inactive
              </CustomButton>
            </Box>
          </Box>
        </CustomDialog>
      )}
      {snackbar}
    </ModuleFrame>
  );
}
