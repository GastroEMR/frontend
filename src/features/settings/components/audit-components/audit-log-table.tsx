import { Box, Typography, useMediaQuery, useTheme } from '@mui/material';
import VisibilityOutlinedIcon from '@mui/icons-material/VisibilityOutlined';
import { ACTIONS_COLUMN_WIDTH, DataTable, Paginator, type DataTableColumn } from '../../../../components/common';
import { ActionMenu } from '../../../../components/common/action-menu';
import { formatDateTime } from '../../../../lib/formatters';
import { palette } from '../../../../theme/palette';
import {
  AUDIT_CATEGORY_META,
  AUDIT_OUTCOME_META,
} from '../../constants/audit-constants/audit-constants';
import type { AuditEntry, AuditSortKey, SortDirection } from '../../types';
import SettingsToneChip from '../settings-tone-chip';
import { SortableHeader } from '../../../../components/common';
import { TruncatedText } from '../../../../components/common';
import { ACCESS_DENIED_TOOLTIP } from '../../../auth/hooks/use-permissions';

export interface AuditLogTableProps {
  rows: AuditEntry[];
  page: number;
  totalPages: number;
  totalRows: number;
  rowsPerPage: number;
  searched?: boolean;
  filtered?: boolean;
  error?: boolean;
  /** Skeleton rows while the page is being fetched. */
  loading?: boolean;
  directionFor: (key: AuditSortKey) => SortDirection | null;
  onToggleSort: (key: AuditSortKey) => void;
  onPageChange: (event: React.ChangeEvent<unknown> | null, page: number) => void;
  onRowsPerPageChange: (rowsPerPage: number) => void;
  /** Absent when the role may not open an entry (`settings.search_audit_log`): no row click, the menu item greyed. */
  onView?: (row: AuditEntry) => void;
}

/** A value with its qualifier underneath — the shape three columns here take. */
function Stacked({ primary, secondary }: { primary: string; secondary?: string }) {
  return (
    <Box sx={{ minWidth: 0 }}>
      <Typography component="div" sx={{ fontSize: 14, lineHeight: 1.4, color: palette.text.primary }}>
        <TruncatedText text={primary} />
      </Typography>
      {secondary && (
        <Typography component="div" sx={{ fontSize: 12, lineHeight: 1.4, color: palette.text.secondary }}>
          <TruncatedText text={secondary} />
        </Typography>
      )}
    </Box>
  );
}

/** An em dash for a blank: an empty cell reads as missing, a dash as "none". */
const dash = (
  <Box component="span" sx={{ color: palette.text.disabled }}>
    —
  </Box>
);

/**
 * The activity log.
 *
 * Read-only: an audit trail with an Edit action is not an audit trail. The one
 * row action opens the entry, where the fields the table has no room for — the
 * IP, the reason a failure failed — are kept.
 */
export default function AuditLogTable({
  rows,
  page,
  totalPages,
  totalRows,
  rowsPerPage,
  searched,
  filtered,
  error,
  loading,
  directionFor,
  onToggleSort,
  onPageChange,
  onRowsPerPageChange,
  onView,
}: AuditLogTableProps) {
  const theme = useTheme();
  const isBelowSm = useMediaQuery(theme.breakpoints.down('sm'));

  const columns: DataTableColumn<AuditEntry>[] = [
    {
      id: 'timestamp',
      label: (
        <SortableHeader
          label="Timestamp"
          direction={directionFor('timestamp')}
          onToggle={() => onToggleSort('timestamp')}
        />
      ),
      width: '13%',
      // Tabular figures so the times line up down the column.
      cellSx: { fontVariantNumeric: 'tabular-nums' },
      // Date over time on a phone: the one-line stamp alone took half the screen.
      render: (row) => {
        const stamp = formatDateTime(row.timestamp);
        if (!isBelowSm) return stamp;
        const cut = stamp.indexOf(' ');
        return <Stacked primary={stamp.slice(0, cut)} secondary={stamp.slice(cut + 1)} />;
      },
    },
    {
      id: 'user',
      label: (
        <SortableHeader
          label="User"
          direction={directionFor('user_name')}
          onToggle={() => onToggleSort('user_name')}
        />
      ),
      width: '12%',
      cellSx: { maxWidth: 0 },
      // The login under the name: two people share a name, not a username, and
      // it is the username the rest of the system logs against.
      // Anonymous rows (public lead form, failed logins) have no user at all.
      render: (row) =>
        row.user_name ? <Stacked primary={row.user_name} secondary={row.user_login} /> : dash,
    },
    {
      id: 'role',
      label: 'Role',
      width: '11%',
      cellSx: { maxWidth: 0 },
      render: (row) => (row.role ? <TruncatedText text={row.role} /> : dash),
    },
    {
      id: 'event',
      label: (
        <SortableHeader
          label="Event"
          direction={directionFor('event')}
          onToggle={() => onToggleSort('event')}
        />
      ),
      width: '31%',
      cellSx: { maxWidth: 0 },
      // The details sentence names the patient (name + MRN) and the record, so there is no Patient column.
      render: (row) => (
        <Stacked primary={row.event} secondary={row.details && row.details !== row.event ? row.details : undefined} />
      ),
    },
    {
      id: 'category',
      label: 'Category',
      width: '9%',
      render: (row) => (
        <SettingsToneChip
          label={AUDIT_CATEGORY_META[row.category].label}
          tone={AUDIT_CATEGORY_META[row.category].tone}
        />
      ),
    },
    {
      id: 'resource',
      label: 'Resource',
      width: '19%',
      cellSx: { maxWidth: 0 },
      render: (row) => (row.resource ? <TruncatedText text={row.resource} /> : dash),
    },
    {
      id: 'outcome',
      label: 'Outcome',
      width: '8%',
      render: (row) => (
        <SettingsToneChip
          label={AUDIT_OUTCOME_META[row.outcome].label}
          tone={AUDIT_OUTCOME_META[row.outcome].tone}
        />
      ),
    },
    {
      id: 'actions',
      label: 'Action',
      width: ACTIONS_COLUMN_WIDTH,
      align: 'right',
      render: (row) => (
        <ActionMenu
          ariaLabel={`Actions for ${row.event} at ${formatDateTime(row.timestamp)}`}
          items={[
            { label: 'View details', icon: <VisibilityOutlinedIcon />, onClick: () => onView?.(row), ...(onView ? {} : { disabled: true, tooltip: ACCESS_DENIED_TOOLTIP }) },
          ]}
        />
      ),
    },
  ];

  return (
    <DataTable<AuditEntry>
      columns={columns}
      rows={rows}
      getRowKey={(row) => row.uuid}
      tableLayout="fixed"
      compactPhone
      minWidth={isBelowSm ? 640 : 1240}
      // Fills the page and pins the paginator, so the rows scroll between a
      // fixed header and a fixed footer instead of moving the page.
      fillHeight
      onRowClick={onView}
      loading={loading}
      searched={searched}
      filtered={filtered}
      error={error}
      footer={
        <Paginator
          page={page}
          totalPages={totalPages}
          totalRecord={totalRows}
          defaultSize={rowsPerPage}
          onPageChange={onPageChange}
          onRecordsPerPageChange={onRowsPerPageChange}
        />
      }
    />
  );
}
