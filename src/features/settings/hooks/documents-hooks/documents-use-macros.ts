import {
  getSettingsDocumentsMacrosListQueryKey,
  useSettingsDocumentsMacrosCreate,
  useSettingsDocumentsMacrosDestroy,
  useSettingsDocumentsMacrosList,
  useSettingsDocumentsMacrosPartialUpdate,
} from '../../../../sdk/settings-documents-macros';
import type { Macro as ApiMacro } from '../../../../sdk/schemas';
import { useInvalidatingMutation } from '../../../../hooks/use-invalidating-mutation';
import { useMasterServerTable } from '../master-hooks/master-use-table';
import type { Macro, MacroSortKey } from '../../types';

/** What the macro form hands back. */
export type MacroDraft = Pick<Macro, 'title' | 'description'>;

/** Frontend sort keys -> the API's `ordering` field names. */
const API_ORDERING: Record<MacroSortKey, string> = {
  title: 'name',
  createdAt: 'created_at',
  createdBy: 'created_by__first_name',
};

/** API row -> the feature's own shape; `id` carries the API's `uuid`. */
export const fromApiMacro = (row: ApiMacro): Macro => ({
  id: row.uuid,
  title: row.name,
  description: row.description ?? '',
  createdBy: row.created_by_name,
  createdAt: row.created_at,
});

export const toApiMacro = (draft: MacroDraft) => ({ name: draft.title, description: draft.description });

/** Every macro write invalidates the same list. */
const useMacroMutation = <T,>(useGenerated: (options: { mutation: { onSuccess: () => void } }) => T) =>
  useInvalidatingMutation(useGenerated, getSettingsDocumentsMacrosListQueryKey());

/**
 * The macro list, served by `/api/settings/documents/macros/`: search (name,
 * text, creator), sort and paging all happen on the server — the browser only
 * ever holds one page. Each write resolves with the API's sentence for the toast.
 */
export function useMacros(search: string) {
  const table = useMasterServerTable<ApiMacro, Macro, MacroSortKey>({
    search,
    orderingFor: API_ORDERING,
    fromApi: fromApiMacro,
    useList: useSettingsDocumentsMacrosList,
  });
  const create = useMacroMutation(useSettingsDocumentsMacrosCreate);
  const update = useMacroMutation(useSettingsDocumentsMacrosPartialUpdate);
  const destroy = useMacroMutation(useSettingsDocumentsMacrosDestroy);

  return {
    ...table,
    /** Creates or updates, depending on whether an id is given. Throws on a 4xx. */
    handleSubmit: async (draft: MacroDraft, id: string | null) =>
      (id
        ? await update.mutateAsync({ uuid: id, data: toApiMacro(draft) })
        : await create.mutateAsync({ data: toApiMacro(draft) })
      ).data.message,
    handleDelete: async (id: string) => (await destroy.mutateAsync({ uuid: id })).data.message,
    isSaving: create.isPending || update.isPending || destroy.isPending,
  };
}
