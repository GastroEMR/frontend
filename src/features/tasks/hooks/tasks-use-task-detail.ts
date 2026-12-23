import { useQueryClient } from '@tanstack/react-query';
import {
  useTasksCancelCreate,
  useTasksClaimCreate,
  useTasksCommentsCreate,
  useTasksCompleteCreate,
  useTasksEventsList,
  useTasksPartialUpdate,
  useTasksReassignCreate,
  useTasksReopenCreate,
  useTasksRetrieve,
  useTasksStartCreate,
  getTasksEventsListQueryKey,
} from '../../../sdk/tasks';
import type { PatchedTaskWrite } from '../../../sdk/schemas';
import type { Recipient } from '../types';
import { invalidateTasks } from './tasks-cache';

/**
 * Every verb on a task, keyed by uuid at call time — so a row menu can act on
 * a row that is not the one open in the panel. Each invalidates the list, the
 * badges and (when open) the detail + events.
 */
export function useTaskVerbs() {
  const queryClient = useQueryClient();
  const start = useTasksStartCreate();
  const complete = useTasksCompleteCreate();
  const cancel = useTasksCancelCreate();
  const reopen = useTasksReopenCreate();
  const claim = useTasksClaimCreate();
  const reassign = useTasksReassignCreate();
  const comment = useTasksCommentsCreate();
  const patch = useTasksPartialUpdate();

  const done = (uuid: string) => invalidateTasks(queryClient, uuid);
  /** A verb: fire the mutation for `uuid`, then refresh what it touched. */
  const after = <D,>(m: { mutateAsync: (args: { uuid: string; data: D }) => Promise<unknown> }) =>
    async (uuid: string, data: D) => { await m.mutateAsync({ uuid, data }); await done(uuid); };
  const bare = (m: { mutateAsync: (args: { uuid: string }) => Promise<unknown> }) =>
    async (uuid: string) => { await m.mutateAsync({ uuid }); await done(uuid); };
  const note = (m: { mutateAsync: (args: { uuid: string; data: { comment: string } }) => Promise<unknown> }) =>
    async (uuid: string, comment = '') => after(m)(uuid, { comment });

  return {
    busy: [start, complete, cancel, reopen, claim, reassign, patch].some((m) => m.isPending),
    isCommenting: comment.isPending,
    start: note(start),
    complete: note(complete),
    cancel: note(cancel),
    reopen: bare(reopen),
    claim: bare(claim),
    reassign: async (uuid: string, to: Recipient, note = '') => after(reassign)(uuid, { [to.kind]: to.id, note }),
    /** Only the thread requeries, so the composer keeps its caret. */
    comment: async (uuid: string, body: string) => {
      await comment.mutateAsync({ uuid, data: { body } });
      await queryClient.invalidateQueries({ queryKey: getTasksEventsListQueryKey(uuid) });
    },
    editFact: after<PatchedTaskWrite>(patch),
  };
}

export type TaskVerbs = ReturnType<typeof useTaskVerbs>;

/**
 * The docked panel's data. It reads the detail and events queries — never a
 * copy of the row from the list — so the list, the panel and the badges all
 * repaint from the same invalidation.
 */
export function useTaskDetail(uuid: string | null) {
  const enabled = Boolean(uuid);
  const detail = useTasksRetrieve(uuid ?? '', { query: { enabled } });
  const events = useTasksEventsList(uuid ?? '', { query: { enabled } });
  return {
    task: detail.data?.data ?? null,
    events: events.data?.data ?? [],
    isLoading: enabled && detail.isLoading,
    isError: detail.isError,
  };
}
