import { useEffect, useRef, useState } from 'react';
import { billingSyncJobsRetrieve } from '../../../sdk/billing-claims';
import type { SyncJob } from '../../../sdk/schemas';

const POLL_MS = 1500;
/** A remits sync can run for over a minute against Claim.MD's rate limit; past this the button stops waiting. */
const GIVE_UP_MS = 5 * 60 * 1000;
/** Still queued after this long: no worker is running for its queue (a worker takes its next job within a second), so
 * waiting longer only hides that — the button stops and says so (the API's message names the queue to start). */
const NO_WORKER_MS = 30 * 1000;
const NO_WORKER_MESSAGE = 'No background worker picked up the sync. Ask an administrator to start `manage.py db_worker`.';
/** A poll that fails this many times in a row ends the wait; one blip (network, token refresh) does not. */
const MAX_POLL_FAILURES = 3;

const wait = (ms: number) => new Promise<void>((resolve) => { setTimeout(resolve, ms); });

/**
 * A Sync button. Its endpoint only queues the work (the backend's `db_worker` runs it), so this starts the job,
 * polls it every second or two until it is done, then refreshes what the sync may have changed. Shaped like a
 * mutation (`isPending`, `mutateAsync()` → `{ data: { message } }`); a failed job throws its reason.
 *
 * Leaving the page stops the polling (the job itself keeps running); a click while one is already waiting does nothing.
 */
export function useSyncJob(start: () => Promise<{ data: SyncJob }>, refresh: () => void) {
  const [isPending, setPending] = useState(false);
  const mounted = useRef(true);
  const busy = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  const mutateAsync = async () => {
    if (busy.current) return { data: { message: 'A sync is already running.' } };
    busy.current = true;
    setPending(true);
    try {
      let job = (await start()).data;
      const began = Date.now();
      let failures = 0;
      while (job.status === 'queued' || job.status === 'running') {
        if (!mounted.current) return { data: { message: 'The sync keeps running in the background.' } };
        if (Date.now() - began > GIVE_UP_MS) {
          refresh();
          return { data: { message: 'The sync is still running in the background. Refresh in a moment.' } };
        }
        if (job.status === 'queued' && Date.now() - began > NO_WORKER_MS) {
          throw new Error(job.message || NO_WORKER_MESSAGE);
        }
        await wait(POLL_MS);
        try {
          job = (await billingSyncJobsRetrieve(job.id)).data;
          failures = 0;
        } catch (error) {
          failures += 1;
          if (failures >= MAX_POLL_FAILURES) throw error;
        }
      }
      refresh();
      if (job.status === 'failed') throw new Error(job.message);
      return { data: { message: job.message } };
    } finally {
      busy.current = false;
      if (mounted.current) setPending(false);
    }
  };

  return { isPending, mutateAsync };
}
