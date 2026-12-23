import { Fragment, useLayoutEffect, useRef, useState, type MouseEvent, type ReactNode } from 'react';
import {
  Box,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  useMediaQuery,
  type SxProps,
  type Theme,
} from '@mui/material';
import { tableCellCss } from './widgets/common-table-widgets';
import ListEmptyState from '../list-page/list-empty-state';
import { pickEmpty } from './empty-state';
import { palette } from '../../../theme/palette';
import { thinScrollbarSx } from '../../../theme/scrollbar';

/*
 * Figma table tokens — the single source of truth for every list table.
 *
 * The dividers were `stroke/02` (#F2F2F7), which is barely a shade off white and
 * left long rows with nothing to track along. They read as real rules now, and
 * the card carries an outer border rather than relying on a soft shadow alone to
 * separate the table from the page.
 */
const HEADER_FILL = palette.stroke['02'];
const ROW_DIVIDER = palette.neutral['10'];
const HEADER_UNDERLINE = palette.neutral['20'];
const TABLE_BORDER = palette.neutral['10'];

// Thin, on-brand scrollbar for the table's scroll region — matches the app's
// dialog convention so tables don't fall back to the chunky native scrollbar.
const SCROLLBAR_SX = thinScrollbarSx;

/**
 * The floor for a row-actions column: 32px of cell padding plus the kebab.
 *
 * Px rather than a percentage, because a percentage of a phone-width table
 * lands under the button itself, and `table-layout: fixed` honours neither
 * `min-width` nor `max()` to catch it.
 */
export const ACTIONS_COLUMN_WIDTH = 68;

/**
 * The row-actions column stays pinned to the right edge, so the kebab is
 * reachable on a phone without scrolling a 1000px table to find it. A no-op
 * while the table fits: sticky only bites once the box overflows.
 */
const isActions = (col: { id: string }) => col.id === 'action' || col.id === 'actions';
const isPinned = (col: { id: string; pinned?: boolean }) => col.pinned ?? isActions(col);
/** An action column is controls, so it stays off paper. */
const noPrint = (col: { id: string }) => (isActions(col) ? { 'data-no-print': '' } : {});
const pinnedHeadSx = { position: 'sticky', right: 0, zIndex: 3 } as const;
const pinnedCellSx = {
  position: 'sticky',
  right: 0,
  zIndex: 1,
  backgroundColor: palette.solid.white,
  boxShadow: `-1px 0 0 ${ROW_DIVIDER}`,
} as const;

/**
 * A fixed layout cuts a long plain value with an ellipsis (see the body cell
 * styles); on hover the cut cell shows the whole value. Measured on hover, not
 * watched: whether it is cut depends on the column's width right now.
 */
function showClippedValue(event: MouseEvent<HTMLTableCellElement>) {
  const cell = event.currentTarget;
  cell.title = cell.scrollWidth > cell.clientWidth ? (cell.textContent ?? '') : '';
}

export interface DataTableColumn<T> {
  id: string;
  label: ReactNode;
  /** Percentage, or px for a column that must not shrink with the rest. */
  width?: number | string;
  align?: 'left' | 'right' | 'center';
  component?: 'td' | 'th';
  scope?: 'col' | 'row';
  /** Cell content for a row (index is the row's position in `rows`). */
  render: (row: T, index: number) => ReactNode;
  cellSx?: SxProps<Theme>;
  /**
   * Pin to the right edge. Defaults to on for an `action` / `actions` column; `false` opts out. Several pinned
   * columns stack: each sits left of the pinned ones after it (give those a px `width`).
   */
  pinned?: boolean;
  /** Styling for this column's header cell — a pinned column needs both. */
  headSx?: SxProps<Theme>;
}

interface DataTableProps<T> {
  columns: DataTableColumn<T>[];
  rows: T[];
  getRowKey: (row: T, index: number) => string;
  /** Renders the built-in skeleton rows instead of data. */
  loading?: boolean;
  skeletonRows?: number;
  minWidth?: number;
  ariaLabel?: string;
  /** Custom table header for grouped or multi-row column headings. */
  tableHead?: ReactNode;
  /** Additional styles for the table element. */
  tableSx?: SxProps<Theme>;
  /** A search is narrowing the rows — switches the empty state to "no search results". */
  searched?: boolean;
  /** A filter is narrowing the rows — switches the empty state to "no results" (wins over `searched`). */
  filtered?: boolean;
  /** The rows failed to load — the empty state says so (wins over everything). */
  error?: boolean;
  /** Makes rows clickable (hover cursor + click handler). */
  onRowClick?: (row: T) => void;
  /** Extra per-row styling. */
  rowSx?: (row: T) => SxProps<Theme> | undefined;
  /** Content for a full-width row under `row` (a fold-out); nothing when it returns null. */
  renderExpanded?: (row: T) => ReactNode;
  /** Styling for the fold-out cell (its surface, wrapping). */
  expandedCellSx?: SxProps<Theme>;
  /**
   * `fixed` distributes the columns by their `width` instead of by content, so
   * headers stay evenly spaced rather than bunching around long values. Give
   * every column a `width` (percentages work well) when using it.
   */
  tableLayout?: 'auto' | 'fixed';
  /**
   * Fill the parent's height and anchor `footer` at the bottom (rows scroll in
   * between). Use for list pages whose pagination bar must stay put.
   */
  fillHeight?: boolean;
  /** Pinned footer content (e.g. a pagination bar). */
  footer?: ReactNode;
  /** Render the footer even when the table has no rows. */
  footerWhenEmpty?: boolean;
  /** Additional styles for the pinned footer container. */
  footerSx?: SxProps<Theme>;
  /** Pinned header content inside the card, above the table (e.g. a title or sub-tab row). */
  header?: ReactNode;
  /** Past this many rows the body scrolls (under a sticky header) instead of growing the card. */
  maxRows?: number;
  /**
   * Phones only: 8px of cell padding a side instead of 16, so a table a few columns wide fits the screen
   * without the pinned Actions column covering its neighbour. Opt-in; wide tables scroll either way.
   */
  compactPhone?: boolean;
}

/**
 * The single list table for the whole app (Figma): white card with soft shadow,
 * grey header fill, the shared header/body type scale, a built-in loading
 * skeleton and empty state, optional row-click, sticky header and an anchored
 * footer. Every list renders through this — features supply columns, not bespoke
 * table/skeleton components, so the styling and font scale stay identical
 * everywhere. The type scale is defined once here (header + body cell sx below).
 */
export default function DataTable<T>({
  columns,
  rows,
  getRowKey,
  loading = false,
  skeletonRows = 5,
  minWidth = 900,
  ariaLabel,
  tableHead,
  tableSx,
  searched,
  filtered,
  error,
  onRowClick,
  rowSx,
  renderExpanded,
  expandedCellSx,
  tableLayout: requestedLayout = 'auto',
  fillHeight = false,
  footer,
  footerWhenEmpty = false,
  footerSx,
  header,
  maxRows,
  compactPhone = false,
}: DataTableProps<T>) {
  /*
   * Phones: the table scrolls sideways anyway (its `minWidth`), so cells show their whole value instead of a
   * fixed layout cutting it with an ellipsis. Columns size to their content; `maxWidth` caps are lifted below.
   */
  const phone = useMediaQuery((theme: Theme) => theme.breakpoints.down('sm'));
  const tableLayout = phone ? 'auto' : requestedLayout;
  /*
   * `fillHeight` already means "the rows scroll inside this frame, between a
   * fixed header area and a pinned footer" — a column header that scrolls away
   * with them contradicts that, and on a fifteen-row page you lose track of
   * which column you are reading by row eight.
   *
   * So it implies a sticky header rather than every list having to ask for one.
   */
  const isHeaderSticky = fillHeight || !!maxRows;

  // The cap is where row `maxRows` ends, measured, since row heights vary by content.
  const tableRef = useRef<HTMLTableElement>(null);
  const [cap, setCap] = useState<number>();
  useLayoutEffect(() => {
    const row = maxRows && rows.length > maxRows
      ? tableRef.current?.querySelector<HTMLElement>(`tbody > tr:nth-child(${maxRows})`)
      : null;
    setCap(row ? row.offsetTop + row.offsetHeight : undefined);
  }, [maxRows, rows, loading]);

  /*
   * Hiding columns leaves the percentages summing under 100%, and fixed layout
   * hands the slack to the last column — a 197px Actions beside a 100px name.
   * Re-scale to 100%. Identity for a full, unfiltered column set.
   */
  const percentOf = (width: number | string | undefined) =>
    typeof width === 'string' && width.endsWith('%') ? parseFloat(width) : null;

  const declared = columns.reduce((sum, col) => sum + (percentOf(col.width) ?? 0), 0);
  /*
   * Px columns (Actions) take their share first: scaling the percentages to a
   * full 100% put the row at 100% + Actions, wider than the table, so the
   * pinned Actions cell sat outside its table and sticky could not hold it —
   * it scrolled off and the other columns showed past it. Sized at `minWidth`,
   * where the table is when it scrolls.
   */
  const fixedPx = columns.reduce((sum, col) => sum + (typeof col.width === 'number' ? col.width : 0), 0);
  const room = Math.max(100 - (fixedPx / minWidth) * 100, 0);
  const scale = declared > 0 && declared !== room ? room / declared : 1;
  const widthOf = (col: DataTableColumn<T>) => {
    const percent = percentOf(col.width);
    return percent === null ? col.width : `${percent * scale}%`;
  };

  /*
   * The pinned columns' widths as rendered. The declared px is only a hint: an auto layout (every phone) sizes a
   * column to its content, so an offset built from the declared 90px Actions left Status pinned 90px in while
   * Actions drew 72px, and the scrolled cells showed through the gap between them.
   */
  const [pinWidths, setPinWidths] = useState<number[]>();
  useLayoutEffect(() => {
    const row = Array.from(tableRef.current?.rows ?? []).find((r) => r.cells.length === columns.length);
    if (!row || typeof ResizeObserver === 'undefined') return;
    const cells = Array.from(row.cells);
    const observer = new ResizeObserver(() => {
      const next = cells.map((cell) => cell.getBoundingClientRect().width);
      setPinWidths((prev) => (prev?.length === next.length && prev.every((w, i) => w === next[i]) ? prev : next));
    });
    columns.forEach((col, index) => isPinned(col) && observer.observe(cells[index]));
    return () => observer.disconnect();
  }, [columns, rows, loading]);

  /** How far each pinned column sits from the right edge: the widths of the pinned columns after it. */
  const pinRight = new Map<string, number>();
  columns.reduceRight((offset, col, index) => {
    if (!isPinned(col)) return offset;
    pinRight.set(col.id, offset);
    const measured = pinWidths?.length === columns.length ? pinWidths[index] : undefined;
    return offset + (measured ?? (typeof col.width === 'number' ? col.width : 0));
  }, 0);

  const scrollRegion = (
    <Box
      sx={{
        ...(fillHeight ? { flex: 1, minHeight: 0, overflow: 'auto' } : { overflowX: 'auto' }),
        ...(cap && { maxHeight: cap, overflowY: 'auto' }),
        ...SCROLLBAR_SX,
        // Lets the empty state size itself to the visible width (`100cqw`), not the table's.
        containerType: 'inline-size',
        // Paper cannot scroll: a scrollport would print a scrollbar and cut the right-hand columns.
        '@media print': { overflow: 'visible' },
      }}
    >
      <Table
        ref={tableRef}
        aria-label={ariaLabel}
        stickyHeader={isHeaderSticky}
        sx={[
          {
            minWidth,
            tableLayout,
            // A sticky header forces `border-collapse: separate`, whose default
            // 2px spacing would open hairline gaps between every cell.
            ...(isHeaderSticky && { borderSpacing: 0 }),
            // The on-screen floor would run past the paper's edge and cut the right-hand columns: fit the page instead.
            '@media print': { minWidth: 0 },
          },
          ...(Array.isArray(tableSx) ? tableSx : tableSx ? [tableSx] : []),
        ]}
      >
        {tableHead ?? (
          <TableHead>
            <TableRow>
              {columns.map((col) => (
                <TableCell
                  key={col.id}
                  align={col.align}
                  {...noPrint(col)}
                  sx={{
                    fontSize: 14,
                    fontWeight: 500,
                    lineHeight: 1.33,
                    // A fixed layout holds each column to its share, so its heading wraps rather than running into the next.
                    whiteSpace: tableLayout === 'fixed' ? 'normal' : 'nowrap',
                    width: widthOf(col),
                    ...(isPinned(col) && { ...pinnedHeadSx, right: pinRight.get(col.id) ?? 0 }),
                    ...(col.headSx as object | undefined),
                  }}
                >
                  {col.label}
                </TableCell>
              ))}
            </TableRow>
          </TableHead>
        )}
        <TableBody>
          {loading ? (
            Array.from({ length: skeletonRows }).map((_, rowIndex) => (
              <TableRow key={rowIndex}>
                {columns.map((col) => (
                  <TableCell key={col.id} align={col.align}>
                    <Skeleton variant="text" width="75%" />
                  </TableCell>
                ))}
              </TableRow>
            ))
          ) : rows.length === 0 ? (
            <TableRow>
              <TableCell colSpan={columns.length} sx={{ textAlign: 'left', py: 5, maxWidth: 0 }}>
                {/* Visible-width box pinned left (undoes the cell's 16px padding); `maxWidth: 0` stops it widening the table. */}
                <Box sx={{ position: 'sticky', left: 0, mx: -2, width: '100cqw', textAlign: 'center' }}>
                  <ListEmptyState {...pickEmpty({ searched, filtered, error })} />
                </Box>
              </TableCell>
            </TableRow>
          ) : (
            rows.map((row, index) => (
              <Fragment key={getRowKey(row, index)}>
              <TableRow
                hover
                onClick={onRowClick ? () => onRowClick(row) : undefined}
                sx={{
                  ...(onRowClick && { cursor: 'pointer' }),
                  ...rowSx?.(row),
                }}
              >
                {columns.map((col) => (
                  <TableCell
                    key={col.id}
                    component={col.component}
                    scope={col.scope}
                    align={col.align}
                    {...noPrint(col)}
                    sx={[
                      isPinned(col) && { ...pinnedCellSx, right: pinRight.get(col.id) ?? 0 },
                      ...(Array.isArray(col.cellSx) ? col.cellSx : col.cellSx ? [col.cellSx] : []),
                    ]}
                    onMouseEnter={tableLayout === 'fixed' ? showClippedValue : undefined}
                  >
                    {col.render(row, index)}
                  </TableCell>
                ))}
              </TableRow>
              {renderExpanded?.(row) != null && (
                <TableRow>
                  <TableCell colSpan={columns.length} sx={expandedCellSx}>{renderExpanded(row)}</TableCell>
                </TableRow>
              )}
              </Fragment>
            ))
          )}
        </TableBody>
      </Table>
    </Box>
  );

  return (
    <Box
      sx={{
        ...tableCellCss,
        backgroundColor: palette.solid.white,
        borderRadius: '8px',
        border: `1px solid ${TABLE_BORDER}`,
        boxShadow: '0 1px 2px rgba(16, 24, 40, 0.05)',
        overflow: 'hidden',
        ...(fillHeight && {
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          minHeight: 0,
        }),
        // `stickyHeader` puts its own background on the cell, so the sticky
        // class is named here too — without it the rows show through the header
        // as they pass under it.
        '& .MuiTableCell-head, & .MuiTableCell-stickyHeader': {
          backgroundColor: HEADER_FILL,
          borderBottom: `1px solid ${HEADER_UNDERLINE}`,
          color: palette.neutral['70'],
          padding: '10px 16px !important',
        },
        '& .MuiTableCell-body': {
          borderBottom: `1px solid ${ROW_DIVIDER}`,
          padding: '10px 16px !important',
          fontSize: 15,
          fontWeight: 400,
          lineHeight: 1.43,
          color: palette.text.primary,
          verticalAlign: 'middle',
          whiteSpace: 'nowrap',
          // A fixed layout keeps each column to its share, so a longer value is cut
          // with an ellipsis instead of running over the next column.
          ...(tableLayout === 'fixed' && { overflow: 'hidden', textOverflow: 'ellipsis' }),
          // Paper cannot scroll sideways or hover: every value prints whole.
          '@media print': { whiteSpace: 'normal', overflow: 'visible' },
        },
        '@media print': {
          boxShadow: 'none',
          overflow: 'visible',
          /*
           * Every column fits the page width: compact type, and headers and values wrap between words — never inside
           * one (`break-word`, unlike `anywhere`, keeps each column at least its longest word wide, so "Amount" or a
           * code is not split). `!important` outranks the screen padding above and the reports' own `nowrap` headers.
           */
          '& .MuiTableCell-root': {
            padding: '4px 6px !important',
            fontSize: '10px !important',
            whiteSpace: 'normal !important',
            overflowWrap: 'break-word',
          },
        },
        // Phones: a column that caps its cell (`maxWidth: 0` to clip a long value) grows to the value instead.
        '@media (max-width:599.95px)': {
          '& .MuiTableCell-body': { maxWidth: 'none' },
          ...(compactPhone && {
            '& .MuiTableCell-head, & .MuiTableCell-stickyHeader, & .MuiTableCell-body': { padding: '10px 8px !important' },
          }),
        },
        // The last row's rule would otherwise double up against the footer's
        // border, or against the card edge when there is no footer.
        '& .MuiTableBody-root .MuiTableRow-root:last-of-type .MuiTableCell-body': {
          borderBottom: 'none',
        },
      }}
    >
      {header && (
        <Box
          sx={{
            flexShrink: 0,
            backgroundColor: palette.solid.white,
            borderBottom: `1px solid ${TABLE_BORDER}`,
            px: 2,
            py: 1.5,
          }}
        >
          {header}
        </Box>
      )}
      {scrollRegion}
      {/* Nothing to page through, so no bar (and no rule) under an empty box. */}
      {footer && (loading || rows.length > 0 || footerWhenEmpty) && (
        <Box
          sx={[
            {
              flexShrink: 0,
              backgroundColor: palette.solid.white,
              borderTop: `1px solid ${TABLE_BORDER}`,
              borderRadius: '0 0 8px 8px',
              minHeight: 48,
              px: 2,
              py: '7px',
              display: 'flex',
              alignItems: 'center',
              '& > *': { flex: 1 },
              // Its pager is off paper, so the bar folds away rather than printing an empty band.
              '@media print': { minHeight: 0, py: 0, borderTop: 'none' },
            },
            ...(Array.isArray(footerSx) ? footerSx : footerSx ? [footerSx] : []),
          ]}
        >
          {footer}
        </Box>
      )}
    </Box>
  );
}
