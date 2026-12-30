import type {
  Recall as ApiRecall,
  Task as ApiTask,
  TaskEvent as ApiTaskEvent,
  TaskDisplayStatusEnum,
  TaskPriorityEnum,
  TaskTypeEnum,
  RecallDisplayStatusEnum,
  BusinessUnitEnum,
} from '../../sdk/schemas';

/**
 * The API rows are the feature's rows: nothing here reads a field under a
 * different name, so a mapping layer would only be a second spelling to drift.
 */
export type Task = ApiTask;
export type TaskEvent = ApiTaskEvent;
export type Recall = ApiRecall;

/** `reminders` is the staff's own to-do list (a design on sample rows): Task Management only. */
export type TaskTab = 'all' | 'mine' | 'recalls' | 'reminders';

export type TaskSortKey = 'priority' | 'due_date' | 'status' | 'subject' | 'created_at';
export type RecallSortKey = 'due_date' | 'patient' | 'provider' | 'status' | 'created_at';

export type TaskOwnership = 'unowned' | 'mine' | 'other';

export interface TaskFilters {
  assignedTo: string[];
  assignedRoles: string[];
  priorities: TaskPriorityEnum[];
  types: TaskTypeEnum[];
  statuses: TaskDisplayStatusEnum[];
  ownership: TaskOwnership[];
  showFuture: boolean;
  /** My Tasks only: the tasks I sent instead of the ones I hold. */
  sentByMe: boolean;
}

export interface RecallFilters {
  providers: string[];
  /** ASC / Clinic — the design's Location filter. */
  businessUnits: BusinessUnitEnum[];
  statuses: RecallDisplayStatusEnum[];
}

/** A person or a group a task can go to. `id` is the user's or the role's uuid. */
export interface Recipient {
  kind: 'user' | 'role';
  id: string;
  name: string;
}
