import type { ReactNode } from 'react';
import { Box } from '@mui/material';
import { CustomCheckbox, DataTable, EdgeScroller, Paginator, type DataTableColumn } from '../../../components/common';
import { usePagedRows } from '../../../hooks/use-paged-rows';
import { palette } from '../../../theme/palette';

export interface BillingSelection {
  selected: string[];
  onChange: (next: string[]) => void;
}

/** The API's paging, for a tab on real data (the rows are then one page): the client pager minus its slice. */
export type BillingPaging = Omit<ReturnType<typeof usePagedRows<unknown>>, 'paged'>;

interface BillingTableProps<T> {
  columns: DataTableColumn<T>[];
  rows: T[];
  getRowKey: (row: T) => string;
  ariaLabel: string;
  /** The band at the top of the card (the tab's second-level switch). Omitted → no band. */
  header?: ReactNode;
  /** Adds a leading checkbox column; the tab owns which rows are ticked. */
  selection?: BillingSelection;
  /** With `selection`: false leaves that row without a checkbox (and out of select-all). Omitted → every row ticks. */
  canSelect?: (row: T) => boolean;
  /** A summary row held above the page (AR's Total), not paged. */
  pinnedRow?: T;
  minWidth?: number;
  searched?: boolean;
  filtered?: boolean;
  /** Server paging; omitted → the rows are all here and paged client-side (mock tabs). */
  paging?: BillingPaging;
  loading?: boolean;
  error?: boolean;
  /** Opens a row; the pinned row is not a record, so it never fires. */
  onRowClick?: (row: T) => void;
  /** A full-width fold-out under a row; null for a row that is closed. */
  renderExpanded?: (row: T) => ReactNode;
}

/**
 * The one worklist card every billing tab renders: optional band, rows, pager.
 * Paging is client-side for the tabs still on mock data; `paging` hands it to the API.
 */
export default function BillingTable<T>({
  columns,
  rows,
  getRowKey,
  ariaLabel,
  header,
  selection,
  canSelect,
  pinnedRow,
  minWidth = 1200,
  searched,
  filtered,
  paging,
  loading,
  error,
  onRowClick,
  renderExpanded,
}: BillingTableProps<T>) {
  const local = usePagedRows(rows);
  const pager = paging ? { ...paging, paged: rows } : local;

  const pageKeys = pager.paged.filter((row) => canSelect?.(row) ?? true).map(getRowKey);
  const ticked = (key: string) => selection?.selected.includes(key) ?? false;
  const allTicked = pageKeys.length > 0 && pageKeys.every(ticked);

  const selectColumn: DataTableColumn<T>[] = selection
    ? [{
        id: 'select',
        width: 48,
        label: (
          <CustomCheckbox
            showText={false}
            aria-label="Select all rows on this page"
            checked={allTicked}
            indeterminate={!allTicked && pageKeys.some(ticked)}
            onChange={() => selection.onChange(allTicked
              ? selection.selected.filter((key) => !pageKeys.includes(key))
              : [...new Set([...selection.selected, ...pageKeys])])}
          />
        ),
        render: (row) => {
          if (row === pinnedRow || canSelect?.(row) === false) return null;
          const key = getRowKey(row);
          return (
            // Ticking is not opening: keep the click off a clickable row.
            <Box component="span" onClick={(e) => e.stopPropagation()}>
              <CustomCheckbox
                showText={false}
                aria-label={`Select ${key}`}
                checked={ticked(key)}
                onChange={() => selection.onChange(ticked(key)
                  ? selection.selected.filter((k) => k !== key)
                  : [...selection.selected, key])}
              />
            </Box>
          );
        },
      }]
    : [];

  return (
    <Box sx={{ height: '100%', minHeight: 0 }}>
      <DataTable<T>
        columns={[...selectColumn, ...columns]}
        rows={pinnedRow && pager.paged.length ? [pinnedRow, ...pager.paged] : pager.paged}
        getRowKey={(row) => getRowKey(row)}
        ariaLabel={ariaLabel}
        header={header}
        minWidth={minWidth}
        fillHeight
        searched={searched}
        filtered={filtered}
        loading={loading}
        error={error}
        renderExpanded={renderExpanded && ((row) => (row === pinnedRow ? null : renderExpanded(row)))}
        expandedCellSx={{ backgroundColor: palette.secondary['10'] }}
        onRowClick={onRowClick && ((row) => { if (row !== pinnedRow) onRowClick(row); })}
        rowSx={(row) => (row === pinnedRow
          ? { backgroundColor: palette.primary['00'], '& .MuiTableCell-body': { fontWeight: 600 } }
          : undefined)}
        footer={
          <Paginator
            page={pager.page}
            totalPages={pager.totalPages}
            totalRecord={pager.total}
            defaultSize={pager.rowsPerPage}
            onPageChange={pager.onPageChange}
            onRecordsPerPageChange={pager.onRowsPerPageChange}
          />
        }
      />
    </Box>
  );
}

/** The card's header band: second-level switch on the left, controls on the right. */
export function BillingTableHeader({ left, right }: { left?: ReactNode; right?: ReactNode }) {
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1.5, minHeight: 38 }}>
      {/* Status chips run wider than a phone or tablet: they scroll sideways behind edge chevrons. */}
      <EdgeScroller sx={{ flex: '0 1 auto', maxWidth: '100%' }} contentSx={{ display: 'flex' }}>
        {left}
      </EdgeScroller>
      {/* Phone: the controls get the full row, so they can split it evenly. */}
      {right && <Box sx={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 1, width: { xs: '100%', sm: 'auto' } }}>{right}</Box>}
    </Box>
  );
}
