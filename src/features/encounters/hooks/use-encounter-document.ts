import { useQueryClient } from '@tanstack/react-query';
import {
  getEncountersProcedureDocumentsRetrieveQueryKey,
  getEncountersProcedureRetrieveQueryKey,
  useEncountersProcedureDocumentsRetrieve,
  useEncountersProcedureDocumentsSignCreate,
  useEncountersProcedureDocumentsSignDestroy,
  useEncountersProcedureDocumentsUpdate,
} from '../../../sdk/encounters';
import type { DocKeyEnum, DocumentSign } from '../../../sdk/schemas';
import type { DocValues } from '../types';

/**
 * One form-shaped document of an encounter: its spec and answers, and the
 * three writes (save, sign, sign again). Every write puts the server's copy
 * straight into the cache and re-reads the encounter header, whose
 * `step_status` and `current_step` the write may have moved.
 */
export function useEncounterDocument(encounterUuid: string, docKey: DocKeyEnum) {
  const queryClient = useQueryClient();
  const key = getEncountersProcedureDocumentsRetrieveQueryKey(encounterUuid, docKey);
  const query = useEncountersProcedureDocumentsRetrieve(encounterUuid, docKey);
  const save = useEncountersProcedureDocumentsUpdate();
  const sign = useEncountersProcedureDocumentsSignCreate();
  const unsign = useEncountersProcedureDocumentsSignDestroy();

  const settle = async (response: NonNullable<typeof query.data>) => {
    queryClient.setQueryData(key, response);
    await queryClient.invalidateQueries({ queryKey: getEncountersProcedureRetrieveQueryKey(encounterUuid) });
    return response.data;
  };

  const document = query.data?.data ?? null;
  return {
    document,
    spec: document?.spec ?? null,
    values: (document?.data as DocValues | undefined) ?? null,
    isLoading: query.isPending,
    error: query.error,

    save: async (values: DocValues) => settle(await save.mutateAsync({ uuid: encounterUuid, docKey, data: { data: values } })),
    isSaving: save.isPending,
    // The provider's name is not sent: the server files the signed-in account's own.
    sign: async (marks: Pick<DocumentSign, 'patient_signed_name' | 'patient_signer_type' | 'patient_signer_relationship'> = {}) =>
      settle(await sign.mutateAsync({ uuid: encounterUuid, docKey, data: marks })),
    unsign: async () => settle(await unsign.mutateAsync({ uuid: encounterUuid, docKey })),
    isSigning: sign.isPending || unsign.isPending,
  };
}
