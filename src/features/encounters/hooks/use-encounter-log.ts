import { useQueryClient } from '@tanstack/react-query';
import {
  getEncountersProcedureLogsListQueryKey,
  getEncountersProcedureRetrieveQueryKey,
  useEncountersProcedureLogsCreate,
  useEncountersProcedureLogsDestroy,
  useEncountersProcedureLogsEndCreate,
  useEncountersProcedureLogsList,
  useEncountersProcedureLogsUpdate,
} from '../../../sdk/encounters';
import { invalidateComplications } from '../../complications/hooks/complications-cache';
import type { LogKey, LogRow } from '../constants/logs';

type ListResponse = { data: unknown; status: number; headers: Headers };

/**
 * One log table of an encounter: the rows (a timeline, unpaged, in clinical-time order) and the four writes. A write
 * puts the row the server answered with straight into the list, so the dialog closes at once; the log and the
 * encounter header (whose `step_status` a first row moves) are then re-read in the background — the log to place
 * the row by its time, since a log is ordered by when things happened, not when they were typed.
 */
export function useEncounterLog(encounterUuid: string, logKey: LogKey) {
  const queryClient = useQueryClient();
  const key = getEncountersProcedureLogsListQueryKey(encounterUuid, logKey);
  const query = useEncountersProcedureLogsList(encounterUuid, logKey);
  const create = useEncountersProcedureLogsCreate();
  const update = useEncountersProcedureLogsUpdate();
  const destroy = useEncountersProcedureLogsDestroy();
  const end = useEncountersProcedureLogsEndCreate();

  /** Rewrite the cached rows now; re-read the log and the header behind it. */
  const settle = async (change: (rows: LogRow[]) => LogRow[]) => {
    queryClient.setQueryData<ListResponse>(key, (old) => (old ? { ...old, data: change((old.data ?? []) as LogRow[]) } : old));
    void queryClient.invalidateQueries({ queryKey: key });
    void queryClient.invalidateQueries({ queryKey: getEncountersProcedureRetrieveQueryKey(encounterUuid) });
    // Every encounter complication is mirrored in the Complications Tracker.
    if (logKey === 'complications') void invalidateComplications(queryClient);
  };
  // The generic endpoint types a row as the union of every log's shape; this log's rows are read by key.
  const asRow = (data: unknown) => data as LogRow;
  const replace = (row: LogRow) => (rows: LogRow[]) => rows.map((r) => (r.uuid === row.uuid ? row : r));

  return {
    rows: (query.data?.data ?? []) as unknown as LogRow[],
    isLoading: query.isPending,
    error: query.error,
    add: async (data: Record<string, unknown>) => {
      const row = asRow((await create.mutateAsync({ uuid: encounterUuid, logKey, data })).data);
      await settle((rows) => [...rows, row]);
      return row;
    },
    edit: async (rowUuid: string, data: Record<string, unknown>) => {
      const row = asRow((await update.mutateAsync({ uuid: encounterUuid, logKey, rowUuid, data })).data);
      await settle(replace(row));
      return row;
    },
    remove: async (rowUuid: string) => {
      await destroy.mutateAsync({ uuid: encounterUuid, logKey, rowUuid });
      await settle((rows) => rows.filter((r) => r.uuid !== rowUuid));
    },
    end: async (rowUuid: string, data: Record<string, unknown>) => {
      const row = asRow((await end.mutateAsync({ uuid: encounterUuid, logKey, rowUuid, data })).data);
      await settle(replace(row));
      return row;
    },
    isSaving: create.isPending || update.isPending,
    isRemoving: destroy.isPending,
    isEnding: end.isPending,
  };
}
