import { useState, type ChangeEvent } from 'react';

export const DEFAULT_ROWS_PER_PAGE = 10;

/**
 * Page + rows-per-page for one chart table, served by the API (`?page=`,
 * `?page_size=`). `signature` is whatever narrows the list (a tab, a date
 * filter): when it changes the page snaps back to the first without a
 * setState-in-effect — the page-anchor trick from `use-leads-table`, re-anchored
 * during render so an old filter's page is forgotten.
 */
export function useChartPage(signature = '') {
  const [rowsPerPage, setRowsPerPage] = useState(DEFAULT_ROWS_PER_PAGE);
  const anchorSignature = `${signature}|${rowsPerPage}`;
  const [anchor, setAnchor] = useState({ signature: anchorSignature, index: 0 });
  // Re-anchor on page 1 the moment the filter moves, so switching back to an
  // earlier filter does not land on the page it was left on.
  if (anchor.signature !== anchorSignature) setAnchor({ signature: anchorSignature, index: 0 });
  const page = anchor.signature === anchorSignature ? anchor.index : 0;
  return {
    page,
    rowsPerPage,
    /** The API paginates from 1; `Paginator` counts from 0. */
    params: { page: page + 1, page_size: rowsPerPage },
    handlePageChange: (_event: ChangeEvent<unknown> | null, next: number) => setAnchor({ signature: anchorSignature, index: next }),
    handleRowsPerPageChange: setRowsPerPage,
  };
}

export type PageParams = Partial<ReturnType<typeof useChartPage>['params']>;
