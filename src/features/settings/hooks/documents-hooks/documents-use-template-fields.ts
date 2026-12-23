import { useSettingsDocumentsTemplateFieldsList } from '../../../../sdk/settings-documents-note-templates';
import type { TemplateField as ApiTemplateField } from '../../../../sdk/schemas';
import type { TemplateField, TemplateSectionGroup } from '../../types';

export const fromApiTemplateField = (row: ApiTemplateField): TemplateField => ({
  key: row.key,
  label: row.label,
  group: row.group,
  once: row.once,
  inputKind: row.input_kind,
  valueType: row.value_type,
  hasValue: row.has_value,
  options: row.options,
  columns: row.columns,
});

/**
 * The static field catalog the builder places rows from.
 *
 * A constant on the server, so it is fetched once per session and never
 * refetched: `staleTime: Infinity`.
 */
export function useTemplateFields() {
  const query = useSettingsDocumentsTemplateFieldsList({ query: { staleTime: Infinity } });
  const fields = (query.data?.data ?? []).map(fromApiTemplateField);
  const fieldByKey = new Map(fields.map((field) => [field.key, field]));
  // Grouped on the way out, in the API's order, so the palette headings need no list.
  const groups = fields.reduce((accumulator, field) => {
    accumulator.set(field.group, [...(accumulator.get(field.group) ?? []), field]);
    return accumulator;
  }, new Map<TemplateSectionGroup, TemplateField[]>());

  return { fieldByKey, groups, isLoading: query.isLoading };
}
