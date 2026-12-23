import { useSettingsDocumentsNoteTemplatesRetrieve } from '../../../../sdk/settings-documents-note-templates';
import { fromApiNoteTemplate } from './documents-use-note-templates';

/** One template for the builder; `'new'` is the unsaved one and fetches nothing. */
export function useNoteTemplate(id: string | undefined) {
  const enabled = Boolean(id) && id !== 'new';
  const query = useSettingsDocumentsNoteTemplatesRetrieve(id ?? '', { query: { enabled } });
  return {
    template: query.data ? fromApiNoteTemplate(query.data.data) : null,
    isLoading: enabled && query.isLoading,
    isError: query.isError,
  };
}
