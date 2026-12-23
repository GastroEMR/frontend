import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  getEncountersProcedureRetrieveQueryKey,
  useEncountersProcedureCloseCreate,
  useEncountersProcedureCreate,
  useEncountersProcedureRetrieve,
  useEncountersProcedureStepPartialUpdate,
} from '../../../sdk/encounters';
import type { CurrentStepEnum } from '../../../sdk/schemas';
import { invalidateScheduling } from '../../schedule/data/scheduling-cache';

/** What opening an appointment's encounter came to — keyed by the appointment, so a route change never shows the last one. */
type Opened = { appointment: string; uuid: string | null; error: unknown };

/**
 * One procedure appointment's encounter. The route carries the appointment
 * uuid; opening is idempotent (201 first time, 200 after), so the page
 * always POSTs first and reads the encounter it gets back. The server moves
 * the appointment to In progress on every open.
 */
export function useEncounter(appointmentUuid: string) {
  const queryClient = useQueryClient();
  const [opened, setOpened] = useState<Opened | null>(null);
  const current = opened?.appointment === appointmentUuid ? opened : null;
  const encounterUuid = current?.uuid ?? null;
  const open = useEncountersProcedureCreate();
  const detailKey = getEncountersProcedureRetrieveQueryKey(encounterUuid ?? undefined);

  useEffect(() => {
    if (!appointmentUuid) return;
    let cancelled = false;
    open.mutateAsync({ data: { appointment: appointmentUuid } })
      .then((response) => {
        if (cancelled) return;
        queryClient.setQueryData(getEncountersProcedureRetrieveQueryKey(response.data.uuid), response);
        setOpened({ appointment: appointmentUuid, uuid: response.data.uuid, error: null });
        // Every open can move the status (KAN-2079: a reopen after a reschedule), so the Schedule re-reads it.
        void invalidateScheduling(queryClient);
      })
      .catch((error: unknown) => { if (!cancelled) setOpened({ appointment: appointmentUuid, uuid: null, error }); });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- open once per appointment
  }, [appointmentUuid]);

  // The open's response is already in the cache: no refetch on mount; a write's invalidation still re-reads it.
  const detail = useEncountersProcedureRetrieve(encounterUuid ?? '', { query: { enabled: Boolean(encounterUuid), staleTime: 30_000 } });
  const setStep = useEncountersProcedureStepPartialUpdate();
  const close = useEncountersProcedureCloseCreate();

  return {
    encounter: detail.data?.data ?? null,
    // Loading until this appointment's open has answered — never the previous appointment's result.
    isLoading: !current || (Boolean(encounterUuid) && detail.isPending),
    error: current?.error ?? detail.error,
    /** Re-read the header after a document write changed `step_status`. */
    refresh: () => queryClient.invalidateQueries({ queryKey: detailKey }),

    selectStep: async (step: CurrentStepEnum) => {
      if (!encounterUuid) return;
      const response = await setStep.mutateAsync({ uuid: encounterUuid, data: { current_step: step } });
      queryClient.setQueryData(detailKey, response);
    },

    close: async () => {
      if (!encounterUuid) return;
      const response = await close.mutateAsync({ uuid: encounterUuid });
      queryClient.setQueryData(detailKey, response);
      await invalidateScheduling(queryClient);
    },
    isClosing: close.isPending,
  };
}
