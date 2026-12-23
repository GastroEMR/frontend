import {
  getPatientsFlagsListQueryKey,
  usePatientsFlagsCreate,
  usePatientsFlagsDestroy,
  usePatientsFlagsList,
} from '../../../sdk/patients';
import { useSettingsProviderPatientFlagsList } from '../../../sdk/settings-provider-patient-flags';
import { useInvalidatingMutation } from '../../../hooks/use-invalidating-mutation';

/**
 * The flags on one chart, and the practice's catalogue to add from.
 *
 * `flags` is what is pinned to this patient; `catalogue` is every flag in
 * Settings → Provider → Patient Flag, shared by every provider and staff
 * account, so anyone opening the chart may pin any of them.
 *
 * The banner used to render a hardcoded array of five strings and its "Add
 * flag" button did nothing; removing a chip only changed local state, so it
 * came back on reload.
 */

/** Every label at once — a practice keeps a handful, and this fills a menu. */
const CATALOGUE_PAGE = { page_size: 200 };

export interface ChartFlag {
  /** Chart row: the assignment's uuid (what remove sends). Catalogue row: the label's. */
  uuid: string;
  /** The label's uuid on both lists: what add sends, and what makes two rows the same flag. */
  flagUuid: string;
  name: string;
  color: string;
  /** What the flag asks of whoever reads it; blank when the label has none. */
  description: string;
}

export function usePatientFlags(patientUuid: string) {
  const query = usePatientsFlagsList(patientUuid, { query: { enabled: !!patientUuid } });
  const listKey = getPatientsFlagsListQueryKey(patientUuid);

  const addMutation = useInvalidatingMutation(usePatientsFlagsCreate, listKey);
  const removeMutation = useInvalidatingMutation(usePatientsFlagsDestroy, listKey);

  const catalogueQuery = useSettingsProviderPatientFlagsList(CATALOGUE_PAGE);

  const flags: ChartFlag[] = (query.data?.data ?? []).map((row) => ({
    uuid: row.uuid,
    flagUuid: row.flag_uuid,
    name: row.name,
    color: row.color,
    description: row.description ?? '',
  }));

  const catalogue: ChartFlag[] = (catalogueQuery.data?.data.results ?? []).map((flag) => ({
    uuid: flag.uuid,
    flagUuid: flag.uuid,
    name: flag.name,
    color: flag.color,
    description: flag.description ?? '',
  }));

  const pinned = new Set(flags.map((flag) => flag.flagUuid));

  return {
    flags,
    isLoading: query.isLoading,
    /** Labels not already on the chart — the API refuses a duplicate anyway. */
    catalogue: catalogue.filter((flag) => !pinned.has(flag.flagUuid)),
    hasCatalogue: catalogue.length > 0,
    add: (flagUuid: string) =>
      addMutation.mutateAsync({ uuid: patientUuid, data: { flag_uuid: flagUuid } }),
    remove: (assignmentUuid: string) =>
      removeMutation.mutateAsync({ uuid: patientUuid, assignmentUuid }),
    isSaving: addMutation.isPending || removeMutation.isPending,
  };
}
