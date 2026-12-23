import { useQueryClient } from '@tanstack/react-query';
import { useTasksCreate, useTasksDestroy, useTasksList, useTasksPartialUpdate } from '../../../sdk/tasks';
import type { PatchedTaskWrite, TaskCreate, TaskPriorityEnum, TasksListParams, TaskTypeEnum } from '../../../sdk/schemas';
import { useMasterServerTable } from '../../settings';
import type { TaskFormValues } from '../components/task-form-schema';
import { isAutoTask } from '../constants/tasks-constants';
import type { Task, TaskFilters, TaskSortKey, TaskTab } from '../types';
import { invalidateTasks } from './tasks-cache';

const API_ORDERING: Record<TaskSortKey, string> = {
  priority: 'priority',
  due_date: 'due_date',
  status: 'status',
  subject: 'subject',
  created_at: 'created_at',
};

const csv = (values: readonly string[]) => (values.length ? values.join(',') : undefined);

/** Tab + filter panel → the list's query params. Only what is set is sent. */
export function taskListParams(tab: TaskTab, f: TaskFilters): Record<string, string | boolean | undefined> {
  return {
    mine: tab === 'mine' && !f.sentByMe ? true : undefined,
    sent_by_me: tab === 'mine' && f.sentByMe ? true : undefined,
    assigned_to: csv(f.assignedTo),
    assigned_role: csv(f.assignedRoles),
    priority: csv(f.priorities),
    task_type: csv(f.types),
    status: csv(f.statuses),
    ownership: csv(f.ownership),
    // All Tasks lists every status, the scheduled ones too; My Tasks keeps them behind the checkbox.
    include_future: tab === 'all' || f.showFuture || undefined,
  };
}

/** Edit values → the PATCH body (W5 facts). */
export function toApiTaskPatch(values: TaskFormValues): Required<Pick<PatchedTaskWrite, 'subject' | 'message' | 'task_type' | 'priority' | 'patient' | 'start_date' | 'due_date'>> {
  return {
    subject: values.subject.trim(),
    message: values.message.trim(),
    task_type: values.taskType as TaskTypeEnum,
    priority: values.priority as TaskPriorityEnum,
    patient: values.patient || null,
    start_date: values.startDate,
    due_date: values.dueDate || null,
  };
}

/** New Task values → the fan-out body (W1). */
export function toApiTaskCreate(values: TaskFormValues): TaskCreate {
  return {
    ...toApiTaskPatch(values),
    recipients: values.recipients.map((key) => {
      const [kind, id] = key.split(':');
      return kind === 'role' ? { role: id } : { user: id };
    }),
  };
}

const identity = (row: Task) => row;

/** `patient` narrows every tab to one chart (the patient chart's Tasks section). */
export function useTasks({ tab, search, filters, patient, enabled = true }: { tab: TaskTab; search: string; filters: TaskFilters; patient?: string; enabled?: boolean }) {
  const queryClient = useQueryClient();
  const table = useMasterServerTable<Task, Task, TaskSortKey>({
    search,
    orderingFor: API_ORDERING,
    fromApi: identity,
    extraParams: { ...taskListParams(tab, filters), patient },
    useList: (params, options) => useTasksList(params as TasksListParams, { query: { ...options.query, enabled } }),
  });

  const create = useTasksCreate();
  const patch = useTasksPartialUpdate();
  const destroy = useTasksDestroy();

  const createTasks = async (values: TaskFormValues): Promise<Task[]> => {
    const response = await create.mutateAsync({ data: toApiTaskCreate(values) });
    await invalidateTasks(queryClient);
    return response.data;
  };

  const updateTask = async (task: Task, values: TaskFormValues) => {
    // A system task's patient, type and start belong to the event that raised it.
    const full = toApiTaskPatch(values);
    const { subject, message, priority, due_date } = full;
    const data = isAutoTask(task) ? { subject, message, priority, due_date } : full;
    await patch.mutateAsync({ uuid: task.uuid, data });
    await invalidateTasks(queryClient, task.uuid);
  };

  const deleteTask = async (uuid: string) => {
    await destroy.mutateAsync({ uuid });
    await invalidateTasks(queryClient, uuid);
  };

  // The table keeps the previous rows on screen while a new filter loads; say it is loading instead of passing them off as the result.
  return { ...table, isLoading: table.isLoading || table.isStale, createTasks, updateTask, deleteTask, isDeleting: destroy.isPending };
}
