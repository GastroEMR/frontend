import { useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  getEncountersProcedureLogsListQueryKey,
  getEncountersProcedureReportRetrieveQueryKey,
  getEncountersProcedureRetrieveQueryKey,
  useEncountersProcedureReportFindingsCreate,
  useEncountersProcedureReportFindingsDestroy,
  useEncountersProcedureReportFindingsUpdate,
  useEncountersProcedureReportPhotosCreate,
  useEncountersProcedureReportPhotosDestroy,
  useEncountersProcedureReportRetrieve,
  useEncountersProcedureReportSignCreate,
  useEncountersProcedureReportSignDestroy,
  useEncountersProcedureReportUpdate,
} from '../../../sdk/encounters';
import type { EncountersProcedureReportRetrieveKind, ProcedureReport } from '../../../sdk/schemas';
import type { FindingValues, ReportRow } from '../constants/report';

export type ReportKind = EncountersProcedureReportRetrieveKind;

/** The tab a report opens on — the encounter's own kind, colonoscopy for an "other" procedure (the server's `default_report_kind`). */
export const defaultReportKind = (encounter: { procedure_kind: string }): ReportKind =>
  (encounter.procedure_kind === 'other' ? 'colonoscopy' : encounter.procedure_kind) as ReportKind;

/**
 * One report tab (`kind`; omitted, the encounter's own) and every write to it; each write re-reads the report
 * and the encounter header. Finding / photo edits find their row by uuid, so they carry no kind.
 */
export function useProcedureReport(encounterUuid: string, kind?: ReportKind) {
  const queryClient = useQueryClient();
  const params = kind ? { kind } : undefined;
  const key = getEncountersProcedureReportRetrieveQueryKey(encounterUuid, params);
  const query = useEncountersProcedureReportRetrieve(encounterUuid, params);
  const update = useEncountersProcedureReportUpdate();
  const sign = useEncountersProcedureReportSignCreate();
  const unsign = useEncountersProcedureReportSignDestroy();
  const addFinding = useEncountersProcedureReportFindingsCreate();
  const editFinding = useEncountersProcedureReportFindingsUpdate();
  const removeFinding = useEncountersProcedureReportFindingsDestroy();
  const addPhoto = useEncountersProcedureReportPhotosCreate();
  const removePhoto = useEncountersProcedureReportPhotosDestroy();

  const settle = async (response?: NonNullable<typeof query.data>) => {
    if (response) queryClient.setQueryData(key, response);
    else await queryClient.invalidateQueries({ queryKey: key });
    await queryClient.invalidateQueries({ queryKey: getEncountersProcedureRetrieveQueryKey(encounterUuid) });
  };
  /** A finding write may add, move or remove the specimen its tissue makes (change request #22): re-read the biopsies too. */
  const settleFinding = async () => {
    await settle();
    await queryClient.invalidateQueries({ queryKey: getEncountersProcedureLogsListQueryKey(encounterUuid, 'specimens') });
  };
  // Report saves run one after another: a blur's save and a tick's save sent together land in the order they were
  // made, so the cache always ends on the newer copy (never an older response arriving last).
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const inOrder = <T,>(write: () => Promise<T>): Promise<T> => {
    const run = queue.current.then(write);
    queue.current = run.catch(() => undefined);
    return run;
  };

  return {
    report: (query.data?.data as unknown as ReportRow | undefined) ?? null,
    isLoading: query.isPending,
    error: query.error,
    save: (data: Partial<ProcedureReport>) => inOrder(async () => settle(await update.mutateAsync({ uuid: encounterUuid, data: data as ProcedureReport, params }))),
    sign: () => inOrder(async () => settle(await sign.mutateAsync({ uuid: encounterUuid, params }))),
    unsign: async () => settle(await unsign.mutateAsync({ uuid: encounterUuid, params })),
    addFinding: async (data: { segment: string; finding_type: string; values: FindingValues }) => { await addFinding.mutateAsync({ uuid: encounterUuid, data, params }); await settleFinding(); },
    editFinding: async (findingUuid: string, data: { segment: string; finding_type: string; values: FindingValues }) => { await editFinding.mutateAsync({ uuid: encounterUuid, findingUuid, data }); await settleFinding(); },
    removeFinding: async (findingUuid: string) => { await removeFinding.mutateAsync({ uuid: encounterUuid, findingUuid }); await settleFinding(); },
    addPhoto: async (file: File, caption: string) => { await addPhoto.mutateAsync({ uuid: encounterUuid, data: { file: file as unknown as string, caption }, params }); await settle(); },
    removePhoto: async (photoUuid: string) => { await removePhoto.mutateAsync({ uuid: encounterUuid, photoUuid }); await settle(); },
    isSaving: update.isPending,
    isSigning: sign.isPending || unsign.isPending,
    isRemovingFinding: removeFinding.isPending,
    isPhotoBusy: addPhoto.isPending || removePhoto.isPending,
  };
}
