import dayjs from '../../../lib/dayjs';
import type { ChipTone } from '../../settings/components/settings-tone-chip';
import type { PillTabOption } from '../../../components/common';
import type {
  BusinessUnitEnum,
  RecallDisplayStatusEnum,
  TaskDisplayStatusEnum,
  TaskPriorityEnum,
  TaskStatusEnum,
  TaskTypeEnum,
} from '../../../sdk/schemas';
import type { Task, TaskFilters, RecallFilters, TaskTab } from '../types';
import { DATE_FORMAT } from '../../../lib/formatters';

export const TASK_TABS: readonly PillTabOption<TaskTab>[] = [
  { value: 'all', label: 'All Tasks' },
  { value: 'mine', label: 'My Tasks' },
  { value: 'recalls', label: 'Recalls' },
];

/** Reminders are kept apart from recalls: an internal to-do list. Shown only where the sample rows exist. */
export const REMINDERS_TAB: PillTabOption<TaskTab> = { value: 'reminders', label: 'Reminders' };

/** The codes that open each list, as the backend's `TASK_READ` / `RECALL_READ` (tasks/views.py); any one grants. */
const TASK_READ = [
  'tasks.view_tasks', 'chart.view_tasks', 'tasks.work_task',
  'tasks.start_task', 'tasks.reassign_task', 'tasks.complete_task',
] as const;
export const RECALL_READ = ['tasks.view_recalls', 'chart.view_recalls', 'tasks.create_recall', 'chart.add_recall'] as const;

/**
 * The tabs the role can read — a refused list is hidden, never fetched. Task Management's Recalls tab follows
 * `tasks.view_recalls` alone (KAN-2479); a patient's chart (`scoped`) is opened by any of the chart's recall codes too.
 */
export function allowedTabs<T extends { value: TaskTab }>(tabs: readonly T[], can: (required: readonly string[]) => boolean, scoped = false): T[] {
  return tabs.filter((t) => can(t.value === 'recalls' ? (scoped ? RECALL_READ : ['tasks.view_recalls']) : TASK_READ));
}

export const TASK_TYPE_LABELS: Record<TaskTypeEnum, string> = {
  general: 'General',
  clinical: 'Clinical',
  result_review: 'Results',
  prior_authorization: 'Prior authorization',
  referral: 'Referral',
  prescription: 'Prescription',
  billing: 'Billing',
  medical_records: 'Medical records',
  service_document: 'Service document',
  external_document: 'External document',
  failed_fax: 'Failed fax',
};

/** The category the task falls under, as the gGastro task reference names them. */
const TASK_CATEGORY: Partial<Record<TaskTypeEnum, string>> = {
  result_review: 'Results', billing: 'Billing', service_document: 'Service Documents', external_document: 'External Documents',
};
export const taskCategoryLabel = (type: TaskTypeEnum): string => TASK_CATEGORY[type] ?? TASK_TYPE_LABELS[type];

/** Raised by the system: its patient, type and start are fixed, and only the event it answers reopens it. */
export const isAutoTask = (task: Pick<Task, 'type_name'>): boolean => Boolean(task.type_name);

/** An auto-generated task's own Task Type label ("Colonoscopy Review"), else its category. */
export const taskTypeLabel = (task: Pick<Task, 'type_name' | 'task_type'>): string =>
  task.type_name || TASK_TYPE_LABELS[task.task_type];

/** Same trio the patient chart uses for alert priority (`PRIORITY_TONE`). */
export const TASK_PRIORITY_META: Record<TaskPriorityEnum, { label: string; tone: ChipTone }> = {
  high: { label: 'High', tone: 'negative' },
  medium: { label: 'Medium', tone: 'warning' },
  low: { label: 'Low', tone: 'informative' },
};

export const TASK_STATUS_META: Record<TaskDisplayStatusEnum, { label: string; tone: ChipTone }> = {
  open: { label: 'Open', tone: 'info' },
  in_progress: { label: 'In progress', tone: 'brand' },
  completed: { label: 'Completed', tone: 'success' },
  cancelled: { label: 'Cancelled', tone: 'negative' },
  overdue: { label: 'Overdue', tone: 'critical' },
  scheduled: { label: 'Scheduled', tone: 'muted' },
};

/** The design's Location filter: the unit a recall's location belongs to. */
export const RECALL_UNIT_OPTIONS: { key: BusinessUnitEnum; value: string }[] = [
  { key: 'ASC', value: 'ASC' },
  { key: 'Clinic', value: 'Clinic' },
];

export const RECALL_STATUS_META: Record<RecallDisplayStatusEnum, { label: string; tone: ChipTone }> = {
  overdue: { label: 'Overdue', tone: 'critical' },
  due: { label: 'Due', tone: 'caution' },
  upcoming: { label: 'Upcoming', tone: 'info' },
  letter_sent: { label: 'Letter sent', tone: 'brand' },
  booked: { label: 'Booked', tone: 'success' },
  cancelled: { label: 'Cancelled', tone: 'neutral' },
};

export const EMPTY_TASK_FILTERS: TaskFilters = {
  assignedTo: [],
  assignedRoles: [],
  priorities: [],
  types: [],
  statuses: [],
  ownership: [],
  showFuture: false,
  sentByMe: false,
};

/** `?status=open,overdue` (a deep link, e.g. the dashboard's My Open Tasks card) → the status filter; unknown values dropped. */
export const statusesFromParam = (value: string | null): TaskDisplayStatusEnum[] =>
  (value ?? '').split(',').filter((s): s is TaskDisplayStatusEnum => s in TASK_STATUS_META);

export const EMPTY_RECALL_FILTERS: RecallFilters = { providers: [], businessUnits: [], statuses: [] };

export const activeTaskFilterCount = (f: TaskFilters): number =>
  [f.assignedTo, f.assignedRoles, f.priorities, f.types, f.statuses, f.ownership]
    .reduce((n, list) => n + list.length, 0) +
  Number(f.showFuture) + Number(f.sentByMe);

export const activeRecallFilterCount = (f: RecallFilters): number =>
  f.providers.length + f.businessUnits.length + f.statuses.length;

/** "Today" / "Tomorrow" / "Yesterday" / "In 3 days" / "3 days ago", else the date. */
export function dueLabel(iso: string | null | undefined, today = dayjs()): string {
  if (!iso) return '—';
  const due = dayjs(iso);
  const days = due.startOf('day').diff(today.startOf('day'), 'day');
  if (days === 0) return 'Today';
  if (days === 1) return 'Tomorrow';
  if (days === -1) return 'Yesterday';
  if (days > 1 && days <= 7) return `In ${days} days`;
  if (days < -1 && days >= -7) return `${-days} days ago`;
  return due.format(DATE_FORMAT);
}

export type NextStep = 'start' | 'complete' | 'reopen';

/** The one primary verb the panel offers for a stored status. */
export function nextStep(status: TaskStatusEnum): NextStep {
  if (status === 'open') return 'start';
  if (status === 'in_progress') return 'complete';
  return 'reopen';
}

export const NEXT_STEP_LABEL: Record<NextStep, string> = {
  start: 'Start',
  complete: 'Complete',
  reopen: 'Reopen',
};

/** "just now" / "5 min ago" / "3 h ago" / "2 d ago", else the date. */
export function commentWhen(iso: string, now = dayjs()): string {
  const at = dayjs(iso);
  const minutes = now.diff(at, 'minute');
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes} min ago`;
  const hours = now.diff(at, 'hour');
  if (hours < 24) return `${hours} h ago`;
  const days = now.diff(at, 'day');
  if (days < 7) return `${days} d ago`;
  return at.format(DATE_FORMAT);
}

/** The Due quick picks: label → the date it lands on. */
export const DATE_PRESETS: readonly { label: string; days: number }[] = [
  { label: 'Today', days: 0 },
  { label: 'Tomorrow', days: 1 },
  { label: 'In 3 days', days: 3 },
  { label: 'Next week', days: 7 },
];

export const presetDate = (days: number, today = dayjs()): string =>
  today.add(days, 'day').format('YYYY-MM-DD');

export const isUnowned = (task: Task) => !task.assigned_to && Boolean(task.assigned_role);

export const assigneeLabel = (task: Task): string => {
  if (task.assigned_to) return task.assigned_to.full_name;
  if (task.assigned_role) return `Group · ${task.assigned_role.name} (unowned)`;
  return '—';
};

export const patientName = (patient: Task['patient'] | null | undefined): string =>
  patient ? `${patient.first_name} ${patient.last_name}`.trim() : '';

export const RECALL_UNIT_LABEL: Record<string, string> = { WEEK: 'weeks', MONTH: 'months', YEAR: 'years' };

export const recallInterval = (timeframe: number, unit: string): string => {
  const word = RECALL_UNIT_LABEL[unit] ?? unit.toLowerCase();
  return `${timeframe} ${timeframe === 1 ? word.replace(/s$/, '') : word}`;
};
