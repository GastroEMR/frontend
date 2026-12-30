import type { ChangeEvent } from 'react';
import { Typography } from '@mui/material';
import { useNavigate } from 'react-router-dom';
import {
  ACTIONS_COLUMN_WIDTH,
  DataTable,
  MaterialSymbol,
  Paginator,
  SortableHeader,
  type DataTableColumn,
  type SortDirection,
} from '../../../components/common';
import { ActionMenu, type ActionMenuItem } from '../../../components/common/action-menu';
import { formatDate, formatDateTime } from '../../../lib/formatters';
import { useItemGate } from '../../auth/hooks/use-permissions';
import { chartSectionPath } from '../../patients/hooks/use-chart-section';
import { palette } from '../../../theme/palette';
import SettingsToneChip from '../../settings/components/settings-tone-chip';
import { dueLabel, RECALL_STATUS_META, recallInterval } from '../constants/tasks-constants';
import type { Recall, RecallSortKey } from '../types';
import { PatientCell } from './task-table';

export interface RecallTableProps {
  /** The patient chart: plain empty row, and no Mark booked / Open in patient chart actions. */
  compact?: boolean;
  rows: Recall[];
  page: number;
  totalPages: number;
  totalRows: number;
  rowsPerPage: number;
  loading: boolean;
  searched?: boolean;
  filtered?: boolean;
  error?: boolean;
  directionFor: (key: RecallSortKey) => SortDirection | null;
  onToggleSort: (key: RecallSortKey) => void;
  onPageChange: (event: ChangeEvent<unknown> | null, page: number) => void;
  onRowsPerPageChange: (rowsPerPage: number) => void;
  onEdit: (recall: Recall) => void;
  onSendLetter: (recall: Recall) => void;
  onMarkBooked: (recall: Recall) => void;
  onCreateTask: (recall: Recall) => void;
  onOpenTask: (recall: Recall) => void;
  onCancel: (recall: Recall) => void;
}

const ellipsis = { maxWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis' } as const;

/** How the last letter went out (`last_contacted_via`). */
const VIA_LABEL: Record<string, string> = { email: 'Email', text: 'Text', fax: 'Fax', both: 'Email & Fax', print: 'Print' };

export default function RecallTable(props: RecallTableProps) {
  const { directionFor, onToggleSort } = props;
  const gate = useItemGate();
  const navigate = useNavigate();
  const sortable = (label: string, key: RecallSortKey) => (
    <SortableHeader label={label} direction={directionFor(key)} onToggle={() => onToggleSort(key)} />
  );

  // Task Management's own code; the chart's list (`compact`) is also opened by the chart's Add recall (KAN-2479).
  const editCodes = props.compact ? ['tasks.create_recall', 'chart.add_recall'] : 'tasks.create_recall';

  const menu = (row: Recall): ActionMenuItem[] => {
    const closed = row.status === 'booked' || row.status === 'cancelled';
    const items: ActionMenuItem[] = [];
    if (!closed) items.push(
      gate({ label: 'Edit', icon: <MaterialSymbol name="edit" size={16} />, onClick: () => props.onEdit(row) }, editCodes),
      gate({ label: 'Send letter', icon: <MaterialSymbol name="mail" size={16} />, onClick: () => props.onSendLetter(row) }, 'tasks.generate_recall_letters'),
    );
    if (!closed && !props.compact) items.push(gate({ label: 'Mark booked', icon: <MaterialSymbol name="calendar_month" size={16} />, onClick: () => props.onMarkBooked(row) }, ['tasks.create_recall', 'schedule.book_appointment']));
    items.push(
      row.open_task
        ? { label: 'Open task', icon: <MaterialSymbol name="assignment" size={16} />, onClick: () => props.onOpenTask(row) }
        : gate({ label: 'Create task', icon: <MaterialSymbol name="assignment" size={16} />, onClick: () => props.onCreateTask(row) }, ['tasks.create_task', 'chart.create_task']),
    );
    if (!closed) items.push(gate({ label: 'Cancel recall', icon: <MaterialSymbol name="cancel" size={16} />, color: palette.negative.main, onClick: () => props.onCancel(row) }, editCodes));
    // Lands on the chart's Recalls tab, not the default section (KAN-2496).
    if (!props.compact) items.push({ label: 'Open in patient chart', icon: <MaterialSymbol name="person" size={16} />, onClick: () => navigate(`${chartSectionPath(row.patient.uuid, 'tasks')}?tab=recalls`) });
    return items;
  };

  const columns: DataTableColumn<Recall>[] = [
    { id: 'reference', label: 'Recall', width: 80, render: (row) => <Typography sx={{ fontSize: 13, fontWeight: 600, color: palette.primary['80'] }}>{row.reference}</Typography> },
    { id: 'patient', label: sortable('Patient', 'patient'), width: '12%', cellSx: ellipsis, render: (row) => <PatientCell patient={row.patient} /> },
    {
      // The recall type, and under it its Activity (KAN-2036) — name over detail, as the Patient cell.
      // No interval here: it has its own column, and the text stays searchable as shown.
      id: 'type', label: 'Due for', width: '10%', cellSx: ellipsis,
      render: (row) => (
        <>
          <Typography noWrap title={row.recall_type.name} sx={{ fontSize: 13, color: palette.text.primary }}>{row.recall_type.name}</Typography>
          {row.recall_type.activity && (
            <Typography noWrap title={row.recall_type.activity} sx={{ fontSize: 12, color: palette.text.secondary }}>{row.recall_type.activity}</Typography>
          )}
        </>
      ),
    },
    { id: 'interval', label: 'Interval', width: 100, render: (row) => recallInterval(row.recall_type.timeframe, row.recall_type.unit) },
    { id: 'provider', label: sortable('Provider', 'provider'), width: '10%', cellSx: ellipsis, render: (row) => row.provider?.full_name ?? '—' },
    // The unit (ASC / Clinic) as the design shows it; the place's own name is on hover.
    { id: 'location', label: 'Location', width: 80, cellSx: ellipsis, render: (row) => <span title={row.location?.name}>{row.location?.business_unit || row.location?.name || '—'}</span> },
    {
      id: 'due', label: sortable('Due', 'due_date'), width: 100,
      render: (row) => (
        <Typography title={formatDate(row.due_date)} sx={{ fontSize: 13, color: row.display_status === 'overdue' ? palette.negative.main : palette.text.primary }}>
          {dueLabel(row.due_date)}
        </Typography>
      ),
    },
    { id: 'contacted', label: 'Last contacted', width: 150, headSx: { whiteSpace: 'nowrap' }, cellSx: { whiteSpace: 'nowrap' }, render: (row) => (row.last_contacted_at ? formatDateTime(row.last_contacted_at) : '—') },
    { id: 'via', label: 'Way of media', width: 130, headSx: { whiteSpace: 'nowrap' }, cellSx: { whiteSpace: 'nowrap' }, render: (row) => VIA_LABEL[row.last_contacted_via] ?? '—' },
    { id: 'status', label: sortable('Status', 'status'), width: 120, render: (row) => <SettingsToneChip label={RECALL_STATUS_META[row.display_status].label} tone={RECALL_STATUS_META[row.display_status].tone} /> },
    { id: 'actions', label: 'Action', width: ACTIONS_COLUMN_WIDTH, align: 'right', render: (row) => <ActionMenu ariaLabel={`Actions for ${row.reference}`} items={menu(row)} /> },
  ];

  return (
    <DataTable<Recall>
      columns={columns}
      rows={props.rows}
      getRowKey={(row) => row.uuid}
      loading={props.loading}
      tableLayout="fixed"
      minWidth={1380}
      fillHeight
      searched={props.searched}
      filtered={props.filtered}
      error={props.error}
      footer={
        <Paginator
          page={props.page}
          totalPages={props.totalPages}
          totalRecord={props.totalRows}
          defaultSize={props.rowsPerPage}
          onPageChange={props.onPageChange}
          onRecordsPerPageChange={props.onRowsPerPageChange}
        />
      }
    />
  );
}
