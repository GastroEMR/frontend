import { useState, type MouseEvent, type ReactNode } from 'react';
import { Box, IconButton, Menu, MenuItem, Skeleton, Tooltip, Typography } from '@mui/material';
import { Link } from 'react-router-dom';
import { CustomButton, MaterialSymbol, PillTabs, UserAvatar, type PillTabOption } from '../../../components/common';
import { ActionMenu } from '../../../components/common/action-menu';
import { formatDate, formatDateTime } from '../../../lib/formatters';
import { getPatientsAvatarRetrieveUrl } from '../../../sdk/patients';
import type { UserRef } from '../../../sdk/schemas';
import { getSettingsPracticeUsersAvatarRetrieveUrl } from '../../../sdk/settings-practice-users';
import { palette } from '../../../theme/palette';
import PermissionGate from '../../auth/components/permission-gate';
import { useCan, useItemGate } from '../../auth/hooks/use-permissions';
import SettingsToneChip from '../../settings/components/settings-tone-chip';
import {
  DATE_PRESETS,
  dueLabel,
  isAutoTask,
  isUnowned,
  NEXT_STEP_LABEL,
  nextStep,
  patientName,
  presetDate,
  taskCategoryLabel,
  TASK_STATUS_META,
  taskTypeLabel,
} from '../constants/tasks-constants';
import type { TaskVerbs, useTaskDetail } from '../hooks/tasks-use-task-detail';
import type { Task } from '../types';
import { factPickerSx, factsCardSx, paneBodySx, paneHeaderSx, paneSx, sectionLabelSx } from './task-detail-panel-styles';
import TaskComments from './task-comments';
import TaskFact from './task-fact';
import TaskLinkedVisit from './task-linked-visit';
import TaskPriorityChip from './task-priority-chip';
import TaskTimeline from './task-timeline';

type PaneTab = 'timeline' | 'comments';
const PANE_TABS: readonly PillTabOption<PaneTab>[] = [
  { value: 'timeline', label: 'Timeline' },
  { value: 'comments', label: 'Comments' },
];

export interface TaskDetailPanelProps {
  detail: ReturnType<typeof useTaskDetail>;
  verbs: TaskVerbs;
  onClose: () => void;
  onEdit: (task: Task) => void;
  onStep: (verb: 'start' | 'complete' | 'cancel') => void;
  onReassign: () => void;
  onDelete: () => void;
  onError: (message: string) => void;
}

const split = (name: string) => {
  const [first = '', ...rest] = name.split(' ');
  return { first, last: rest.join(' ') };
};

/** A value that opens a menu of choices on click — Jira's inline field pickers. */
function Picker({ ariaLabel, disabled, children, items }: { ariaLabel: string; disabled?: boolean; children: ReactNode; items: (close: () => void) => ReactNode }) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const close = () => setAnchor(null);
  return (
    <>
      <Box component="button" type="button" aria-label={ariaLabel} disabled={disabled} sx={{ ...(factPickerSx as object), cursor: disabled ? 'default' : 'pointer' }} onClick={(e: MouseEvent<HTMLElement>) => !disabled && setAnchor(e.currentTarget)}>
        {children}
        {!disabled && <MaterialSymbol name="keyboard_arrow_down" size={16} />}
      </Box>
      <Menu anchorEl={anchor} open={anchor !== null} onClose={close}>{items(close)}</Menu>
    </>
  );
}

function Person({ user, muted = false }: { user: UserRef; muted?: boolean }) {
  const { first, last } = split(user.full_name);
  return (
    <>
      <UserAvatar
        path={user.avatar_url ? getSettingsPracticeUsersAvatarRetrieveUrl(user.uuid) : null}
        version={user.avatar_url}
        firstName={first}
        lastName={last}
        size={22}
      />
      <Box component="span" sx={{ color: muted ? palette.text.secondary : 'inherit' }}>{user.full_name}</Box>
    </>
  );
}

/**
 * The docked issue pane (design `?task=TK-4385`): key + status up top, the
 * subject as the title, description, a Details card with inline pickers for
 * priority / assignee / due, the action row, then Timeline / Comments.
 */
export default function TaskDetailPanel({ detail, verbs, onClose, onEdit, onStep, onReassign, onDelete, onError }: TaskDetailPanelProps) {
  const { task, events, isLoading, isError } = detail;
  const { busy } = verbs;
  const [tab, setTab] = useState<PaneTab>('timeline');
  const gate = useItemGate();
  const canWork = useCan('tasks.work_task');

  const run = async (action: () => Promise<void>, fallback: string) => {
    try { await action(); } catch (error) { onError((error as { message?: string })?.message ?? fallback); }
  };

  if (isLoading || (!task && !isError)) {
    return (
      <Box sx={paneSx} aria-busy>
        <Box sx={paneHeaderSx}><Skeleton variant="text" width={80} /></Box>
        <Box sx={paneBodySx}>
          <Skeleton variant="text" height={32} width="80%" />
          <Skeleton variant="rounded" height={72} />
          <Skeleton variant="rounded" height={220} />
        </Box>
      </Box>
    );
  }
  if (!task) {
    return (
      <Box sx={paneSx}>
        <Box sx={paneHeaderSx}>
          <Typography sx={{ flex: 1, fontSize: 14, color: palette.text.secondary }}>This task is not available.</Typography>
          <IconButton size="small" aria-label="Close task" onClick={onClose}><MaterialSymbol name="close" size={18} /></IconButton>
        </Box>
      </Box>
    );
  }

  const closed = task.status === 'completed' || task.status === 'cancelled';
  // A system task is reopened only by the event it answers.
  const auto = isAutoTask(task);
  const step = nextStep(task.status);
  const primary = !closed && isUnowned(task)
    ? { label: 'Take this task', onClick: () => void run(() => verbs.claim(task.uuid), 'The task could not be assigned.') }
    : step === 'reopen'
      ? { label: NEXT_STEP_LABEL.reopen, onClick: () => void run(() => verbs.reopen(task.uuid), 'The task could not be reopened.') }
      : { label: NEXT_STEP_LABEL[step], onClick: () => onStep(step) };
  const status = TASK_STATUS_META[task.display_status];
  const comments = events.filter((e) => e.kind === 'comment').length;

  return (
    <Box sx={paneSx} role="region" aria-label={`Task ${task.reference}`}>
      <Box sx={paneHeaderSx}>
        <Box sx={{ display: { xs: 'none', sm: 'flex' } }}><MaterialSymbol name="assignment" size={18} /></Box>
        <Typography sx={{ fontSize: 13, fontWeight: 600, color: palette.primary['80'], letterSpacing: '0.02em', whiteSpace: 'nowrap', flexShrink: 0 }}>{task.reference}</Typography>
        <Typography noWrap title={taskTypeLabel(task)} sx={{ flex: 1, minWidth: 0, fontSize: 12, color: palette.text.secondary }}>· {taskTypeLabel(task)}</Typography>
        <Box sx={{ flexShrink: 0, display: 'flex' }}><SettingsToneChip label={status.label} tone={status.tone} /></Box>
        <ActionMenu
          ariaLabel="More actions"
          disabled={busy}
          items={[
            ...(!closed ? [gate({ label: 'Edit', icon: <MaterialSymbol name="edit" size={16} />, onClick: () => onEdit(task) }, 'tasks.work_task')] : []),
            ...(!closed ? [gate({ label: 'Cancel task', icon: <MaterialSymbol name="cancel" size={16} />, onClick: () => onStep('cancel') }, 'tasks.work_task')] : []),
            gate({ label: 'Delete', icon: <MaterialSymbol name="delete" size={16} />, color: palette.negative.main, onClick: onDelete }, 'tasks.delete_task'),
          ]}
        />
        <Tooltip title="Close (Esc)">
          <IconButton size="small" aria-label="Close task" onClick={onClose}><MaterialSymbol name="close" size={18} /></IconButton>
        </Tooltip>
      </Box>

      <Box sx={paneBodySx}>
        <Box>
          <Typography component="h2" sx={{ fontSize: 18, fontWeight: 600, lineHeight: 1.35, color: palette.text.primary, overflowWrap: 'anywhere' }}>{task.subject}</Typography>
          <Typography sx={{ mt: 0.5, fontSize: 12, color: palette.text.secondary }}>
            Created {formatDateTime(task.created_at)}{task.created_by ? ` by ${task.created_by.full_name}` : ''}
          </Typography>
        </Box>

        <Box sx={{ display: 'flex', gap: 1, alignItems: 'center', flexWrap: 'wrap' }}>
          {!(auto && closed) && (
            <PermissionGate permission={step === 'start' ? 'tasks.start_task' : step === 'complete' ? 'tasks.complete_task' : 'tasks.work_task'}>
              <CustomButton size="sm" onClick={primary.onClick} loading={busy}>{primary.label}</CustomButton>
            </PermissionGate>
          )}
          <PermissionGate permission="tasks.reassign_task">
            <CustomButton variant="outline" size="sm" onClick={onReassign} disabled={busy || closed}>Reassign</CustomButton>
          </PermissionGate>
        </Box>

        <Box>
          <Typography sx={sectionLabelSx}>Description</Typography>
          <Typography sx={{ fontSize: 14, lineHeight: 1.6, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', px: 1.5, py: 1.25, borderRadius: '10px', border: `1px solid ${palette.stroke['02']}`, backgroundColor: palette.neutral['00'], color: task.message ? palette.text.primary : palette.text.disabled }}>
            {task.message || 'No description.'}
          </Typography>
        </Box>

        <TaskLinkedVisit task={task} />

        <Box>
          <Typography sx={sectionLabelSx}>Details</Typography>
          <Box sx={factsCardSx}>
            <TaskFact label="Category">{taskCategoryLabel(task.task_type)}</TaskFact>
            <TaskFact label="Priority">
              <Picker ariaLabel="Change priority" disabled={busy || closed || !canWork} items={(close) => (['high', 'medium', 'low'] as const).map((p) => (
                <MenuItem key={p} selected={p === task.priority} sx={{ fontSize: 14 }} onClick={() => { close(); void run(() => verbs.editFact(task.uuid, { priority: p }), 'The priority could not be changed.'); }}>
                  <TaskPriorityChip priority={p} />
                </MenuItem>
              ))}>
                <TaskPriorityChip priority={task.priority} />
              </Picker>
            </TaskFact>
            <TaskFact label="Assignee">
              {task.assigned_to
                ? <Person user={task.assigned_to} />
                : <Box component="span" sx={{ color: palette.text.secondary }}>Group · {task.assigned_role?.name} <em>(unowned)</em></Box>}
            </TaskFact>
            <TaskFact label="Due">
              <Picker ariaLabel="Change due date" disabled={busy || closed || !canWork} items={(close) => DATE_PRESETS.map((preset) => (
                <MenuItem key={preset.days} sx={{ fontSize: 14 }} onClick={() => { close(); void run(() => verbs.editFact(task.uuid, { due_date: presetDate(preset.days) }), 'The due date could not be changed.'); }}>
                  {preset.label}
                </MenuItem>
              ))}>
                <Box component="span" sx={{ color: task.display_status === 'overdue' ? palette.negative.main : 'inherit' }}>
                  {task.due_date ? `${dueLabel(task.due_date)} · ${formatDate(task.due_date)}` : 'No due date'}
                </Box>
              </Picker>
            </TaskFact>
            <TaskFact label="Start">{formatDate(task.start_date)}</TaskFact>
            <TaskFact label="Patient">
              {task.patient && (
                <>
                  <UserAvatar
                    path={task.patient.avatar_url ? getPatientsAvatarRetrieveUrl(task.patient.uuid) : null}
                    version={task.patient.avatar_url}
                    firstName={task.patient.first_name}
                    lastName={task.patient.last_name}
                    size={22}
                  />
                  <Typography component={Link} to={`/patients/${task.patient.uuid}`} sx={{ fontSize: 14, fontWeight: 500, color: palette.primary['80'] }}>
                    {patientName(task.patient)}
                  </Typography>
                  <Typography sx={{ fontSize: 12, color: palette.text.secondary }}>MRN {task.patient.mrn}</Typography>
                </>
              )}
            </TaskFact>
            <TaskFact label="From">{task.created_by ? <Person user={task.created_by} muted /> : 'System'}</TaskFact>
            {task.completed_at && <TaskFact label="Completed">{formatDateTime(task.completed_at)}</TaskFact>}
          </Box>
        </Box>

        <Box>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1.5 }}>
            <Typography sx={{ ...sectionLabelSx, mb: 0 }}>Activity</Typography>
            <PillTabs value={tab} options={[PANE_TABS[0], { ...PANE_TABS[1], label: comments ? `Comments (${comments})` : 'Comments' }]} onChange={setTab} variant="segmented" ariaLabel="Task activity" />
          </Box>
          {tab === 'timeline'
            ? <TaskTimeline events={events} />
            : <TaskComments events={events} posting={verbs.isCommenting} onPost={(body) => run(() => verbs.comment(task.uuid, body), 'The comment could not be added.')} />}
        </Box>
      </Box>
      {/* The sheet's footer, below lg only: the list is hidden behind it, so the way back stays in reach. */}
      <Box sx={{ display: { xs: 'flex', lg: 'none' }, justifyContent: 'flex-end', flexShrink: 0, px: 2, py: 1.25, borderTop: `1px solid ${palette.stroke['02']}` }}>
        <CustomButton variant="outline" onClick={onClose}>Close</CustomButton>
      </Box>
    </Box>
  );
}
