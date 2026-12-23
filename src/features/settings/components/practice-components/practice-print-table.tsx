import { Box, Typography, useMediaQuery, useTheme } from '@mui/material';
import ContentCopyOutlinedIcon from '@mui/icons-material/ContentCopyOutlined';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import StarOutlineIcon from '@mui/icons-material/StarOutline';
import VisibilityOutlinedIcon from '@mui/icons-material/VisibilityOutlined';
import {
  DataTable,
  MaterialSymbol,
  Paginator,
  type DataTableColumn,
} from '../../../../components/common';
import { ActionMenu } from '../../../../components/common/action-menu';
import { formatDate } from '../../../../lib/formatters';
import { palette } from '../../../../theme/palette';
import {
  ALIGNMENT_LABELS,
  MARGIN_LABELS,
  ORIENTATION_LABELS,
  PAPER_SIZE_LABELS,
  PRINT_LAYOUT_LABELS,
} from '../../constants/practice-constants/print-constants';
import type { PrintConfiguration } from '../../types';
import SettingsToneChip from '../settings-tone-chip';
import { TruncatedText } from '../../../../components/common';
import { useItemGate } from '../../../auth/hooks/use-permissions';

export interface PracticePrintTableProps {
  rows: PrintConfiguration[];
  /**
   * First load only — skeleton rows instead of data. A background refetch keeps
   * the current rows on screen; replacing a list someone is reading with grey
   * bars every time the cache revalidates is worse than a moment of stale data.
   */
  loading: boolean;
  page: number;
  totalPages: number;
  matchedRows: number;
  rowsPerPage: number;
  query: string;
  /** A filter besides the search is narrowing the rows. */
  filtered?: boolean;
  onPageChange: (event: React.ChangeEvent<unknown> | null, page: number) => void;
  onRowsPerPageChange: (rowsPerPage: number) => void;
  onPreview: (config: PrintConfiguration) => void;
  onEdit: (config: PrintConfiguration) => void;
  onDuplicate: (config: PrintConfiguration) => void;
  onSetDefault: (config: PrintConfiguration) => void;
  onDelete: (config: PrintConfiguration) => void;
  /** A duplicate / default / delete write is in flight: hold the row actions. */
  isBusy?: boolean;
}

/** A value with its qualifier underneath — the shape every column here takes. */
function Stacked({ primary, secondary }: { primary: string; secondary: string }) {
  return (
    <Box sx={{ minWidth: 0 }}>
      <Typography sx={{ fontSize: 14, lineHeight: 1.4, color: palette.text.primary }}>
        {primary}
      </Typography>
      <Typography sx={{ fontSize: 12, lineHeight: 1.4, color: palette.text.secondary }}>
        {secondary}
      </Typography>
    </Box>
  );
}

/** The print configuration list. */
export default function PracticePrintTable({
  rows,
  loading,
  page,
  totalPages,
  matchedRows,
  rowsPerPage,
  query,
  filtered,
  onPageChange,
  onRowsPerPageChange,
  onPreview,
  onEdit,
  onDuplicate,
  onSetDefault,
  onDelete,
  isBusy = false,
}: PracticePrintTableProps) {
  const gate = useItemGate();
  const theme = useTheme();
  const isBelowSm = useMediaQuery(theme.breakpoints.down('sm'));

  const columns: DataTableColumn<PrintConfiguration>[] = [
    {
      id: 'name',
      label: 'Configuration',
      width: '32%',
      cellSx: { maxWidth: 0 },
      render: (row) => (
        <Box sx={{ minWidth: 0 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, minWidth: 0 }}>
            <Box sx={{ minWidth: 0, fontWeight: 600, fontSize: 14 }}>
              <TruncatedText text={row.name} />
            </Box>
            {/* Marked in the list, because it is the one that prints when a
                document names nothing — and the one Delete refuses. */}
            {row.isDefault && <SettingsToneChip label="Default" tone="positive" outlined />}
          </Box>
          <Typography component="div" sx={{ fontSize: 12, lineHeight: 1.4, color: palette.text.secondary }}>
            <TruncatedText text={row.description || '—'} />
          </Typography>
        </Box>
      ),
    },
    {
      id: 'layout',
      label: 'Layout',
      width: '14%',
      cellSx: { maxWidth: 0 },
      render: (row) => (
        <Stacked
          primary={PRINT_LAYOUT_LABELS[row.layout]}
          // The alignment is the thing that distinguishes two otherwise
          // identical "Logo + Text" rows.
          secondary={ALIGNMENT_LABELS[row.textAlignment]}
        />
      ),
    },
    {
      id: 'paper',
      label: 'Paper',
      width: '20%',
      cellSx: { maxWidth: 0 },
      render: (row) => (
        <Stacked
          primary={PAPER_SIZE_LABELS[row.paperSize]}
          secondary={`${ORIENTATION_LABELS[row.orientation]} · ${MARGIN_LABELS[row.margin]}`}
        />
      ),
    },
    {
      id: 'updatedAt',
      label: 'Last updated',
      width: '20%',
      cellSx: { maxWidth: 0 },
      render: (row) => (
        <Box sx={{ minWidth: 0 }}>
          <Typography
            sx={{
              fontSize: 14,
              lineHeight: 1.4,
              fontVariantNumeric: 'tabular-nums',
              color: palette.text.primary,
            }}
          >
            {formatDate(row.updatedAt)}
          </Typography>
          <Typography sx={{ fontSize: 12, lineHeight: 1.4, color: palette.text.secondary }}>
            {row.versions} {row.versions === 1 ? 'version' : 'versions'} · created by{' '}
            {row.createdBy || '—'}
          </Typography>
        </Box>
      ),
    },
    {
      id: 'actions',
      label: 'Action',
      width: 68,
      align: 'right',
      render: (row) => (
        <ActionMenu
          ariaLabel={`Actions for ${row.name}`}
          items={[
            {
              label: 'Preview',
              icon: <VisibilityOutlinedIcon />,
              onClick: () => onPreview(row),
            },
            gate({
              label: 'Edit',
              icon: <EditOutlinedIcon />,
              onClick: () => onEdit(row),
            }, 'settings.manage_print_configurations'),
            gate({
              label: 'Duplicate',
              icon: <ContentCopyOutlinedIcon />,
              disabled: isBusy,
              onClick: () => onDuplicate(row),
            }, 'settings.manage_print_configurations'),
            gate({
              label: 'Set as default',
              icon: <StarOutlineIcon />,
              // Already the default, so the item would do nothing.
              disabled: row.isDefault || isBusy,
              tooltip: row.isDefault ? 'This is already the default configuration.' : undefined,
              onClick: () => onSetDefault(row),
            }, 'settings.set_default_print_configuration'),
            gate({
              label: 'Delete',
              icon: <MaterialSymbol name="delete" size={16} />,
              color: palette.negative.main,
              // Refused on the default: documents naming no configuration
              // would have nothing to print under.
              disabled: row.isDefault,
              tooltip: row.isDefault
                ? 'The default configuration cannot be deleted. Set another one as default first.'
                : undefined,
              onClick: () => onDelete(row),
            }, 'settings.manage_print_configurations'),
          ]}
        />
      ),
    },
  ];

  return (
    <DataTable<PrintConfiguration>
      columns={columns}
      rows={rows}
      loading={loading}
      skeletonRows={rowsPerPage}
      getRowKey={(row) => row.id}
      // `fixed` shares the leftover proportionally when a column drops, so the
      // remaining percentages need no rewriting. On a phone only the name and
      // the kebab are left and the name should take whatever is going, which is
      // what `auto` does.
      tableLayout={isBelowSm ? 'auto' : 'fixed'}
      minWidth={isBelowSm ? 0 : 1100}
      fillHeight
      searched={!!query}
      filtered={filtered}
      footer={
        <Paginator
          page={page}
          totalPages={totalPages}
          totalRecord={matchedRows}
          defaultSize={rowsPerPage}
          onPageChange={onPageChange}
          onRecordsPerPageChange={onRowsPerPageChange}
        />
      }
    />
  );
}
