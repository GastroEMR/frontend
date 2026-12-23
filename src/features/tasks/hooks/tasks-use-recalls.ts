import { useQueryClient } from '@tanstack/react-query';
import dayjs, { type Dayjs } from '../../../lib/dayjs';
import {
  useTasksRecallsBookedCreate,
  useTasksRecallsCreate,
  useTasksRecallsLetterCreate,
  useTasksRecallsLettersCreate,
  useTasksRecallsList,
  useTasksRecallsPartialUpdate,
  useTasksRecallsSendCreate,
  useTasksRecallsTaskCreate,
} from '../../../sdk/tasks';
import type { RecallSend, RecallSendResult, RecallWrite, TasksRecallsListParams } from '../../../sdk/schemas';
import { useMasterServerTable } from '../../settings';
import type { RecallFormValues } from '../components/recall-form-schema';
import type { Recall, RecallFilters, RecallSortKey } from '../types';
import { invalidateTasks } from './tasks-cache';

const API_ORDERING: Record<RecallSortKey, string> = {
  due_date: 'due_date',
  patient: 'patient',
  provider: 'provider',
  status: 'status',
  created_at: 'created_at',
};

const UNIT: Record<string, 'week' | 'month' | 'year'> = { WEEK: 'week', MONTH: 'month', YEAR: 'year' };

/** Today + the recall type's `timeframe × unit`, as the form's date string. */
export function defaultDueDate(
  recallType: { timeframe: number; unit: string } | undefined,
  today: Dayjs = dayjs(),
): string {
  if (!recallType) return '';
  return today.add(recallType.timeframe, UNIT[recallType.unit] ?? 'month').format('YYYY-MM-DD');
}

export function toApiRecall(values: RecallFormValues): RecallWrite {
  return {
    patient: values.patient,
    recall_type: values.recallType,
    provider: values.provider,
    location: values.location || null,
    due_date: values.dueDate,
    note: values.note.trim(),
  };
}

const csv = (values: readonly string[]) => (values.length ? values.join(',') : undefined);
const identity = (row: Recall) => row;

export function useRecalls({ search, filters, patient, enabled = true }: { search: string; filters: RecallFilters; patient?: string; enabled?: boolean }) {
  const queryClient = useQueryClient();
  const table = useMasterServerTable<Recall, Recall, RecallSortKey>({
    search,
    orderingFor: API_ORDERING,
    fromApi: identity,
    extraParams: {
      provider: csv(filters.providers),
      business_unit: csv(filters.businessUnits),
      status: csv(filters.statuses),
      patient,
    },
    useList: (params, options) => useTasksRecallsList(params as TasksRecallsListParams, { query: { ...options.query, enabled } }),
  });

  const create = useTasksRecallsCreate();
  const patch = useTasksRecallsPartialUpdate();
  const letter = useTasksRecallsLetterCreate();
  const letters = useTasksRecallsLettersCreate();
  const send = useTasksRecallsSendCreate();
  const booked = useTasksRecallsBookedCreate();
  const raise = useTasksRecallsTaskCreate();

  const done = () => invalidateTasks(queryClient);

  return {
    ...table,
    createRecall: async (values: RecallFormValues) => {
      await create.mutateAsync({ data: toApiRecall(values) });
      await done();
    },
    updateRecall: async (uuid: string, values: RecallFormValues) => {
      await patch.mutateAsync({ uuid, data: toApiRecall(values) });
      await done();
    },
    cancelRecall: async (uuid: string) => {
      await patch.mutateAsync({ uuid, data: { status: 'cancelled' } });
      await done();
    },
    sendLetter: async (uuid: string) => { await letter.mutateAsync({ uuid }); await done(); },
    sendLetters: async (uuids: string[]) => {
      const response = await letters.mutateAsync({ data: { uuids } });
      await done();
      return (response.data as { sent?: number }).sent ?? uuids.length;
    },
    /** Email and/or fax the edited letter; how each way went. */
    sendLetterBy: async (uuid: string, data: RecallSend) => {
      const response = await send.mutateAsync({ uuid, data });
      await done();
      return response.data as RecallSendResult;
    },
    markBooked: async (uuid: string) => { await booked.mutateAsync({ uuid, data: {} }); await done(); },
    raiseTask: async (uuid: string) => {
      const response = await raise.mutateAsync({ uuid, data: {} });
      await done();
      return response.data;
    },
    isBusy: [patch, letter, letters, booked, raise].some((m) => m.isPending),
  };
}
