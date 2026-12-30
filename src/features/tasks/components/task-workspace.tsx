import { useCallback, useMemo, useState, type ReactElement, type ReactNode } from 'react';
import { Badge, Box, Popover } from '@mui/material';
import { useSearchParams } from 'react-router-dom';
import {
  ConfirmationPopUp,
  CustomButton,
  CustomCheckbox,
  CustomSearchFilter,
  MaterialSymbol,
  PillTabs,
  listFilterPopoverPaperSx,
  listPageSx,
  listTableRegionSx,
  listToolbarActionsSx,
  listToolbarSx,
} from '../../../components/common';
import { useSnackbar } from '../../../hooks/use-snackbar';
import { describeApiError } from '../../../lib/api-error';
import PermissionGate from '../../auth/components/permission-gate';
import { usePermissionCheck } from '../../auth/hooks/use-permissions';
import RecallFiltersPanel from './recall-filters-panel';
import RecallFormDrawer from './recall-form-drawer';
import RecallLettersDialog from './recall-letters-dialog';
import RecallOutreach, { OUTREACH_PARAM } from './recall-outreach';
import RecallSendDialog from './recall-send-dialog';
import RecallTable from './recall-table';
import RemindersList from './reminders-list';
import TaskDetailPanel from './task-detail-panel';
import TaskFiltersPanel from './task-filters-panel';
import TaskFormDialog from './task-form-dialog';
import TaskReassignDialog from './task-reassign-dialog';
import TaskStepDialog, { type StepVerb } from './task-step-dialog';
import TaskTable from './task-table';
import TaskWorklistCard from './task-worklist-card';
import {
  activeRecallFilterCount,
  activeTaskFilterCount,
  allowedTabs,
  EMPTY_RECALL_FILTERS,
  EMPTY_TASK_FILTERS,
  REMINDERS_TAB,
  statusesFromParam,
  TASK_TABS,
} from '../constants/tasks-constants';
import { useRecalls } from '../hooks/tasks-use-recalls';
import { HAS_RECALL_OUTREACH } from '../hooks/use-recall-outreach';
import { HAS_REMINDERS } from '../hooks/use-reminders';
import { useTaskSummary } from '../hooks/tasks-use-summary';
import { useTaskDetail, useTaskVerbs } from '../hooks/tasks-use-task-detail';
import { useTasks } from '../hooks/tasks-use-tasks';
import type { AutoCompleteOption } from '../../../components/common';
import type { Recall, Task, TaskFilters, TaskTab } from '../types';

/** The chart's two tabs (design): one patient's tasks, and their recalls. */
const CHART_TABS: { value: TaskTab; label: string }[] = [
  { value: 'all', label: 'Tasks' },
  { value: 'recalls', label: 'Recalls' },
];

const isTab = (value: string | null): value is TaskTab => value === 'all' || value === 'mine' || value === 'recalls' || value === 'reminders';

/**
 * Task Management: All Tasks / My Tasks and Recalls — list, view drawer,
 * add/edit drawers. The Task Management page renders it for the practice;
 * the patient chart renders it with `patient`, which narrows every list to
 * that chart and fixes the patient on the add forms.
 */
export default function TaskWorkspace({
  patient,
  frame,
  only,
}: {
  patient?: AutoCompleteOption;
  /** Just this view, without the others' tabs — Settings → Reports shows the recalls alone (change request #43). */
  only?: TaskTab;
  /** Lays out the tabs, the actions and the list — the chart's own module frame. The page's toolbar otherwise. */
  frame?: (parts: { tabs: ReactNode; actions: ReactNode; body: ReactNode }) => ReactNode;
}) {
  const [params, setParams] = useSearchParams();
  const { showSuccess, showError, snackbar } = useSnackbar();

  const can = usePermissionCheck();
  const scoped = Boolean(patient);
  const tabs = useMemo(
    () => allowedTabs(scoped ? CHART_TABS : HAS_REMINDERS ? [...TASK_TABS, REMINDERS_TAB] : TASK_TABS, can, scoped).filter((t) => !only || t.value === only),
    [scoped, can, only],
  );
  const asked = params.get('tab');
  // A tab the role cannot read falls back to the first one it can (the nav gate guarantees one).
  const tab: TaskTab = isTab(asked) && tabs.some((t) => t.value === asked) ? asked : (tabs[0]?.value ?? 'all');
  const canTasks = tabs.some((t) => t.value !== 'recalls');
  const canRecalls = tabs.some((t) => t.value === 'recalls');
  const viewingId = tab === 'recalls' || tab === 'reminders' ? null : params.get('task');
  const setTab = (next: TaskTab) => setParams({ tab: next });
  const view = useCallback(
    (uuid: string | null, onTab: TaskTab = tab) => setParams(uuid ? { tab: onTab, task: uuid } : { tab: onTab }),
    [setParams, tab],
  );
  const closePane = useCallback(() => view(null), [view]);

  // Each tab keeps its own search and filters (W8).
  const [search, setSearch] = useState<Record<TaskTab, string>>({ all: '', mine: '', recalls: '', reminders: '' });
  // A deep link's `?status=` seeds the landing tab's filter once; the panel can clear it.
  const [taskFilters, setTaskFilters] = useState<Record<'all' | 'mine', TaskFilters>>(() => {
    const seeded = { ...EMPTY_TASK_FILTERS, statuses: statusesFromParam(params.get('status')) };
    return { all: tab === 'all' ? seeded : EMPTY_TASK_FILTERS, mine: tab === 'mine' ? seeded : EMPTY_TASK_FILTERS };
  });
  const [recallFilters, setRecallFilters] = useState(EMPTY_RECALL_FILTERS);
  const [filterAnchor, setFilterAnchor] = useState<HTMLElement | null>(null);

  const { summary } = useTaskSummary();
  // The chart hides finished work until asked (design: "Show completed").
  const [showCompleted, setShowCompleted] = useState(false);
  const taskTab = tab === 'mine' ? 'mine' : 'all';
  const tasks = useTasks({
    tab: taskTab,
    search: search[taskTab],
    filters: scoped && !showCompleted ? { ...taskFilters[taskTab], statuses: ['open', 'in_progress', 'overdue'] } : taskFilters[taskTab],
    patient: patient?.key,
    enabled: canTasks,
  });
  const recalls = useRecalls({ search: search.recalls, filters: recallFilters, patient: patient?.key, enabled: canRecalls });
  const detail = useTaskDetail(viewingId);
  const verbs = useTaskVerbs();

  const [taskForm, setTaskForm] = useState<{ open: boolean; editing: Task | null }>({ open: false, editing: null });
  const [recallForm, setRecallForm] = useState<{ open: boolean; editing: Recall | null }>({ open: false, editing: null });
  const [step, setStep] = useState<{ verb: StepVerb; task: Task } | null>(null);
  const [reassigning, setReassigning] = useState<Task | null>(null);
  const [deleting, setDeleting] = useState<Task | null>(null);
  const [cancellingRecall, setCancellingRecall] = useState<Recall | null>(null);
  const [lettering, setLettering] = useState<Recall[]>([]);
  const [sendingLetter, setSendingLetter] = useState<Recall | null>(null);

  const attempt = async (action: () => Promise<void>, ok: string, fallback: string) => {
    try { await action(); showSuccess(ok); } catch (error) { showError(describeApiError(error, fallback)); }
  };

  // Task Management's Recalls list: searching and filtering is its own code, and Add Recall is `create_recall` alone
  // (the chart's Add recall belongs to the chart's list). The patient chart keeps its own scope (KAN-2479).
  const recallsPage = tab === 'recalls' && !scoped;
  // The outreach agent sits above that list, and its screens replace it: search, filters and Add Recall act on the list only.
  const hasOutreach = HAS_RECALL_OUTREACH && recallsPage && !only;
  const outreachOpen = hasOutreach && params.has(OUTREACH_PARAM);
  const searchGated = (node: ReactElement<{ disabled?: boolean; fullWidth?: boolean }>) => (recallsPage ? <PermissionGate permission="tasks.search_recalls">{node}</PermissionGate> : node);
  const filterCount = tab === 'recalls' ? activeRecallFilterCount(recallFilters) : activeTaskFilterCount(taskFilters[taskTab]);
  const tabsNode = <PillTabs value={tab} options={tabs} onChange={setTab} ariaLabel="Task views" variant="track" />;
  const actionsNode = (
    <>
      {/* Phones: the search keeps a whole row of its own (doubled class beats a `fillRow` bar's equal-share rule). */}
      <Box sx={{ width: { xs: '100%', sm: 'auto' }, '&&': { flex: { xs: '1 0 100%', sm: 'none' } } }}>
      {searchGated(
      <CustomSearchFilter
        key={tab}
        // The table's own column labels the server's `search` matches; in a chart the patient is already fixed (KAN-2036).
        textData={{
          placeholder: tab === 'recalls'
            ? (scoped ? 'Search by Due for' : 'Search by Patient or Due for')
            : (scoped ? 'Search by Task or Subject' : 'Search by Task, Patient or Subject'),
        }}
        onSearch={(value) => setSearch((s) => ({ ...s, [tab]: value }))}
        hasStartSearchIcon
        width={{ xs: '100%', sm: '280px' }}
      />
      )}
      </Box>
      {scoped && tab !== 'recalls' && (
        // A div, so a `fillRow` bar can give it half the row (the checkbox itself is a <label>).
        <Box sx={{ display: 'flex', alignItems: 'center' }}>
          <CustomCheckbox label="Show completed" checked={showCompleted} onChange={setShowCompleted} />
        </Box>
      )}
      {!scoped && (
      <Badge badgeContent={filterCount} color="primary" invisible={filterCount === 0} sx={{ '& .MuiBadge-badge': { fontSize: 10, height: 16, minWidth: 16 } }}>
        {searchGated(
          <CustomButton variant="outline" icon={<MaterialSymbol name="filter_alt" size={16} />} onClick={(e) => setFilterAnchor(e.currentTarget)} aria-label={filterCount ? `Filters, ${filterCount} applied` : 'Filters'}>
            Filters
          </CustomButton>,
        )}
      </Badge>
      )}
      <PermissionGate permission={tab === 'recalls' ? (scoped ? ['tasks.create_recall', 'chart.add_recall'] : 'tasks.create_recall') : scoped ? 'chart.create_task' : 'tasks.create_task'}>
        <CustomButton size={scoped ? 'sm' : undefined} icon={<MaterialSymbol name="add" size={16} />} onClick={() => (tab === 'recalls' ? setRecallForm({ open: true, editing: null }) : setTaskForm({ open: true, editing: null }))}>
          {scoped ? (tab === 'recalls' ? 'New recall' : 'New task') : tab === 'recalls' ? 'Add Recall' : 'Add Task'}
        </CustomButton>
      </PermissionGate>
    </>
  );
  const recallTable = (
    <RecallTable
      compact={scoped}
      rows={recalls.visibleRows}
      page={recalls.page}
      totalPages={recalls.totalPages}
      totalRows={recalls.totalRows}
      rowsPerPage={recalls.rowsPerPage}
      loading={recalls.isLoading}
      searched={search[tab].trim() !== ''}
      filtered={filterCount > 0}
      error={recalls.isError}
      directionFor={recalls.directionFor}
      onToggleSort={recalls.handleToggleSort}
      onPageChange={recalls.handlePageChange}
      onRowsPerPageChange={recalls.handleRowsPerPageChange}
      onEdit={(r) => setRecallForm({ open: true, editing: r })}
      onSendLetter={setSendingLetter}
      onMarkBooked={(r) => void attempt(() => recalls.markBooked(r.uuid), 'Recall marked as booked successfully.', 'The recall could not be updated.')}
      onCreateTask={(r) => void attempt(async () => { const task = await recalls.raiseTask(r.uuid); view(task.uuid, 'all'); }, 'Task added successfully.', 'The task could not be added.')}
      onOpenTask={(r) => r.open_task && view(r.open_task.uuid, 'all')}
      onCancel={setCancellingRecall}
    />
  );
  const bodyNode = (
    <>
    {tab === 'reminders' ? <RemindersList /> : tab === 'recalls' ? (
      hasOutreach ? <RecallOutreach onSuccess={showSuccess}>{recallTable}</RecallOutreach> : recallTable
    ) : (
      <TaskWorklistCard
        onClose={closePane}
        pane={viewingId ? (
          <TaskDetailPanel
            detail={detail}
            verbs={verbs}
            onClose={closePane}
            onEdit={(t) => setTaskForm({ open: true, editing: t })}
            onStep={(verb) => detail.task && setStep({ verb, task: detail.task })}
            onReassign={() => detail.task && setReassigning(detail.task)}
            onDelete={() => detail.task && setDeleting(detail.task)}
            onError={showError}
          />
        ) : null}
        table={
          <TaskTable
            compact={scoped}
            tab={taskTab}
            rows={tasks.visibleRows}
            page={tasks.page}
            totalPages={tasks.totalPages}
            totalRows={tasks.totalRows}
            rowsPerPage={tasks.rowsPerPage}
            loading={tasks.isLoading}
            searched={search[tab].trim() !== ''}
            filtered={filterCount > 0}
            error={tasks.isError}
            openTaskId={viewingId}
            directionFor={tasks.directionFor}
            onToggleSort={tasks.handleToggleSort}
            onPageChange={tasks.handlePageChange}
            onRowsPerPageChange={tasks.handleRowsPerPageChange}
            onView={(t) => view(t.uuid)}
            onEdit={(t) => setTaskForm({ open: true, editing: t })}
            onStart={(t) => setStep({ verb: 'start', task: t })}
            onComplete={(t) => setStep({ verb: 'complete', task: t })}
            onCancel={(t) => setStep({ verb: 'cancel', task: t })}
            onReopen={(t) => void attempt(() => verbs.reopen(t.uuid), 'Task reopened successfully.', 'The task could not be reopened.')}
            onClaim={(t) => void attempt(() => verbs.claim(t.uuid), 'Task assigned to you successfully.', 'The task could not be assigned.')}
            onReassign={setReassigning}
            onDelete={setDeleting}
          />
        }
      />
    )}
    </>
  );

  return (
    <>
      {frame ? (
        frame({ tabs: tabsNode, actions: actionsNode, body: bodyNode })
      ) : (
        <Box sx={listPageSx}>
          <Box sx={listToolbarSx}>
            {tabsNode}
            <Box
              sx={[
                listToolbarActionsSx,
                {
                  // Phones: search on its own row, then Filters and Add Task sharing the next at equal width and
                  // height (the Badge wraps Filters; CustomButton is <div><button/></div>).
                  '@media (max-width:599.95px)': {
                    alignItems: 'stretch',
                    '& > div, & > .MuiBadge-root': { flex: '1 1 0', minWidth: 0, display: 'flex' },
                    '& .MuiBadge-root > div': { flex: 1, minWidth: 0 },
                    // After the search only, so the search box's own clear button is left alone.
                    '& > :not(:first-child) button': { width: '100%', height: '100%' },
                  },
                },
              ]}
            >
              {outreachOpen || tab === 'reminders' ? null : actionsNode}
            </Box>
          </Box>
          <Box sx={listTableRegionSx}>{bodyNode}</Box>
        </Box>
      )}

      <Popover open={filterAnchor !== null} anchorEl={filterAnchor} onClose={() => setFilterAnchor(null)} anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }} transformOrigin={{ vertical: 'top', horizontal: 'left' }} slotProps={{ paper: { sx: listFilterPopoverPaperSx } }}>
        {tab === 'recalls' ? (
          <RecallFiltersPanel filters={recallFilters} onChange={setRecallFilters} onDone={() => setFilterAnchor(null)} />
        ) : (
          <TaskFiltersPanel tab={taskTab} summary={summary} filters={taskFilters[taskTab]} onChange={(next) => setTaskFilters((f) => ({ ...f, [taskTab]: next }))} onDone={() => setFilterAnchor(null)} />
        )}
      </Popover>

      <TaskFormDialog
        patient={patient}
        open={taskForm.open}
        editing={taskForm.editing}
        onClose={() => setTaskForm({ open: false, editing: null })}
        onSubmit={async (values) => {
          if (taskForm.editing) {
            await tasks.updateTask(taskForm.editing, values);
            showSuccess('Task updated successfully.');
          } else {
            const rows = await tasks.createTasks(values);
            showSuccess(rows.length === 1 ? 'Task added successfully.' : `${rows.length} tasks added successfully.`);
          }
        }}
      />

      <TaskStepDialog
        verb={step?.verb ?? null}
        task={step?.task ?? null}
        onClose={() => setStep(null)}
        onConfirm={async (verb, comment) => {
          const task = step?.task;
          if (!task) return;
          await attempt(
            () => verbs[verb](task.uuid, comment),
            verb === 'start' ? 'Task started successfully.' : verb === 'complete' ? 'Task completed successfully.' : 'Task cancelled successfully.',
            'The task could not be updated.',
          );
        }}
      />

      <TaskReassignDialog
        task={reassigning}
        onClose={() => setReassigning(null)}
        onConfirm={async (to, note) => {
          const task = reassigning;
          if (!task) return;
          await attempt(() => verbs.reassign(task.uuid, to, note), 'Task reassigned successfully.', 'The task could not be reassigned.');
        }}
      />

      <ConfirmationPopUp
        open={deleting !== null}
        onClose={() => setDeleting(null)}
        loading={tasks.isDeleting}
        destructive
        title="Delete Task?"
        confirmLabel="Delete"
        message="Are you sure you want to delete this task? Its timeline and comments are removed with it."
        onConfirm={async () => {
          const task = deleting;
          if (!task) return;
          await attempt(async () => { await tasks.deleteTask(task.uuid); if (viewingId === task.uuid) view(null); }, 'Task deleted successfully.', 'The task could not be deleted.');
          setDeleting(null);
        }}
      />

      <RecallFormDrawer
        patient={patient}
        key={recallForm.editing?.uuid ?? 'new'}
        open={recallForm.open}
        editing={recallForm.editing}
        onClose={() => setRecallForm({ open: false, editing: null })}
        onSubmit={async (values) => {
          if (recallForm.editing) {
            await recalls.updateRecall(recallForm.editing.uuid, values);
            showSuccess('Recall updated successfully.');
          } else {
            await recalls.createRecall(values);
            showSuccess('Recall added successfully.');
          }
        }}
      />

      <RecallLettersDialog
        recalls={lettering}
        onClose={() => setLettering([])}
        onPrinted={(rows) => attempt(async () => {
          if (rows.length === 1) await recalls.sendLetter(rows[0].uuid);
          else await recalls.sendLetters(rows.map((r) => r.uuid));
        }, rows.length === 1 ? 'Letter sent successfully.' : `${rows.length} letters sent successfully.`, 'The letters could not be marked as sent.')}
      />

      <RecallSendDialog
        recall={sendingLetter}
        onClose={() => setSendingLetter(null)}
        onSend={async (data) => {
          if (!sendingLetter) return null;
          try {
            const { routes } = await recalls.sendLetterBy(sendingLetter.uuid, data);
            const failed = routes.filter((r) => r.status === 'FAILED');
            const why = failed.map((r) => `${r.via === 'fax' ? 'Fax' : 'Email'} not sent${r.error ? `: ${r.error}` : ''}`).join(' · ');
            // Every way failed: nothing went out, so the dialog stays open with the edits.
            if (failed.length === routes.length) return why;
            if (failed.length) showError(why); else showSuccess('Letter sent successfully.');
            return null;
          } catch (error) {
            return describeApiError(error, 'The letter could not be sent.');
          }
        }}
      />

      <ConfirmationPopUp
        open={cancellingRecall !== null}
        onClose={() => setCancellingRecall(null)}
        loading={recalls.isBusy}
        destructive
        title="Cancel Recall?"
        confirmLabel="Cancel Recall"
        message="Are you sure you want to cancel this recall? The patient will no longer be chased for it."
        onConfirm={async () => {
          const recall = cancellingRecall;
          if (!recall) return;
          await attempt(() => recalls.cancelRecall(recall.uuid), 'Recall cancelled successfully.', 'The recall could not be cancelled.');
          setCancellingRecall(null);
        }}
      />

      {snackbar}
    </>
  );
}
