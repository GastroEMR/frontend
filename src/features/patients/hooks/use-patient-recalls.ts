import { useTasksRecallsList } from '../../../sdk/tasks';
import type { TasksRecallsListStatus } from '../../../sdk/schemas';
import type { PageParams } from './use-chart-page';

/** One page of a patient's recalls, newest first; `status` is comma-separated display statuses. */
export function usePatientRecalls(patientUuid: string, page: PageParams, status = '') {
  const query = useTasksRecallsList(
    // The API takes a comma-separated list; the generated type only knows one value.
    { patient: patientUuid, ...page, ...(status ? { status: status as TasksRecallsListStatus } : {}) },
    { query: { enabled: !!patientUuid } },
  );
  return {
    rows: query.data?.data.results ?? [],
    isLoading: query.isLoading,
  };
}
