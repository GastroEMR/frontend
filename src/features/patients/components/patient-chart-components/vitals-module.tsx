import { useEffect, useState } from 'react';
import { Box, IconButton, Tooltip, Typography } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import DescriptionOutlinedIcon from '@mui/icons-material/DescriptionOutlined';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import KeyboardArrowDownIcon from '@mui/icons-material/KeyboardArrowDown';
import KeyboardArrowUpIcon from '@mui/icons-material/KeyboardArrowUp';
import dayjs from '../../../../lib/dayjs';
import { ACTIONS_COLUMN_WIDTH, ConfirmationPopUp, CustomButton, DataTable, DatePickerField, Paginator, type DataTableColumn } from '../../../../components/common';
import { ActionMenu } from '../../../../components/common/action-menu';
import { useSnackbar } from '../../../../hooks/use-snackbar';
import { describeApiError } from '../../../../lib/api-error';
import { palette } from '../../../../theme/palette';
import { VITAL_NOTE_FIELDS } from '../../constants/patient-chart-constants';
import { useChartPage } from '../../hooks/use-chart-page';
import { hasAnyNote, usePatientVitals } from '../../hooks/use-patient-vitals';
import type { ChartPatient, VitalRow } from '../../types';
import { ModuleFrame } from './chart-primitives';
import { chartTableSx, noWrapCellSx, noteBlockSx, noteToggleSx, noteGridSx, noteRowCellSx, vitalsDateSx, wholeRowSx } from './patient-chart-styles';
import VitalsFormDialog from './vitals-form-dialog';
import { toVitalBody, type VitalsFormValues } from './vitals-form-schema';
import { toIsoDate } from '../../../../lib/formatters';
import { useItemGate } from '../../../auth/hooks/use-permissions';
import PermissionGate from '../../../auth/components/permission-gate';

type Pending = { kind: 'add' } | { kind: 'edit' | 'delete'; row: VitalRow };

/** Vitals: one row per set taken, newest first; the notes fold out under a row. */
export default function VitalsModule({ patient }: { patient: ChartPatient }) {
  const gate = useItemGate();
  const [date, setDate] = useState<string>('');
  const [pending, setPending] = useState<Pending | null>(null);
  const [open, setOpen] = useState<Set<string>>(new Set());
  const { showSuccess, showError, snackbar } = useSnackbar();
  const paging = useChartPage(date);
  const { vitals, count, isLoading, create, update, remove, isSaving } = usePatientVitals(patient.uuid, date || undefined, paging.params);

  const toggleNote = (uuid: string) =>
    setOpen((current) => {
      const next = new Set(current);
      if (next.has(uuid)) next.delete(uuid);
      else next.add(uuid);
      return next;
    });

  /**
   * Print = the browser's dialog over the chart's print rules (Save as PDF
   * there is the PDF). Every note is unfolded first so the sheet carries what
   * the table only hints at, and folded back to how it was afterwards.
   */
  const [printing, setPrinting] = useState<Set<string> | null>(null);
  const print = () => {
    setPrinting(open);
    setOpen(new Set(vitals.filter(hasAnyNote).map((row) => row.uuid)));
  };
  useEffect(() => {
    if (printing === null) return;
    const restore = () => setPrinting(null);
    window.addEventListener('afterprint', restore);
    // One paint with the notes open, then the dialog.
    const frame = requestAnimationFrame(() => window.print());
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('afterprint', restore);
      setOpen(printing);
    };
  }, [printing]);

  const done = (message: string) => () => {
    showSuccess(message);
    setPending(null);
  };
  const fail = (message: string) => (error: unknown) => showError(describeApiError(error, message));

  /** Returned to the dialog, which places a rejection under the field it names. */
  const save = (values: VitalsFormValues) => {
    const editing = pending?.kind === 'edit' ? pending.row : null;
    const body = toVitalBody(values);
    return (editing ? update(editing.uuid, body) : create(body)).then(done(editing ? 'Vitals updated successfully.' : 'Vitals added successfully.'));
  };

  const removeRow = () => {
    if (pending?.kind !== 'delete') return;
    remove(pending.row.uuid).then(done('Vitals deleted successfully.')).catch(fail('Could not delete the vitals.'));
  };

  const menuFor = (row: VitalRow) => [
    gate({
      label: 'Edit',
      icon: <EditOutlinedIcon />,
      onClick: () => setPending({ kind: 'edit', row }),
    }, 'chart.edit_vitals'),
    gate({
      label: 'Delete',
      icon: <DeleteOutlineIcon />,
      color: palette.negative.main,
      onClick: () => setPending({ kind: 'delete', row }),
    }, 'chart.edit_vitals'),
  ];

  const columns: DataTableColumn<VitalRow>[] = [
    { id: 'date', label: 'Date', cellSx: noWrapCellSx, render: (row) => row.date },
    { id: 'time', label: 'Time', cellSx: noWrapCellSx, render: (row) => row.time },
    { id: 'height', label: 'Height (in)', render: (row) => row.height },
    { id: 'weight', label: 'Weight (lb)', render: (row) => row.weight },
    { id: 'bmi', label: 'BMI (kg/m²)', render: (row) => row.bmi },
    {
      id: 'bloodPressure',
      label: 'Blood Pressure (mmHg)',
      render: (row) => row.bloodPressure,
    },
    { id: 'pulse', label: 'Pulse (bpm)', render: (row) => row.pulse },
    { id: 'temperature', label: 'Temp (°F)', render: (row) => row.temperature },
    { id: 'respiratoryRate', label: 'Resp (/min)', render: (row) => row.respiratoryRate },
    { id: 'pain', label: 'Pain Score', render: (row) => row.pain },
    {
      id: 'actions',
      label: 'Action',
      width: ACTIONS_COLUMN_WIDTH + 32,
      align: 'center',
      render: (row) => (
        <Box sx={noteToggleSx}>
          {hasAnyNote(row) && (
            <Tooltip title={open.has(row.uuid) ? 'Hide Note' : 'View Note'}>
              <IconButton size="small" aria-label={open.has(row.uuid) ? 'Hide Note' : 'View Note'} aria-expanded={open.has(row.uuid)} onClick={() => toggleNote(row.uuid)}>
                {open.has(row.uuid) ? <KeyboardArrowUpIcon /> : <KeyboardArrowDownIcon />}
              </IconButton>
            </Tooltip>
          )}
          <ActionMenu ariaLabel="Vitals actions" disabled={patient.locked} items={menuFor(row)} />
        </Box>
      ),
    },
  ];

  return (
    <ModuleFrame
      title="Vitals"
      fillRow
      actions={
        <>
          <Box sx={vitalsDateSx}>
            <DatePickerField
              name="vitalsDate"
              value={date ? dayjs(date) : null}
              onChange={(picked) => setDate(toIsoDate(picked))}
              disableFuture
              showClearIcon
              fontSize="14px"
            />
          </Box>
          <CustomButton variant="outline" size="sm" icon={<DescriptionOutlinedIcon sx={{ fontSize: 16 }} />} disabled={patient.locked} onClick={print}>
            Print
          </CustomButton>
          <Box sx={wholeRowSx}>
            <PermissionGate permission="chart.edit_vitals">
              <CustomButton size="sm" icon={<AddIcon sx={{ fontSize: 16 }} />} disabled={patient.locked} onClick={() => setPending({ kind: 'add' })}>
                Add Vitals
              </CustomButton>
            </PermissionGate>
          </Box>
        </>
      }
    >
      <Box sx={chartTableSx}>
        <DataTable<VitalRow>
          fillHeight
          columns={columns}
          rows={vitals}
          getRowKey={(row) => row.uuid}
          loading={isLoading}
          minWidth={880}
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
          expandedCellSx={noteRowCellSx}
          renderExpanded={(row) =>
            open.has(row.uuid) ? (
              <Box sx={noteGridSx}>
                {VITAL_NOTE_FIELDS.map(([key, label]) => (
                  <Box key={key} sx={noteBlockSx}>
                    <Typography component="h4">{label}</Typography>
                    <Typography component="p" className={row.notes[key] ? undefined : 'empty'}>
                      {row.notes[key] || 'No note added.'}
                    </Typography>
                  </Box>
                ))}
              </Box>
            ) : null
          }
          filtered={!!date}
        />
      </Box>

      {(pending?.kind === 'add' || pending?.kind === 'edit') && (
        <VitalsFormDialog initial={pending.kind === 'edit' ? pending.row : undefined} saving={isSaving} onCancel={() => setPending(null)} onSave={save} />
      )}

      <ConfirmationPopUp
        open={pending?.kind === 'delete'}
        destructive
        title="Delete Vitals Entry?"
        confirmLabel="Delete"
        message="Are you sure you want to delete this vitals entry? This action cannot be undone."
        onClose={() => setPending(null)}
        loading={isSaving}
        onConfirm={removeRow}
      />
      {snackbar}
    </ModuleFrame>
  );
}
