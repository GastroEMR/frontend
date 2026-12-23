import { useState, type ChangeEvent } from 'react';
import type { BillingPaging } from '../components/billing-table';

/**
 * Page and page size for a billing list served a page at a time.
 *
 * `query` is everything else the list is asked for (search, chip, filters,
 * sort). The page is stored next to the query it was picked under, so a new
 * search lands on page 1 without an effect resetting it — page 4 of the old
 * list is meaningless (and a 404) once the list narrows.
 *
 * `remember` names the list: its rows-per-page is kept in localStorage, so a refresh or coming back to the
 * list keeps the size the user picked (a preference, not data — nothing about the rows is stored).
 */
export function useServerPaging(query: unknown, start?: { page?: number; size?: number }, remember?: string) {
  const signature = JSON.stringify(query);
  const storageKey = remember && `billing.rowsPerPage.${remember}`;
  // `start` is where a list reopens (a page kept in the URL): used once, on the first render.
  const [rowsPerPage, setRowsPerPage] = useState(() => start?.size ?? storedSize(storageKey) ?? 10);
  const [anchor, setAnchor] = useState({ signature, index: start?.page ?? 0 });
  const page = anchor.signature === signature ? anchor.index : 0;

  return {
    // The API counts pages from 1; the paginator from 0.
    params: { page: page + 1, page_size: rowsPerPage },
    /** The paginator's props, once the response has said how many rows there are. */
    paging: (total: number): BillingPaging => ({
      page,
      rowsPerPage,
      total,
      totalPages: Math.max(1, Math.ceil(total / rowsPerPage)),
      onPageChange: (_event: ChangeEvent<unknown> | null, next: number) => setAnchor({ signature, index: next }),
      onRowsPerPageChange: (size: number) => {
        setRowsPerPage(size);
        if (storageKey) {
          try { localStorage.setItem(storageKey, String(size)); } catch { /* storage off: the size lasts this visit */ }
        }
        setAnchor({ signature, index: 0 });
      },
    }),
  };
}

/** A size saved for this list, when it is a sane one (a hand-edited or stale value falls back to the default). */
function storedSize(key: string | undefined) {
  if (!key) return undefined;
  try {
    const size = Number(localStorage.getItem(key));
    return Number.isInteger(size) && size > 0 && size <= 100 ? size : undefined;
  } catch {
    return undefined;
  }
}
