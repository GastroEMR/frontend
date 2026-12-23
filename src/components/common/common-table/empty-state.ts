import type { ListEmptyStateProps } from '../list-page/list-empty-state';

/** The one empty state every table shows — wording lives here so it can't drift per page. */
const EMPTY = {
  error: { icon: 'error', title: "Couldn't load records", text: 'Please try again.' },
  filtered: { icon: 'filter_alt_off', title: 'No results found', text: 'Try adjusting or clearing the filters.' },
  searched: { icon: 'search_off', title: 'No search results found', text: 'Try a different keyword.' },
  empty: { icon: 'inbox', title: 'No records found', text: "There's nothing to show here yet." },
} satisfies Record<string, ListEmptyStateProps>;

export function pickEmpty({ searched, filtered, error }: { searched?: boolean; filtered?: boolean; error?: boolean }) {
  return EMPTY[error ? 'error' : filtered ? 'filtered' : searched ? 'searched' : 'empty'];
}
