import { Box, ButtonBase, Tooltip, Typography, useMediaQuery, useTheme } from '@mui/material';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import TuneOutlinedIcon from '@mui/icons-material/TuneOutlined';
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
import { ROLE_TYPE_LABELS } from '../../constants/practice-constants/role-constants';
import type { PracticeRole, RoleType } from '../../types';
import SettingsToneChip, { type ChipTone } from '../settings-tone-chip';
import { TruncatedText } from '../../../../components/common';
import { useItemGate } from '../../../auth/hooks/use-permissions';

export interface PracticeRolesTableProps {
  rows: PracticeRole[];
  query: string;
  page: number;
  totalPages: number;
  matchedRows: number;
  rowsPerPage: number;
  onPageChange: (event: React.ChangeEvent<unknown> | null, page: number) => void;
  onRowsPerPageChange: (rowsPerPage: number) => void;
  /**
   * True until the roles and the catalog have both arrived.
   *
   * Without it the table renders its empty state during the first fetch, and
   * "No roles yet." is a claim about the data, not a spinner — it reads as the
   * screen being unwired rather than still loading.
   */
  loading?: boolean;
  onManagePermissions: (role: PracticeRole) => void;
  onEdit: (role: PracticeRole) => void;
  onDelete: (role: PracticeRole) => void;
}

/**
 * How each role type reads.
 *
 * Two tones, and neither is a warning: the type says what kind of work a role
 * is for, not how much it grants. How much it grants is the "x / y" column
 * beside it, which is the honest number.
 */
const TYPE_TONES: Record<RoleType, ChipTone> = {
  clinical: 'informative',
  staff: 'neutral',
};

/**
 * "Amara Mensah\n07-30-2026" — who, over when.
 *
 * The name falls back to an em dash, matching `formatDate`: the seeded roles
 * were created by a migration rather than by a person, and a blank cell over a
 * date looks like a column that failed to load.
 */
function Stamp({ name, at }: { name: string; at: string }) {
  return (
    <Box sx={{ minWidth: 0 }}>
      <Typography sx={{ fontSize: 14, lineHeight: 1.4, color: palette.text.primary }}>
        {name || '—'}
      </Typography>
      <Typography
        sx={{
          fontSize: 12,
          lineHeight: 1.4,
          color: palette.text.secondary,
          fontVariantNumeric: 'tabular-nums',
        }}
      >
        {formatDate(at)}
      </Typography>
    </Box>
  );
}

/** The roles list. */
export default function PracticeRolesTable({
  rows,
  query,
  loading = false,
  page,
  totalPages,
  matchedRows,
  rowsPerPage,
  onPageChange,
  onRowsPerPageChange,
  onManagePermissions,
  onEdit,
  onDelete,
}: PracticeRolesTableProps) {
  const gate = useItemGate();
  const theme = useTheme();
  const isBelowSm = useMediaQuery(theme.breakpoints.down('sm'));

  const columns: DataTableColumn<PracticeRole>[] = [
    {
      id: 'name',
      label: 'Role Name',
      width: '22%',
      cellSx: { maxWidth: 0 },
      render: (row) => (
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, minWidth: 0 }}>
          <ButtonBase
            onClick={() => onManagePermissions(row)}
            sx={{
              font: 'inherit',
              fontWeight: 500,
              maxWidth: '100%',
              color: palette.primary['80'],
              borderRadius: '4px',
              px: 0.5,
              mx: -0.5,
              '&:hover': { textDecoration: 'underline' },
              '&.Mui-focusVisible': {
                outline: `2px solid ${palette.primary.main}`,
                outlineOffset: '-2px',
              },
            }}
          >
            <TruncatedText text={row.name} />
          </ButtonBase>

          {/* Marked in the list, not just on the detail page: the reason its
              Edit and Delete are greyed out should be visible before you
              click them. */}
          {row.isProtected && (
            <Tooltip title="Protected role — cannot be edited or deleted">
              <Box component="span" sx={{ display: 'inline-flex' }}>
                <SettingsToneChip label="Protected" tone="neutral" outlined />
              </Box>
            </Tooltip>
          )}
        </Box>
      ),
    },
    {
      id: 'type',
      label: 'Role Type',
      width: '12%',
      render: (row) => <SettingsToneChip label={ROLE_TYPE_LABELS[row.type]} tone={TYPE_TONES[row.type]} />,
    },
    {
      id: 'description',
      label: 'Description',
      // A fixed 320px at every screen width: descriptions run to a sentence or two, so they clip with an
      // ellipsis (full text on hover) rather than stretching the column. The inner box is the cell's 320px
      // less its 16px padding a side, and holds the width where the phone layout sizes cells to content.
      width: 320,
      cellSx: { maxWidth: 0 },
      render: (row) => (
        <Box sx={{ width: 288 }}>
          <TruncatedText text={row.description} />
        </Box>
      ),
    },
    {
      id: 'created',
      label: 'Created',
      width: '11%',
      cellSx: { maxWidth: 0 },
      render: (row) => <Stamp name={row.createdBy} at={row.createdAt} />,
    },
    {
      id: 'updated',
      label: 'Updated',
      width: '11%',
      cellSx: { maxWidth: 0 },
      render: (row) => <Stamp name={row.updatedBy} at={row.updatedAt} />,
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
            {
              label: 'Manage Permissions',
              icon: <TuneOutlinedIcon />,
              onClick: () => onManagePermissions(row),
            },
            // A protected row stays disabled for its own reason (the Protected
            // chip explains it); otherwise the role decides.
            row.isProtected
              ? { label: 'Edit', icon: <EditOutlinedIcon />, disabled: true, onClick: () => onEdit(row) }
              : gate({ label: 'Edit', icon: <EditOutlinedIcon />, onClick: () => onEdit(row) }, 'users.edit_role_permissions'),
            row.isProtected
              ? { label: 'Delete', icon: <MaterialSymbol name="delete" size={16} />, color: palette.negative.main, disabled: true, onClick: () => onDelete(row) }
              : gate(
                  { label: 'Delete', icon: <MaterialSymbol name="delete" size={16} />, color: palette.negative.main, onClick: () => onDelete(row) },
                  'users.delete_role',
                ),
          ]}
        />
      ),
    },
  ];

  return (
    <DataTable<PracticeRole>
      compactPhone
      columns={columns}
      rows={rows}
      getRowKey={(row) => row.id}
      /* Skeleton rows rather than "No roles yet." while the first page is in
         flight — an empty state reads as an answer, and that is the one thing
         it is not yet. `rowsPerPage` of them, so the table does not resize as
         the real rows land. */
      loading={loading}
      skeletonRows={rowsPerPage}
      tableLayout="fixed"
      minWidth={isBelowSm ? 0 : 900}
      // Fills the page and pins the paginator, so the rows scroll between the
      // sticky header and a fixed footer instead of moving the page.
      fillHeight
      searched={!!query}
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
