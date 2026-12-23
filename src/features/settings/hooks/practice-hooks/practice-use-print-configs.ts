import { useState } from 'react';
import type { ChangeEvent } from 'react';
import { keepPreviousData, useQueryClient } from '@tanstack/react-query';
import {
  getSettingsPracticePrintConfigurationsListQueryKey,
  useSettingsPracticePrintConfigurationsCreate,
  useSettingsPracticePrintConfigurationsDefaultCreate,
  useSettingsPracticePrintConfigurationsDestroy,
  useSettingsPracticePrintConfigurationsDuplicateCreate,
  useSettingsPracticePrintConfigurationsList,
  useSettingsPracticePrintConfigurationsUpdate,
} from '../../../../sdk/settings-practice-print-configurations';
import type {
  PrintConfiguration as ApiPrintConfiguration,
  SettingsPracticePrintConfigurationsListParams,
} from '../../../../sdk/schemas';
import { PRINT_ROWS_PER_PAGE } from '../../constants/practice-constants/print-constants';
import type { PrintConfiguration } from '../../types';

/** What the list's two selects are set to. */
export interface PrintFilters {
  /** A layout, `default`, or `all`. */
  layout: string;
  sort: string;
}

export const EMPTY_PRINT_FILTERS: PrintFilters = { layout: 'all', sort: 'newest' };

/** Everything a save writes. The server owns the rest of the record. */
export type PrintConfigurationDraft = Omit<
  PrintConfiguration,
  'id' | 'versions' | 'createdBy' | 'updatedAt'
>;

/**
 * The API's record, in the shape the screen has always used.
 *
 * The two differ in more than case: the API keys rows by `uuid` and returns the
 * author as a rendered name, and the four style flags arrive as one nested
 * object. Mapping here rather than reshaping the components keeps the table,
 * the drawer and both previews untouched by where the data comes from.
 */
export const fromApiPrintConfiguration = (row: ApiPrintConfiguration): PrintConfiguration => ({
  id: row.uuid,
  name: row.name,
  description: row.description ?? '',
  headerText: row.header_text ?? '',
  textStyle: {
    isBold: row.text_style.is_bold ?? false,
    isItalic: row.text_style.is_italic ?? false,
    isUnderlined: row.text_style.is_underlined ?? false,
    size: row.text_style.size ?? 'normal',
  },
  layout: (row.layout ?? 'logo_text') as PrintConfiguration['layout'],
  logoAlignment: (row.logo_alignment ?? 'left') as PrintConfiguration['logoAlignment'],
  textAlignment: (row.text_alignment ?? 'left') as PrintConfiguration['textAlignment'],
  logoUrl: row.logo_url ?? '',
  practiceFields: (row.practice_fields ?? []) as PrintConfiguration['practiceFields'],
  footerFields: (row.footer_fields ?? []) as PrintConfiguration['footerFields'],
  paperSize: (row.paper_size ?? 'letter') as PrintConfiguration['paperSize'],
  orientation: (row.orientation ?? 'portrait') as PrintConfiguration['orientation'],
  margin: (row.margin ?? 'normal') as PrintConfiguration['margin'],
  headerHeight: row.header_height,
  footerHeight: row.footer_height,
  isDefault: row.is_default ?? false,
  versions: row.versions,
  createdBy: row.created_by_name,
  // The list prints a date, not a moment. Slicing the ISO timestamp keeps
  // `formatDate` reading exactly what it read off the mock data.
  updatedAt: row.updated_at.slice(0, 10),
});

/**
 * The other direction, for a save.
 *
 * Exactly the writable half of the API record — `uuid`, `versions`, the two
 * author names and both timestamps are the server's, and orval's generated
 * body type drops them, so this list is checked against the schema rather than
 * being a hopeful guess.
 */
const toApi = (draft: PrintConfigurationDraft) => ({
  name: draft.name,
  description: draft.description,
  header_text: draft.headerText,
  text_style: {
    is_bold: draft.textStyle.isBold,
    is_italic: draft.textStyle.isItalic,
    is_underlined: draft.textStyle.isUnderlined,
    // The UI type carries the preset as a plain string; the schema names the
    // three it can be. The form only ever sets one of them.
    size: draft.textStyle.size as ApiPrintConfiguration['text_style']['size'],
  },
  layout: draft.layout,
  logo_alignment: draft.logoAlignment,
  text_alignment: draft.textAlignment,
  logo_url: draft.logoUrl,
  practice_fields: draft.practiceFields,
  footer_fields: draft.footerFields,
  paper_size: draft.paperSize,
  orientation: draft.orientation,
  margin: draft.margin,
  header_height: draft.headerHeight,
  footer_height: draft.footerHeight,
  is_default: draft.isDefault,
});

/** The list's two selects, as query parameters. */
const paramsFor = (filters: PrintFilters): SettingsPracticePrintConfigurationsListParams => ({
  // `default` is not a layout — it is the one row the layout column cannot
  // express, so it goes to the flag instead.
  ...(filters.layout === 'all'
    ? {}
    : filters.layout === 'default'
      ? { is_default: true }
      : { layout: filters.layout as SettingsPracticePrintConfigurationsListParams['layout'] }),
  /*
   * `newest` sends nothing. The endpoint already answers newest-touched first,
   * and the repo's rule is that a table never sends a default `ordering` — only
   * what the user actually chose.
   */
  ...(filters.sort === 'oldest'
    ? { ordering: 'updated_at' as const }
    : filters.sort === 'name'
      ? { ordering: 'name' as const }
      : {}),
});

/**
 * Owns the print configuration list, served by
 * `/api/settings/practice/print-configurations/`.
 *
 * Search, filtering, sorting and paging are all the API's: the endpoint is
 * paginated, so the client only ever holds one page and could not sort or
 * filter the rest of the set even if it wanted to.
 */
export function usePrintConfigurations(query: string, filters: PrintFilters) {
  const queryClient = useQueryClient();
  const [rowsPerPage, setRowsPerPage] = useState(PRINT_ROWS_PER_PAGE);

  const listParams = paramsFor(filters);

  /*
   * Page 4 of an unfiltered list is meaningless once a search narrows it to six
   * rows, and asking the API for it is a 404. Rather than resetting the page
   * from an effect — which renders the stale page once first and trips the
   * repo's `set-state-in-effect` rule — the page index is stored next to the
   * filters it was chosen under. Mismatched, the effective page is 0.
   */
  const signature = JSON.stringify({ query, listParams, rowsPerPage });
  const [pageAnchor, setPageAnchor] = useState({ signature, index: 0 });
  const page = pageAnchor.signature === signature ? pageAnchor.index : 0;

  const list = useSettingsPracticePrintConfigurationsList(
    {
      ...listParams,
      // The API paginates from 1; the paginator component counts from 0.
      page: page + 1,
      page_size: rowsPerPage,
      ...(query ? { search: query } : {}),
    },
    {
      query: {
        // Keeps the current page on screen while the next loads, so paging and
        // typing don't flash an empty table between every result.
        placeholderData: keepPreviousData,
      },
    },
  );

  const visibleRows = (list.data?.data.results ?? []).map(fromApiPrintConfiguration);
  const matchedRows = list.data?.data.count ?? 0;
  const totalPages = Math.ceil(matchedRows / rowsPerPage);

  const invalidate = () =>
    queryClient.invalidateQueries({
      queryKey: getSettingsPracticePrintConfigurationsListQueryKey(),
    });

  const create = useSettingsPracticePrintConfigurationsCreate();
  const update = useSettingsPracticePrintConfigurationsUpdate();
  const destroy = useSettingsPracticePrintConfigurationsDestroy();
  const setDefault = useSettingsPracticePrintConfigurationsDefaultCreate();
  const duplicate = useSettingsPracticePrintConfigurationsDuplicateCreate();

  /** Matches `Paginator`'s `onPageChange` — it passes the event, we ignore it. */
  const handlePageChange = (_event: ChangeEvent<unknown> | null, next: number) =>
    setPageAnchor({ signature, index: next });

  const handleRowsPerPageChange = (next: number) => setRowsPerPage(next);

  /*
   * Every write invalidates rather than patching the cache by hand. A save
   * changes more than the row it names — claiming the default releases the
   * incumbent, and the version count and `updated_at` are the server's — so a
   * local patch would be a second, quietly diverging copy of rules that live
   * on the other side.
   *
   * Each rethrows: the caller decides what to say, and the drawer needs the
   * rejection to put the server's message under the field that caused it.
   */
  const handleDelete = async (id: string) => {
    await destroy.mutateAsync({ uuid: id });
    await invalidate();
  };

  const handleDuplicate = async (config: PrintConfiguration) => {
    await duplicate.mutateAsync({ uuid: config.id });
    await invalidate();
    setPageAnchor({ signature, index: 0 });
  };

  const handleSetDefault = async (id: string) => {
    await setDefault.mutateAsync({ uuid: id });
    await invalidate();
  };

  /** Creates or updates, depending on whether an id is given. */
  const handleSave = async (draft: PrintConfigurationDraft, id: string | null) => {
    const data = toApi(draft);

    if (id) {
      await update.mutateAsync({ uuid: id, data });
    } else {
      await create.mutateAsync({ data });
      setPageAnchor({ signature, index: 0 });
    }

    await invalidate();
  };

  return {
    visibleRows,
    matchedRows,
    page,
    totalPages,
    rowsPerPage,
    isLoading: list.isPending,
    handlePageChange,
    handleRowsPerPageChange,
    handleDelete,
    handleDuplicate,
    handleSetDefault,
    handleSave,
    isBusy: duplicate.isPending || update.isPending || destroy.isPending,
  };
}

/**
 * The one letterhead a document prints under when it names no configuration
 * of its own — the practice's default, read the same way the list reads
 * every other row.
 */
export function useDefaultPrintConfiguration() {
  const query = useSettingsPracticePrintConfigurationsList({ is_default: true, page_size: 1 });
  const row = query.data?.status === 200 ? query.data.data.results[0] : undefined;
  return { config: row ? fromApiPrintConfiguration(row) : null, isLoading: query.isLoading };
}
