import { useQueryClient } from '@tanstack/react-query';
import {
  getSettingsDocumentsNoteTemplatesListQueryKey,
  getSettingsDocumentsNoteTemplatesRetrieveQueryKey,
  settingsDocumentsNoteTemplatesList,
  useSettingsDocumentsNoteTemplatesCreate,
  useSettingsDocumentsNoteTemplatesDestroy,
  useSettingsDocumentsNoteTemplatesList,
  useSettingsDocumentsNoteTemplatesPartialUpdate,
} from '../../../../sdk/settings-documents-note-templates';
import type { NoteTemplate as ApiNoteTemplate } from '../../../../sdk/schemas';
import { useMasterServerTable } from '../master-hooks/master-use-table';
import { useTemplateFields } from './documents-use-template-fields';
import type { NoteTemplate, NoteTemplateSortKey } from '../../types';

/** Frontend sort keys -> the API's `ordering` field names. */
const API_ORDERING: Record<NoteTemplateSortKey, string> = {
  name: 'name',
  type: 'template_type',
  createdAt: 'created_at',
  createdBy: 'created_by__first_name',
};

/** API row -> the feature's own shape; `id` carries the API's `uuid`. */
export const fromApiNoteTemplate = (row: ApiNoteTemplate): NoteTemplate => ({
  id: row.uuid,
  name: row.name,
  type: row.template_type,
  isActive: row.is_active ?? true,
  inUse: row.in_use,
  createdAt: row.created_at,
  createdBy: row.created_by_name,
  sections: row.sections.map((s) => ({
    field: s.field,
    title: s.title ?? '',
    value: s.value ?? '',
    props: s.props ?? {},
  })),
});

/** What the builder saves — everything the user gets to set. */
export type NoteTemplateDraft = Pick<NoteTemplate, 'name' | 'type' | 'isActive' | 'sections'>;

/** Draft -> the API body. */
export const toApiNoteTemplate = (draft: NoteTemplateDraft) => ({
  name: draft.name,
  template_type: draft.type,
  is_active: draft.isActive,
  sections: draft.sections,
});

const COPY_SUFFIX = /\s*\(copy(?: \d+)?\)$/i;
/** `NoteTemplate.name` max_length on the server. */
const NAME_MAX = 255;

/**
 * "Name (copy)", then "Name (copy 2)", "Name (copy 3)"… — the first one not in
 * `taken` (case-insensitive, like the server's uniqueness check). Copying a
 * copy numbers from the original's name instead of stacking "(copy) (copy)".
 * A long name is cut so name + suffix still fits in `NAME_MAX`.
 */
export function copyName(name: string, taken: string[]) {
  let base = name.trim();
  while (COPY_SUFFIX.test(base)) base = base.replace(COPY_SUFFIX, '');
  const used = new Set(taken.map((t) => t.trim().toLowerCase()));
  for (let n = 1; ; n += 1) {
    const suffix = n === 1 ? ' (copy)' : ` (copy ${n})`;
    const candidate = `${base.slice(0, NAME_MAX - suffix.length).trimEnd()}${suffix}`;
    if (!used.has(candidate.toLowerCase())) return candidate;
  }
}

/** Every key under `/note-templates/`: the list (any params) and each template's own read. */
const NOTE_TEMPLATES_URL = getSettingsDocumentsNoteTemplatesListQueryKey()[0];

/**
 * Every template write invalidates the list *and* every cached template, so
 * View / Edit never reopen on the copy from before the save.
 */
const useTemplateMutation = <T,>(
  useGenerated: (options: { mutation: { onSuccess: () => void } }) => T,
) => {
  const queryClient = useQueryClient();
  return useGenerated({
    mutation: {
      onSuccess: () =>
        void queryClient.invalidateQueries({ predicate: (query) => String(query.queryKey[0]).startsWith(NOTE_TEMPLATES_URL) }),
    },
  });
};

/** The four writes the list and the builder make. Each throws on a 4xx. */
export function useNoteTemplateMutations() {
  const createMutation = useTemplateMutation(useSettingsDocumentsNoteTemplatesCreate);
  const updateMutation = useTemplateMutation(useSettingsDocumentsNoteTemplatesPartialUpdate);
  const destroyMutation = useTemplateMutation(useSettingsDocumentsNoteTemplatesDestroy);
  const { fieldByKey } = useTemplateFields();
  const queryClient = useQueryClient();

  const create = async (draft: NoteTemplateDraft) =>
    fromApiNoteTemplate(
      (await createMutation.mutateAsync({ data: toApiNoteTemplate(draft) })).data,
    );

  const update = async (id: string, draft: NoteTemplateDraft) => {
    const response = await updateMutation.mutateAsync({ uuid: id, data: toApiNoteTemplate(draft) });
    // The builder copies its template into state once, on open: seed the saved
    // copy now so reopening right away cannot race the background refetch.
    queryClient.setQueryData(getSettingsDocumentsNoteTemplatesRetrieveQueryKey(id), response);
    return fromApiNoteTemplate(response.data);
  };

  /** The list's only partial write. */
  const setActive = async (id: string, isActive: boolean) => {
    await updateMutation.mutateAsync({ uuid: id, data: { is_active: isActive } });
  };

  const remove = async (id: string) => {
    await destroyMutation.mutateAsync({ uuid: id });
  };

  /**
   * No endpoint: the row is posted back under a new name. Rows whose field has
   * since left the catalog are dropped — the API would refuse them, and the
   * builder drops them the same way when the template is opened.
   */
  const duplicate = async (row: NoteTemplate) => {
    // Cut short enough that a long name's shortened copies still match the search.
    const base = row.name.replace(COPY_SUFFIX, '').slice(0, NAME_MAX - 20);
    // ponytail: first 200 name matches only (the API's max page); a clash past that is still refused by the server.
    const matches = await settingsDocumentsNoteTemplatesList({ search: base, page_size: 200 });
    return create({
      ...row,
      name: copyName(row.name, matches.data.results.map((template) => template.name)),
      sections: row.sections.filter((section) => fieldByKey.has(section.field)),
    });
  };

  return {
    create,
    update,
    setActive,
    remove,
    duplicate,
    isPending: createMutation.isPending || updateMutation.isPending || destroyMutation.isPending,
  };
}

/**
 * The template list, served by `/api/settings/documents/note-templates/`.
 * Sorting, searching and paging happen on the server.
 */
export function useNoteTemplates(search: string) {
  return useMasterServerTable<ApiNoteTemplate, NoteTemplate, NoteTemplateSortKey>({
    search,
    orderingFor: API_ORDERING,
    fromApi: fromApiNoteTemplate,
    useList: useSettingsDocumentsNoteTemplatesList,
  });
}
