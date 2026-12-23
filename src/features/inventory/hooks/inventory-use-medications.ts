import { useQueryClient } from '@tanstack/react-query';
import {
  getInventoryCountSheetListQueryKey,
  getInventoryMedicationsListQueryKey,
  useInventoryMedicationsCreate,
  useInventoryMedicationsDestroy,
  useInventoryMedicationsList,
  useInventoryMedicationsPartialUpdate,
} from '../../../sdk/inventory';
import { CodeStatusEnum, type Medication as ApiMedication } from '../../../sdk/schemas';
import { useMasterServerTable } from '../../settings';
import type { MedicationFormValues } from '../components/medication-schema';
import type { Medication, MedicationSortKey } from '../types';

/** Frontend sort keys -> the API's `ordering` field names. */
const API_ORDERING: Record<MedicationSortKey, string> = {
  name: 'name',
  startCount: 'start_count',
};

/** API row -> the feature's own shape; `id` carries the API's `uuid`. */
export const fromApiMedication = (row: ApiMedication): Medication => ({
  id: row.uuid,
  name: row.name,
  strength: row.strength ?? null,
  unit: row.unit,
  category: row.category ?? '',
  startCount: row.start_count,
  createdBy: row.created_by ?? '',
  // The response carries no `is_active` twin — `status` is the one field, and
  // two spellings of it is how they drift apart.
  isActive: row.status !== CodeStatusEnum.NUMBER_0,
});

/** Dialog values -> the API body. `start_count` is absent: it is read-only. */
export const toApiMedication = (values: MedicationFormValues) => ({
  name: values.name.trim(),
  // Blank means "not recorded", which is null — not zero.
  strength: values.strength.trim() === '' ? null : values.strength.trim(),
  unit: values.unit as ApiMedication['unit'],
  category: values.category.trim(),
  status: values.isActive ? CodeStatusEnum.NUMBER_1 : CodeStatusEnum.NUMBER_0,
});

/**
 * The medication catalogue, served by `/api/inventory/medications/`, and the
 * writes the list page makes against it. Searching, filtering, sorting and
 * paging all happen on the server.
 */
export function useMedications(search: string, extraParams?: Record<string, string | number | boolean | undefined>) {
  const queryClient = useQueryClient();

  const table = useMasterServerTable<ApiMedication, Medication, MedicationSortKey>({
    search,
    orderingFor: API_ORDERING,
    fromApi: fromApiMedication,
    useList: useInventoryMedicationsList,
    extraParams,
  });

  const create = useInventoryMedicationsCreate();
  const update = useInventoryMedicationsPartialUpdate();
  const destroy = useInventoryMedicationsDestroy();

  /**
   * The catalogue *and* the count sheet: the sheet is one row per live
   * medication, so adding, renaming or removing a drug changes the document
   * being counted. Every date's sheet is invalidated, not just today's — the
   * drug appears on all of them.
   *
   * The mirror of `useCountSheet.refresh()`, which invalidates both for the
   * opposite reason: confirming a line moves the drug's `start_count`.
   */
  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: getInventoryMedicationsListQueryKey() });
    await queryClient.invalidateQueries({ queryKey: getInventoryCountSheetListQueryKey() });
  };

  /** Creates or updates, depending on whether an id is given. Throws on a 4xx. */
  const handleSubmit = async (values: MedicationFormValues, id: string | null) => {
    const data = toApiMedication(values);
    if (id) await update.mutateAsync({ uuid: id, data });
    else await create.mutateAsync({ data });
    await refresh();
  };

  const handleToggleActive = async (row: Medication) => {
    await update.mutateAsync({
      uuid: row.id,
      data: { status: row.isActive ? CodeStatusEnum.NUMBER_0 : CodeStatusEnum.NUMBER_1 },
    });
    await refresh();
  };

  const handleDelete = async (id: string) => {
    await destroy.mutateAsync({ uuid: id });
    await refresh();
  };

  return { ...table, handleSubmit, handleToggleActive, handleDelete, isDeleting: destroy.isPending };
}
