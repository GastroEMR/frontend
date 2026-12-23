import { Box, ButtonBase, useMediaQuery, useTheme } from '@mui/material';
import ContentCopyOutlinedIcon from '@mui/icons-material/ContentCopyOutlined';
import CheckOutlinedIcon from '@mui/icons-material/CheckOutlined';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import VisibilityOffOutlinedIcon from '@mui/icons-material/VisibilityOffOutlined';
import VisibilityOutlinedIcon from '@mui/icons-material/VisibilityOutlined';
import {
  ACTIONS_COLUMN_WIDTH,
  DataTable,
  MaterialSymbol,
  Paginator,
  type DataTableColumn,
} from '../../../../components/common';
import { ActionMenu } from '../../../../components/common/action-menu';
import { formatDate } from '../../../../lib/formatters';
import { palette } from '../../../../theme/palette';
import { useItemGate } from '../../../auth/hooks/use-permissions';
import { TEMPLATE_TYPE_LABELS } from '../../constants/documents-constants/note-template-constants';
import type { NoteTemplate, NoteTemplateSortKey, SortDirection } from '../../types';
import { SortableHeader } from '../../../../components/common';
import { TruncatedText } from '../../../../components/common';

export interface NoteTemplatesTableProps {
  rows: NoteTemplate[];
  loading: boolean;
  page: number;
  totalPages: number;
  totalRows: number;
  rowsPerPage: number;
  query: string;
  directionFor: (key: NoteTemplateSortKey) => SortDirection | null;
  onToggleSort: (key: NoteTemplateSortKey) => void;
  onPageChange: (event: React.ChangeEvent<unknown> | null, page: number) => void;
  onRowsPerPageChange: (rowsPerPage: number) => void;
  onOpen: (row: NoteTemplate) => void;
  onView: (row: NoteTemplate) => void;
  onDuplicate: (row: NoteTemplate) => void;
  onToggleActive: (row: NoteTemplate) => void;
  onDelete: (row: NoteTemplate) => void;
}

/**
 * The saved templates for one tab.
 *
 * The name is the link into the builder — a template has one thing you do with
 * it, and putting that on the name means the row needs no Open action.
 */
export default function NoteTemplatesTable({
  rows,
  loading,
  page,
  totalPages,
  totalRows,
  rowsPerPage,
  query,
  directionFor,
  onToggleSort,
  onPageChange,
  onRowsPerPageChange,
  onOpen,
  onView,
  onDuplicate,
  onToggleActive,
  onDelete,
}: NoteTemplatesTableProps) {
  const gate = useItemGate();
  const theme = useTheme();
  const isBelowSm = useMediaQuery(theme.breakpoints.down('sm'));

  const columns: DataTableColumn<NoteTemplate>[] = [
    {
      id: 'name',
      label: (
        <SortableHeader
          label="Template Name"
          direction={directionFor('name')}
          onToggle={() => onToggleSort('name')}
        />
      ),
      width: '30%',
      cellSx: { maxWidth: 0 },
      render: (row) => (
        <ButtonBase
          onClick={() => onOpen(row)}
          sx={{
            maxWidth: '100%',
            font: 'inherit',
            fontWeight: 700,
            textAlign: 'left',
            color: palette.primary['80'],
            textDecoration: 'underline',
            '&:hover': { color: palette.primary.main },
          }}
        >
          <TruncatedText text={row.name} />
        </ButtonBase>
      ),
    },
    {
      id: 'status',
      label: 'Status',
      width: '12%',
      render: (row) => (
        <Box
          component="span"
          sx={{
            px: 1,
            py: 0.25,
            borderRadius: '999px',
            fontSize: 12,
            fontWeight: 500,
            color: row.isActive ? palette.positive['70'] : palette.negative.main,
            backgroundColor: row.isActive ? palette.positive['01'] : palette.negative['01'],
          }}
        >
          {row.isActive ? 'Active' : 'Inactive'}
        </Box>
      ),
    },
    {
      id: 'type',
      label: (
        <SortableHeader
          label="Type"
          direction={directionFor('type')}
          onToggle={() => onToggleSort('type')}
        />
      ),
      width: '14%',
      render: (row) => TEMPLATE_TYPE_LABELS[row.type],
    },
    {
      id: 'createdAt',
      label: (
        <SortableHeader
          label="Created at"
          direction={directionFor('createdAt')}
          onToggle={() => onToggleSort('createdAt')}
        />
      ),
      width: '18%',
      // Tabular figures so the dates line up on their separators down the column.
      cellSx: { fontVariantNumeric: 'tabular-nums' },
      render: (row) => formatDate(row.createdAt),
    },
    {
      id: 'createdBy',
      label: (
        <SortableHeader
          label="Created by"
          direction={directionFor('createdBy')}
          onToggle={() => onToggleSort('createdBy')}
        />
      ),
      width: '22%',
      cellSx: { maxWidth: 0 },
      render: (row) => <TruncatedText text={row.createdBy} />,
    },
    {
      id: 'actions',
      label: 'Action',
      width: ACTIONS_COLUMN_WIDTH,
      align: 'right',
      render: (row) => (
        <ActionMenu
          ariaLabel={`Actions for ${row.name}`}
          items={[
            { label: 'View', icon: <VisibilityOutlinedIcon />, onClick: () => onView(row) },
            gate({ label: 'Edit', icon: <EditOutlinedIcon />, onClick: () => onOpen(row) }, 'settings.edit_note_template'),
            gate({
              label: 'Duplicate',
              icon: <ContentCopyOutlinedIcon />,
              onClick: () => onDuplicate(row),
            }, 'settings.edit_note_template'),
            gate(
              row.isActive
                ? { label: 'Mark inactive', icon: <VisibilityOffOutlinedIcon />, onClick: () => onToggleActive(row) }
                : { label: 'Mark active', icon: <CheckOutlinedIcon />, onClick: () => onToggleActive(row) },
              'settings.edit_note_template',
            ),
            gate({
              label: 'Delete',
              icon: <MaterialSymbol name="delete" size={16} />,
              color: palette.negative.main,
              onClick: () => onDelete(row),
              disabled: row.inUse,
              tooltip: row.inUse ? 'This template is already used in an encounter. Mark it inactive if it will not be used in the future.' : undefined,
            }, 'settings.delete_note_template'),
          ]}
        />
      ),
    },
  ];

  return (
    <Box sx={{ height: '100%', minHeight: 0 }}>
      <DataTable<NoteTemplate>
        columns={columns}
        rows={rows}
        loading={loading}
        getRowKey={(row) => row.id}
        tableLayout="fixed"
        minWidth={isBelowSm ? 0 : 820}
        fillHeight
        searched={!!query}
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
    </Box>
  );
}
