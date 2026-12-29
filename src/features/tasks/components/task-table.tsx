import type { ChangeEvent } from 'react';
import { Box, Typography } from '@mui/material';
import { Link, useNavigate } from 'react-router-dom';
import dayjs from '../../../lib/dayjs';
import {
  ACTIONS_COLUMN_WIDTH,
  DataTable,
  MaterialSymbol,
  Paginator,
  SortableHeader,
  UserAvatar,
  type DataTableColumn,
  type SortDirection,
} from '../../../components/common';
import { ActionMenu, type ActionMenuItem } from '../../../components/common/action-menu';
import { formatDate } from '../../../lib/formatters';
import { useItemGate } from '../../auth/hooks/use-permissions';
import { chartSectionPath } from '../../patients/hooks/use-chart-section';
import { getPatientsAvatarRetrieveUrl } from '../../../sdk/patients';
import { palette } from '../../../theme/palette';
import SettingsToneChip from '../../settings/components/settings-tone-chip';
import { assigneeLabel, dueLabel, isUnowned, patientName, isAutoTask, TASK_STATUS_META, taskCategoryLabel, taskTypeLabel } from '../constants/tasks-constants';
import TaskPriorityChip from './task-priority-chip';
import type { Task, TaskSortKey, TaskTab } from '../types';

export interface TaskTableProps {
  tab: Exclude<TaskTab, 'recalls'>;
  rows: Task[];
  page: number;
  totalPages: number;
  totalRows: number;
  rowsPerPage: number;
  loading: boolean;
  searched?: boolean;
  filtered?: boolean;
  error?: boolean;
  /** The task docked in the pane — its row stays lit. */
  openTaskId: string | null;
  directionFor: (key: TaskSortKey) => SortDirection | null;
  onToggleSort: (key: TaskSortKey) => void;
  onPageChange: (event: ChangeEvent<unknown> | null, page: number) => void;
  onRowsPerPageChange: (rowsPerPage: number) => void;
  onView: (task: Task) => void;
  onEdit: (task: Task) => void;
  onStart: (task: Task) => void;
  onComplete: (task: Task) => void;
  onReopen: (task: Task) => void;
  onClaim: (task: Task) => void;
  onReassign: (task: Task) => void;
  onCancel: (task: Task) => void;
  onDelete: (task: Task) => void;
  /**
   * The patient chart's layout (design): no Patient column, the sender under
   * the assignee, a short due label and one Complete / Reopen button. The row
   * opens the detail pane, which carries every other action.
   */
  compact?: boolean;
}

const ellipsis = { maxWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis' } as const;

const age = (dob: string | null | undefined) => (dob ? `${dayjs().diff(dayjs(dob), 'year')} y` : '');

export function PatientCell({ patient }: { patient: Task['patient'] }) {
  if (!patient) return <Typography noWrap title="This task is not about a patient with a chart." sx={{ fontSize: 13, color: palette.text.secondary }}>No patient</Typography>;
  const facts = [patient.dob && formatDate(patient.dob), age(patient.dob), patient.sex].filter(Boolean).join(' · ');
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, minWidth: 0 }}>
      <UserAvatar
        path={patient.avatar_url ? getPatientsAvatarRetrieveUrl(patient.uuid) : null}
        version={patient.avatar_url}
        firstName={patient.first_name}
        lastName={patient.last_name}
        size={28}
      />
      <Box sx={{ minWidth: 0 }}>
        <Typography
          component={Link}
          to={`/patients/${patient.uuid}`}
          onClick={(event) => event.stopPropagation()}
          noWrap
          sx={{ display: 'block', fontSize: 14, fontWeight: 500, color: palette.primary['80'], textDecoration: 'none', '&:hover': { textDecoration: 'underline' } }}
        >
          {patientName(patient)}
        </Typography>
        {facts && <Typography noWrap sx={{ fontSize: 12, color: palette.text.secondary }}>{facts}</Typography>}
      </Box>
    </Box>
  );
}

/** All Tasks / My Tasks. The My view drops the Assigned to column: it is always me. */
export default function TaskTable(props: TaskTableProps) {
  const { tab, directionFor, onToggleSort } = props;
  const gate = useItemGate();
  const navigate = useNavigate();
  const sortable = (label: string, key: TaskSortKey) => (
    <SortableHeader label={label} direction={directionFor(key)} onToggle={() => onToggleSort(key)} />
  );

  const menu = (row: Task): ActionMenuItem[] => {
    const closed = row.status === 'completed' || row.status === 'cancelled';
    const auto = isAutoTask(row);
    const icon = (name: Parameters<typeof MaterialSymbol>[0]['name']) => <MaterialSymbol name={name} size={16} />;
    const items: ActionMenuItem[] = [
      { label: 'View', icon: icon('visibility'), onClick: () => props.onView(row) },
    ];
    if (!closed) items.push(gate({ label: 'Edit', icon: icon('edit'), onClick: () => props.onEdit(row) }, 'tasks.work_task'));
    if (row.status === 'open') items.push(gate({ label: 'Start progress', icon: icon('play_arrow'), onClick: () => props.onStart(row) }, 'tasks.start_task'));
    if (!closed) items.push(gate({ label: 'Mark complete', icon: icon('done'), onClick: () => props.onComplete(row) }, 'tasks.complete_task'));
    if (closed && !auto) items.push(gate({ label: 'Reopen', icon: icon('restart_alt'), onClick: () => props.onReopen(row) }, 'tasks.work_task'));
    if (!closed && isUnowned(row)) items.push(gate({ label: 'Take this task', icon: icon('back_hand'), onClick: () => props.onClaim(row) }, 'tasks.work_task'));
    if (!closed) items.push(gate({ label: 'Reassign', icon: icon('swap_horiz'), onClick: () => props.onReassign(row) }, 'tasks.reassign_task'));
    if (!closed) items.push(gate({ label: 'Cancel task', icon: icon('cancel'), onClick: () => props.onCancel(row) }, 'tasks.work_task'));
    items.push(gate({ label: 'Delete', icon: icon('delete'), color: palette.negative.main, onClick: () => props.onDelete(row) }, 'tasks.delete_task'));
    // Lands on the chart's Tasks module with this task's pane open (KAN-2496).
    if (!props.compact && row.patient) {
      const to = `${chartSectionPath(row.patient.uuid, 'tasks')}?tab=all&task=${row.uuid}`;
      items.push({ label: 'Open in patient chart', icon: icon('person'), onClick: () => navigate(to) });
    }
    return items;
  };

  const all = tab === 'all';
  const columns: DataTableColumn<Task>[] = [
    {
      id: 'reference', label: 'Task', width: '8%',
      render: (row) => (
        <Typography sx={{ fontSize: 13, fontWeight: 600, color: palette.primary['80'], fontVariantNumeric: 'tabular-nums' }}>{row.reference}</Typography>
      ),
    },
    { id: 'patient', label: 'Patient', width: all ? '14%' : '20%', cellSx: ellipsis, render: (row) => <PatientCell patient={row.patient} /> },
    {
      id: 'subject', label: sortable('Subject', 'subject'), width: all ? '17%' : '26%', cellSx: ellipsis,
      render: (row) => (
        <Box sx={{ minWidth: 0 }}>
          <Typography noWrap title={row.subject} sx={{ fontSize: 14, fontWeight: 500, color: palette.text.primary }}>{row.subject}</Typography>
          {row.message && <Typography noWrap sx={{ fontSize: 12, color: palette.text.secondary }}>{row.message.split('\n')[0]}</Typography>}
        </Box>
      ),
    },
    {
      id: 'category', label: 'Category', width: all ? '10%' : '12%', cellSx: ellipsis,
      render: (row) => <Typography noWrap title={taskCategoryLabel(row.task_type)} sx={{ fontSize: 13, color: palette.text.primary }}>{taskCategoryLabel(row.task_type)}</Typography>,
    },
    {
      id: 'priority', label: sortable('Priority', 'priority'), width: all ? '7%' : '9%',
      render: (row) => <TaskPriorityChip priority={row.priority} />,
    },
    ...(all ? [{ id: 'assigned', label: 'Assigned To', width: '12%', cellSx: ellipsis, render: (row: Task) => <Box component="span" title={assigneeLabel(row)}>{assigneeLabel(row)}</Box> }] : []),
    { id: 'from', label: 'From', width: all ? '10%' : '12%', cellSx: ellipsis, render: (row) => <Box component="span" title={row.created_by?.full_name ?? 'System'}>{row.created_by?.full_name ?? 'System'}</Box> },
    {
      id: 'due', label: sortable('Due', 'due_date'), width: all ? '7%' : '9%',
      render: (row) => (
        <Typography title={row.due_date ? formatDate(row.due_date) : undefined} sx={{ fontSize: 13, color: row.display_status === 'overdue' ? palette.negative.main : palette.text.primary }}>
          {dueLabel(row.due_date)}
        </Typography>
      ),
    },
    {
      id: 'status', label: sortable('Status', 'status'), width: '9%',
      render: (row) => <SettingsToneChip label={TASK_STATUS_META[row.display_status].label} tone={TASK_STATUS_META[row.display_status].tone} />,
    },
    { id: 'actions', label: 'Action', width: ACTIONS_COLUMN_WIDTH, align: 'right', render: (row) => <ActionMenu ariaLabel={`Actions for ${row.reference}`} items={menu(row)} /> },
  ];

  const sub = { fontSize: 12, color: palette.text.secondary } as const;
  /** "Overdue 2 d" / "Today" / "In 7 d" — the chart's short form. */
  const shortDue = (row: Task) => {
    if (!row.due_date) return '—';
    const days = dayjs(row.due_date).startOf('day').diff(dayjs().startOf('day'), 'day');
    return days < 0 ? `Overdue ${-days} d` : days === 0 ? 'Today' : `In ${days} d`;
  };
  const compactColumns: DataTableColumn<Task>[] = [
    columns[0],
    {
      id: 'subject', label: sortable('Subject', 'subject'), width: '34%', cellSx: ellipsis,
      render: (row) => (
        <Box sx={{ minWidth: 0 }}>
          <Typography noWrap sx={{ fontSize: 14, fontWeight: 500, color: palette.text.primary }}>{row.subject}</Typography>
          <Typography noWrap sx={sub}>
            {[taskTypeLabel(row), row.message?.split('\n')[0]].filter(Boolean).join(' · ')}
          </Typography>
        </Box>
      ),
    },
    { id: 'priority', label: 'Priority', width: '10%', render: (row) => <TaskPriorityChip priority={row.priority} /> },
    {
      id: 'assigned', label: 'Assigned to', width: '16%', cellSx: ellipsis,
      render: (row) => (
        <Box sx={{ minWidth: 0 }}>
          <Typography noWrap sx={{ fontSize: 14, color: palette.text.primary }}>{assigneeLabel(row)}</Typography>
          <Typography noWrap sx={sub}>from {row.created_by?.full_name ?? 'System'}</Typography>
        </Box>
      ),
    },
    {
      id: 'due', label: sortable('Due', 'due_date'), width: '11%',
      render: (row) => (
        <Typography title={row.due_date ? formatDate(row.due_date) : undefined} sx={{ fontSize: 14, color: palette.text.primary }}>{shortDue(row)}</Typography>
      ),
    },
    {
      id: 'status', label: 'Status', width: '11%',
      render: (row) => <SettingsToneChip label={TASK_STATUS_META[row.display_status].label} tone={TASK_STATUS_META[row.display_status].tone} />,
    },
    {
      id: 'actions', label: 'Action', width: ACTIONS_COLUMN_WIDTH, align: 'right',
      render: (row) => <ActionMenu ariaLabel={`Actions for ${row.reference}`} items={menu(row)} />,
    },
  ];

  return (
    <DataTable<Task>
      columns={props.compact ? compactColumns : columns}
      rows={props.rows}
      getRowKey={(row) => row.uuid}
      loading={props.loading}
      tableLayout="fixed"
      minWidth={all ? 1240 : 960}
      fillHeight
      onRowClick={props.onView}
      rowSx={(row) => (row.uuid === props.openTaskId ? { backgroundColor: palette.primary['00'] } : undefined)}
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
