import { Box, Typography, useMediaQuery, useTheme } from '@mui/material';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import LockOpenOutlinedIcon from '@mui/icons-material/LockOpenOutlined';
import SendOutlinedIcon from '@mui/icons-material/SendOutlined';
import VisibilityOutlinedIcon from '@mui/icons-material/VisibilityOutlined';
import {
  CustomCheckbox,
  DataTable,
  MaterialSymbol,
  Paginator,
  UserAvatar,
  type DataTableColumn,
} from '../../../../components/common';
import { ActionMenu, type ActionMenuItem } from '../../../../components/common/action-menu';
import { formatDateTime, formatPhone } from '../../../../lib/formatters';
import { getSettingsPracticeUsersAvatarRetrieveUrl } from '../../../../sdk/settings-practice-users';
import { palette } from '../../../../theme/palette';
import {
  roleTone,
  USER_STATUS_META,
  USER_TYPE_META,
} from '../../constants/practice-constants/user-constants';
import {
  practiceUserName,
  type PracticeUser,
  type PracticeUserSortKey,
  type SortDirection,
} from '../../types';
import { SortableHeader } from '../../../../components/common';
import SettingsToneChip from '../settings-tone-chip';
import { TruncatedText } from '../../../../components/common';
import { useItemGate } from '../../../auth/hooks/use-permissions';
import { getSession } from '../../../auth/auth-storage';
import { useCanToggleAccount } from '../../hooks/practice-hooks/practice-use-role-options';

const SUPER_ADMIN_ONLY = 'Only a Super Admin can switch off or delete a Super Admin';
/* KAN-2074 — the API refuses it too. */
const OWN_ACCOUNT = 'You cannot deactivate or delete your own account';

export interface PracticeUsersTableProps {
  rows: PracticeUser[];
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
  hasFilters: boolean;
  directionFor: (key: PracticeUserSortKey) => SortDirection | null;
  onToggleSort: (key: PracticeUserSortKey) => void;
  onPageChange: (event: React.ChangeEvent<unknown> | null, page: number) => void;
  onRowsPerPageChange: (rowsPerPage: number) => void;
  selectedIds: Set<string>;
  isPageSelected: boolean;
  isPagePartiallySelected: boolean;
  onToggleRow: (id: string) => void;
  onTogglePage: () => void;
  onView: (user: PracticeUser) => void;
  onEdit: (user: PracticeUser) => void;
  onSetStatus: (id: string, status: PracticeUser['status']) => void;
  onDelete: (user: PracticeUser) => void;
  onResendInvite: (user: PracticeUser) => void;
  /** A status or invite write is in flight: hold the write actions. */
  isBusy?: boolean;
}

/** Narrow fixed columns: a checkbox and a kebab menu, not content. */
const SELECT_COLUMN_WIDTH = 56;
const ACTIONS_COLUMN_WIDTH = 68;

/** The user list. */
export default function PracticeUsersTable({
  rows,
  loading,
  page,
  totalPages,
  matchedRows,
  rowsPerPage,
  query,
  hasFilters,
  directionFor,
  onToggleSort,
  onPageChange,
  onRowsPerPageChange,
  selectedIds,
  isPageSelected,
  isPagePartiallySelected,
  onToggleRow,
  onTogglePage,
  onView,
  onEdit,
  onSetStatus,
  onDelete,
  onResendInvite,
  isBusy = false,
}: PracticeUsersTableProps) {
  /* A provider's row asks for the provider codes, anyone else's for the user
   * codes — the same split the API makes. */
  const itemGate = useItemGate();
  const canToggleAccount = useCanToggleAccount();
  const codeFor = (row: PracticeUser, action: 'edit' | 'toggle') =>
    `users.${action}_${row.type === 'provider' ? 'provider' : 'user'}`;
  /* The role's code, and for switching off or deleting a Super Admin also
   * being one — the API refuses everyone else. */
  const myId = getSession()?.uuid;
  const gate = (item: ActionMenuItem, code: string, row?: PracticeUser): ActionMenuItem =>
    row && row.id === myId
      ? { ...item, disabled: true, tooltip: OWN_ACCOUNT }
      : row && !canToggleAccount(row.accessRole)
        ? { ...item, disabled: true, tooltip: SUPER_ADMIN_ONLY }
        : itemGate(item, code);
  const theme = useTheme();
  const isBelowSm = useMediaQuery(theme.breakpoints.down('sm'));

  const columns: DataTableColumn<PracticeUser>[] = [
    {
      id: 'select',
      label: (
        <CustomCheckbox
          checked={isPageSelected}
          indeterminate={isPagePartiallySelected}
          onChange={onTogglePage}
          showText={false}
          data-testid="select-page"
        />
      ),
      width: SELECT_COLUMN_WIDTH,
      render: (row) => (
        <CustomCheckbox
          checked={selectedIds.has(row.id)}
          onChange={() => onToggleRow(row.id)}
          showText={false}
        />
      ),
    },
    {
      id: 'name',
      label: (
        <SortableHeader
          label="Name"
          direction={directionFor('name')}
          onToggle={() => onToggleSort('name')}
        />
      ),
      width: '16%',
      cellSx: { maxWidth: 0 },
      render: (row) => (
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, minWidth: 0 }}>
          {/* Initials rather than a blank circle: at fifty rows the avatar is
              what the eye returns to, and it should carry something. */}
          <UserAvatar
            path={row.avatarUrl ? getSettingsPracticeUsersAvatarRetrieveUrl(row.id) : null}
            version={row.avatarUrl}
            firstName={row.firstName}
            lastName={row.lastName}
            size={26}
          />
          <Box
            component="button"
            type="button"
            onClick={() => onView(row)}
            sx={{
              minWidth: 0,
              border: 'none',
              background: 'none',
              cursor: 'pointer',
              p: 0,
              font: 'inherit',
              fontWeight: 500,
              textAlign: 'left',
              color: palette.primary['80'],
              '&:hover': { textDecoration: 'underline' },
            }}
          >
            <TruncatedText text={practiceUserName(row)} />
          </Box>
        </Box>
      ),
    },
    {
      id: 'email',
      label: 'Email',
      width: '13%',
      cellSx: { maxWidth: 0 },
      // Not sortable: a directory is not read in address order, and the design
      // marks only five columns.
      render: (row) => <TruncatedText text={row.email || '—'} />,
    },
    {
      id: 'phone',
      label: 'Phone',
      width: '10%',
      cellSx: { fontVariantNumeric: 'tabular-nums' },
      render: (row) => formatPhone(row.phone) || '—',
    },
    {
      id: 'type',
      // "Account", not "Type": this is the provider/staff split — which half
      // of the directory the person is in.
      label: (
        <SortableHeader
          label="Account"
          direction={directionFor('type')}
          onToggle={() => onToggleSort('type')}
        />
      ),
      width: '7%',
      render: (row) => (
        <SettingsToneChip
          label={USER_TYPE_META[row.type].label}
          tone={USER_TYPE_META[row.type].tone}
        />
      ),
    },
    {
      id: 'role',
      label: (
        <SortableHeader
          label="Role"
          direction={directionFor('role')}
          onToggle={() => onToggleSort('role')}
        />
      ),
      width: '13%',
      cellSx: { maxWidth: 0 },
      /* The access role the account holds — what it may do. */
      render: (row) =>
        row.accessRoleName ? (
          <SettingsToneChip label={row.accessRoleName} tone={roleTone(row.accessRoleName)} />
        ) : (
          '—'
        ),
    },
    {
      id: 'status',
      label: (
        <SortableHeader
          label="Status"
          direction={directionFor('status')}
          onToggle={() => onToggleSort('status')}
        />
      ),
      // 12%: "Pending Invitation" ellipsizes below this at the 1400px floor.
      width: '12%',
      render: (row) => (
        <SettingsToneChip
          label={USER_STATUS_META[row.status].label}
          tone={USER_STATUS_META[row.status].tone}
        />
      ),
    },
    {
      id: 'lastLoginAt',
      label: (
        <SortableHeader
          label="Last Login"
          direction={directionFor('lastLoginAt')}
          onToggle={() => onToggleSort('lastLoginAt')}
        />
      ),
      width: '12%',
      cellSx: { fontVariantNumeric: 'tabular-nums' },
      render: (row) =>
        row.lastLoginAt ? (
          formatDateTime(row.lastLoginAt)
        ) : (
          // Named rather than blank: "has never signed in" is a fact about the
          // account, and an empty cell reads as a rendering fault.
          <Typography component="span" sx={{ fontSize: 14, color: palette.text.disabled }}>
            Never Logged In
          </Typography>
        ),
    },
    {
      id: 'createdBy',
      label: 'Created By',
      width: '9%',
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
          ariaLabel={`Actions for ${practiceUserName(row)}`}
          items={[
            { label: 'View', icon: <VisibilityOutlinedIcon />, onClick: () => onView(row) },
            gate({ label: 'Edit', icon: <EditOutlinedIcon />, onClick: () => onEdit(row) }, codeFor(row, 'edit')),
            /*
             * The menu changes with the row, because the useful action does.
             * A locked account needs unlocking, a pending one needs its
             * invitation sending again, and an active one needs neither — a
             * fixed menu would offer all three to everybody, two of them inert.
             */
            ...(row.status === 'pending'
              ? [
                  gate({
                    label: 'Resend invitation',
                    icon: <SendOutlinedIcon />,
                    disabled: isBusy,
                    onClick: () => onResendInvite(row),
                  }, 'users.add_user'),
                ]
              : []),
            ...(row.status === 'locked' || row.status === 'suspended'
              ? [
                  gate({
                    label: row.status === 'locked' ? 'Unlock' : 'Reinstate',
                    icon: <LockOpenOutlinedIcon />,
                    disabled: isBusy,
                    onClick: () => onSetStatus(row.id, 'active'),
                  }, codeFor(row, 'toggle'), row),
                ]
              : []),
            ...(row.status === 'active'
              ? [
                  gate({
                    label: 'Deactivate',
                    icon: <LockOpenOutlinedIcon />,
                    disabled: isBusy,
                    onClick: () => onSetStatus(row.id, 'inactive'),
                  }, codeFor(row, 'toggle'), row),
                ]
              : []),
            ...(row.status === 'inactive'
              ? [
                  gate({
                    label: 'Reactivate',
                    icon: <LockOpenOutlinedIcon />,
                    disabled: isBusy,
                    onClick: () => onSetStatus(row.id, 'active'),
                  }, codeFor(row, 'toggle'), row),
                ]
              : []),
            gate(
              {
                label: 'Delete',
                icon: <MaterialSymbol name="delete" size={16} />,
                color: palette.negative.main,
                onClick: () => onDelete(row),
              },
              codeFor(row, 'toggle'),
              row,
            ),
          ]}
        />
      ),
    },
  ];

  return (
    <DataTable<PracticeUser>
      compactPhone
      columns={columns}
      rows={rows}
      loading={loading}
      skeletonRows={rowsPerPage}
      getRowKey={(row) => row.id}
      tableLayout="fixed"
      /*
        A floor for the columns actually on screen, so the table scrolls
        sideways rather than crushing them — but no floor on a phone, where
        five columns fit and a 1400px minimum would be the one thing still
        forcing the page sideways.
      */
      minWidth={isBelowSm ? 0 : 1400}
      fillHeight
      searched={!!query}
      filtered={hasFilters}
      rowSx={(row) =>
        // The selected rows are tinted, so a selection survives scrolling past
        // the checkbox column on a narrow screen.
        selectedIds.has(row.id) ? { backgroundColor: palette.primary['00'] } : undefined
      }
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
