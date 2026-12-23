import { useState, type ChangeEvent } from 'react';

/**
 * Client-side paging for a list whose rows are all already here — the time
 * report's tables, and the billing worklists while they run on mock data.
 *
 * The time report's shifts endpoint is deliberately unpaginated — daily overtime needs a day's
 * shifts in one response — so the rows are already all here and the
 * paging is a reading aid, not a fetch.
 */
export function usePagedRows<T>(rows: T[], initialSize = 10) {
  // Zero-based, because `Paginator` is: it renders `page + 1` and reports back
  // `page - 1`, and its "11-4 of 4" is what a one-based page looks like there.
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(initialSize);

  const totalPages = Math.max(1, Math.ceil(rows.length / rowsPerPage));
  // Filtering can strand the reader past the last page; clamp rather than
  // showing an empty table under a page number that no longer exists.
  const current = Math.min(page, totalPages - 1);

  return {
    page: current,
    rowsPerPage,
    totalPages,
    total: rows.length,
    paged: rows.slice(current * rowsPerPage, (current + 1) * rowsPerPage),
    onPageChange: (_event: ChangeEvent<unknown> | null, next: number) => setPage(next),
    onRowsPerPageChange: (size: number) => {
      setRowsPerPage(size);
      setPage(0);
    },
  };
}
