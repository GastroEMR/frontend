import { keepPreviousData, useQueryClient } from '@tanstack/react-query';
import {
  useComplicationsCreate,
  useComplicationsDestroy,
  useComplicationsList,
  useComplicationsPartialUpdate,
} from '../../../sdk/complications';
import {
  getEncountersProcedureLogsListQueryKey,
  getEncountersProcedureRetrieveQueryKey,
  useEncountersProcedureLogsCreate,
} from '../../../sdk/encounters';
import type { ComplicationsListParams, ComplicationTypeEnum, ComplicationWrite, SeverityEnum } from '../../../sdk/schemas';
import { getSession } from '../../auth/auth-storage';
import { useMasterServerTable } from '../../settings';
import { OTHER_TYPE, type ComplicationFormValues } from '../components/complication-form-schema';
import { COMPLICATION_TYPE_META, PRINT_ROW_CAP, SEVERITY_META } from '../constants/complications-constants';
import type { Complication, ComplicationFilters, ComplicationSortKey } from '../types';
import { invalidateComplications } from './complications-cache';

const API_ORDERING: Record<ComplicationSortKey, string> = { occurred_on: 'occurred_on', created_at: 'created_at' };

/** Filter panel → the list's query params. Only what is set is sent. */
export function complicationListParams(f: ComplicationFilters): Record<string, string | undefined> {
  return {
    date_from: f.from || undefined,
    date_to: f.to || undefined,
    complication_type: f.types.length ? f.types.join(',') : undefined,
    physician: f.physicians.length ? f.physicians.join(',') : undefined,
  };
}

/** camelCase form values → the snake_case body. */
export function toApiComplication(values: ComplicationFormValues): ComplicationWrite {
  return {
    procedure_name: values.procedure.trim(),
    complication_type: values.complicationType as ComplicationTypeEnum,
    // Cleared unless the type is "Other", so a detail typed and then abandoned
    // does not ride along under a named type.
    other_type: values.complicationType === OTHER_TYPE ? values.otherType.trim() : '',
    severity: (values.severity || '') as ComplicationWrite['severity'],
    occurred_on: values.occurredOn,
    notes: values.notes.trim(),
  };
}

/**
 * The same values as a row of an encounter's complications log, whose type and
 * severity are the labels ("Hospital Admission", "Mild"). The server mirrors it
 * back into the tracker, so it shows in both places.
 */
export function toEncounterComplication(values: ComplicationFormValues, initials: string) {
  return {
    type: COMPLICATION_TYPE_META[values.complicationType as ComplicationTypeEnum].label,
    type_other: values.complicationType === OTHER_TYPE ? values.otherType.trim() : '',
    severity: values.severity ? SEVERITY_META[values.severity as SeverityEnum].label : '',
    occurred_on: values.occurredOn,
    notes: values.notes.trim(),
    initials,
  };
}

/** "JV" — the log asks who recorded the row; the encounter dialog has the user type it, here it is the signed-in user. */
const sessionInitials = () => {
  const user = getSession();
  return `${user?.first_name?.[0] ?? ''}${user?.last_name?.[0] ?? ''}`.toUpperCase();
};

const identity = (row: Complication) => row;

export function useComplications({ search, filters }: { search: string; filters: ComplicationFilters }) {
  const queryClient = useQueryClient();
  const table = useMasterServerTable<Complication, Complication, ComplicationSortKey>({
    search,
    orderingFor: API_ORDERING,
    fromApi: identity,
    extraParams: complicationListParams(filters),
    useList: (params, options) => useComplicationsList(params as ComplicationsListParams, options),
  });

  // The print sheet needs the whole filtered log, not the page on screen.
  // ponytail: 200-row print cap, add a CSV export like MedicationExportView if a filtered log outgrows it
  const print = useComplicationsList(
    { ...(table.listParams as ComplicationsListParams), page: 1, page_size: PRINT_ROW_CAP },
    { query: { placeholderData: keepPreviousData } },
  );

  const create = useComplicationsCreate();
  const createInEncounter = useEncountersProcedureLogsCreate();
  const patch = useComplicationsPartialUpdate();
  const destroy = useComplicationsDestroy();

  return {
    ...table,
    printRows: print.data?.data.results ?? [],
    createComplication: async (values: ComplicationFormValues) => {
      const uuid = values.encounter;
      if (uuid) {
        await createInEncounter.mutateAsync({ uuid, logKey: 'complications', data: toEncounterComplication(values, sessionInitials()) });
        void queryClient.invalidateQueries({ queryKey: getEncountersProcedureLogsListQueryKey(uuid, 'complications') });
        void queryClient.invalidateQueries({ queryKey: getEncountersProcedureRetrieveQueryKey(uuid) });
      } else {
        await create.mutateAsync({ data: toApiComplication(values) });
      }
      await invalidateComplications(queryClient);
    },
    updateComplication: async (uuid: string, values: ComplicationFormValues) => {
      await patch.mutateAsync({ uuid, data: toApiComplication(values) });
      await invalidateComplications(queryClient);
    },
    deleteComplication: async (uuid: string) => {
      await destroy.mutateAsync({ uuid });
      await invalidateComplications(queryClient);
    },
    isDeleting: destroy.isPending,
  };
}
