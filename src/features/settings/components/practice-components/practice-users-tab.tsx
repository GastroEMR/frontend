import { useState } from 'react';
import { Box, Typography } from '@mui/material';
import { ConfirmationPopUp, CustomButton } from '../../../../components/common';
import { downloadCsv, toCsv } from '../../../../lib/csv';
import { describeApiError } from '../../../../lib/api-error';
import { formatDateTime } from '../../../../lib/formatters';
import { useSnackbar } from '../../../../hooks/use-snackbar';
import { palette } from '../../../../theme/palette';
import {
  activeFilterCount,
  usePracticeUsers,
  type UserFilters,
} from '../../hooks/practice-hooks/practice-use-users';
import {
  toApiProvider,
  toApiStaff,
  useArchiveUser,
  useCreateProvider,
  useCreateStaff,
  useDirectoryRecord,
  useResendProviderInvite,
  useSetUserStatus,
  useUpdateProvider,
  useUpdateStaff,
} from '../../hooks/practice-hooks/practice-use-providers';
import {
  USER_STATUS_META,
  USER_TYPE_META,
} from '../../constants/practice-constants/user-constants';
import { practiceUserName, type PracticeUser } from '../../types';
import type { SettableStatusEnum } from '../../../../sdk/schemas';
import AddProviderDrawer from './add-provider-drawer';
import AddUserDrawer from './add-user-drawer';
import PracticeUsersTable from './practice-users-table';
import ViewUserDrawer from './view-user-drawer';

export interface PracticeUsersTabProps {
  /** Search text, owned by the page so the box can sit in its toolbar. */
  query: string;
  /** The three filters, owned by the page for the same reason. */
  filters: UserFilters;
  /** Which create form the page's toolbar has asked for, if any. */
  creating: 'provider' | 'user' | null;
  onCloseCreate: () => void;
}

/**
 * The Users tab: everyone with an account on the portal.
 *
 * The search box and the filter panel live in the page toolbar beside the Add
 * buttons, so this tab takes the query and the filters as props rather than
 * owning them — one toolbar for the page, whichever tab is open.
 */
export default function PracticeUsersTab({
  query,
  filters,
  creating,
  onCloseCreate,
}: PracticeUsersTabProps) {
  const [deleting, setDeleting] = useState<PracticeUser | null>(null);
  const [viewing, setViewing] = useState<PracticeUser | null>(null);

  const { showSuccess, snackbar } = useSnackbar();
  const createProvider = useCreateProvider();
  const updateProvider = useUpdateProvider();
  const resendInvite = useResendProviderInvite();
  const createStaff = useCreateStaff();
  const updateStaff = useUpdateStaff();
  const setUserStatus = useSetUserStatus();
  const archiveDirectoryRow = useArchiveUser();

  /*
   * Status and archive go through the *account*, so they reach every row.
   *
   * They used to pick an endpoint by `type` and address the profile, which left
   * an account carrying neither profile — the superuser, anything seeded before
   * the directory existed — listed but impossible to act on: its `profileId`
   * was empty and the request went to `staff//`.
   *
   * Editing the record itself still goes through `providers/` or `staff/`
   * below, because that *is* profile-shaped: forty fields or five.
   */
  /*
   * `locked` and `suspended` are reached by events, never written — the API
   * rejects them and nothing here offers them, so the row menu's wider union is
   * cast down at the boundary rather than widening the API's side.
   */
  const setRowStatus = (user: PracticeUser, status: PracticeUser['status']) =>
    setUserStatus.mutateAsync({
      uuid: user.id,
      data: { status: status as SettableStatusEnum },
    });

  const archiveRow = (user: PracticeUser) =>
    archiveDirectoryRow.mutateAsync({ uuid: user.id });

  const {
    visibleRows,
    isLoading,
    matchedRows,
    page,
    totalPages,
    rowsPerPage,
    directionFor,
    handleToggleSort,
    handlePageChange,
    handleRowsPerPageChange,
    selectedIds,
    selectedCount,
    isPageSelected,
    isPagePartiallySelected,
    toggleRowSelection,
    togglePageSelection,
    clearSelection,
    selectedUsers,
  } = usePracticeUsers(query, filters);

  /** Which provider the edit drawer is open on, if any. */
  const [editing, setEditing] = useState<PracticeUser | null>(null);

  /*
   * The record the drawer fills from, fetched by id rather than taken from the
   * row that was clicked. The row carries the same fields, but it may have been
   * on screen for a while — opening Edit on a stale copy is how two people
   * overwrite each other with fields neither of them touched. Falls back to the
   * clicked row so the form has something the instant it opens.
   */
  const { record: editingRecord } = useDirectoryRecord(editing?.id);
  const editingForDrawer = editingRecord ?? editing;

  /** One row's status, from the row menu. */
  const setStatus = async (id: string, status: PracticeUser['status']) => {
    const user = visibleRows.find((row) => row.id === id);
    if (!user) return;

    try {
      const { data } = await setRowStatus(user, status);
      showSuccess(data.message);
    } catch (error) {
      // Caught rather than left to reject: an uncaught rejection here is a
      // console message the user never sees, so the row simply appeared not to
      // respond to the menu they had just used.
      showSuccess(
        describeApiError(error, `${practiceUserName(user)} could not be updated.`),
      );
    }
  };

  /**
   * Send one provider their set-password link again.
   *
   * The API refuses for an inactive account and for one that has already been
   * accepted, and says which — so its sentence is shown rather than a cheerful
   * "sent" over a mail that never went.
   */
  const inviteOne = async (user: PracticeUser) => {
    try {
      const { data } = await resendInvite.mutateAsync({ uuid: user.id });
      // The 400 and 404 arms carry no body, so the generated type is a union
      // with `void`; only the 200 has a sentence to show.
      showSuccess(data && 'message' in data ? data.message : `Invite sent to ${user.email}.`);
    } catch (error) {
      showSuccess(describeApiError(error, `The invite to ${user.email} could not be sent.`));
    }
  };

  /** Archive one row. Soft: it leaves the directory but is not destroyed. */
  const archiveUser = async (user: PracticeUser) => {
    try {
      const { data } = await archiveRow(user);
      showSuccess(data.message);
    } catch (error) {
      // Same reason as `setStatus`: silence reads as the Delete button being
      // broken rather than as the delete having failed.
      showSuccess(
        describeApiError(error, `${practiceUserName(user)} could not be archived.`),
      );
    }
  };

  const filterCount = activeFilterCount(filters);

  /* The uniqueness checks the two forms run against. Derived rather than held,
   * so a just-added account is already taken by the time the next form opens. */
  /**
   * The selection, as a CSV the practice can hand to somebody.
   *
   * The columns are the ones the table shows, in the same order — an export
   * that reorders or renames them makes the file harder to reconcile against
   * the screen it came from.
   */
  const handleExport = () => {
    const csv = toCsv(selectedUsers, [
      { header: 'Name', value: (row) => practiceUserName(row) },
      { header: 'Email', value: (row) => row.email },
      { header: 'Phone', value: (row) => row.phone },
      { header: 'Account', value: (row) => USER_TYPE_META[row.type].label },
      // The drawer's Type field, matching the column it is exported from.
      { header: 'Type', value: (row) => row.provider?.providerType || row.role },
      { header: 'Status', value: (row) => USER_STATUS_META[row.status].label },
      {
        header: 'Last Login',
        value: (row) => (row.lastLoginAt ? formatDateTime(row.lastLoginAt) : 'Never logged in'),
      },
      { header: 'Created By', value: (row) => row.createdBy },
      { header: 'NPI', value: (row) => row.provider?.npi ?? '' },
    ]);

    downloadCsv(`practice-users-${selectedUsers.length}.csv`, csv);
    showSuccess(`Exported ${selectedUsers.length} ${selectedUsers.length === 1 ? 'user' : 'users'}.`);
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0 }}>
      {/*
        The selection bar appears above the table only while rows are selected —
        it replaces nothing and pushes nothing. A checkbox column with no way to
        act on the selection is worse than no checkbox column.
      */}
      {selectedCount > 0 && (
        <Box
          sx={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            gap: 1.5,
            px: 2,
            py: 1,
            mb: 1.5,
            flexShrink: 0,
            borderRadius: '8px',
            backgroundColor: palette.primary['00'],
            border: `1px solid ${palette.primary['20']}`,
          }}
        >
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
            <Typography sx={{ fontSize: 13, fontWeight: 600, color: palette.primary['90'] }}>
              {selectedCount} selected
            </Typography>
            {/*
              Kept, though the design has no Clear: a selection survives paging,
              so without this the only way out of "50 on page 1 plus 10 on page
              2" is to visit both pages and untick each header box — and the
              export would meanwhile be writing all sixty into the file.
            */}
            <CustomButton variant="text" size="sm" onClick={clearSelection}>
              Clear
            </CustomButton>
          </Box>

          <Box
            sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 0.5, ml: 'auto' }}
          >
            {/* Export is the only bulk action. Status, role, invite, password
                reset and delete are per-row work — they stay in the row menu,
                where the person acting on them can see which row they are on. */}
            <CustomButton variant="outline" size="sm" onClick={handleExport}>
              Export
            </CustomButton>
          </Box>
        </Box>
      )}

      <Box sx={{ flex: 1, minHeight: 0 }}>
        <PracticeUsersTable
          rows={visibleRows}
          loading={isLoading}
          page={page}
          totalPages={totalPages}
          matchedRows={matchedRows}
          rowsPerPage={rowsPerPage}
          query={query}
          hasFilters={filterCount > 0}
          directionFor={directionFor}
          onToggleSort={handleToggleSort}
          isBusy={setUserStatus.isPending || resendInvite.isPending}
          onPageChange={handlePageChange}
          onRowsPerPageChange={handleRowsPerPageChange}
          selectedIds={selectedIds}
          isPageSelected={isPageSelected}
          isPagePartiallySelected={isPagePartiallySelected}
          onToggleRow={toggleRowSelection}
          onTogglePage={togglePageSelection}
          onView={setViewing}
          onEdit={setEditing}
          onSetStatus={setStatus}
          onDelete={setDeleting}
          onResendInvite={(user) => void inviteOne(user)}
        />
      </Box>

      <ViewUserDrawer
        user={viewing}
        onClose={() => setViewing(null)}
      />

      {/*
        Each drawer does both jobs for its own half of the directory: `editing`
        relabels it, prefills it, and makes the save below a PATCH instead of a
        POST. Which drawer opens follows the row's own type — a staff account
        has five fields and no provider record, so the forty-field provider form
        cannot edit one.
      */}
      <AddProviderDrawer
        open={creating === 'provider' || editing?.type === 'provider'}
        editing={editing?.type === 'provider' ? editingForDrawer : null}
        onClose={() => {
          setEditing(null);
          onCloseCreate();
        }}
        onSave={async (values) => {
          /*
           * The server is the record either way. It owns email and NPI
           * uniqueness and answers with the sentence to show — a rejection
           * propagates out of here and the drawer keeps itself open with the
           * message against the form.
           *
           * PATCH, not PUT: this form collects what onboarding asks for, so a
           * full replace would blank the credentialing and payer-enrolment
           * columns it never showed.
           */
          const { data } = editing
            ? await updateProvider.mutateAsync({
                // The profile's id, not the account's: the record being edited is
                // profile-shaped, and `providers/`/`staff/` key on that id.
                uuid: editing.profileId,
                data: toApiProvider(values),
              })
            : await createProvider.mutateAsync({ data: toApiProvider(values) });

          setEditing(null);
          // The API's own wording — it knows whether an invite actually went
          // out, which an inactive provider does not get.
          showSuccess(data.message);
        }}
      />

      <AddUserDrawer
        open={creating === 'user' || editing?.type === 'user'}
        editing={editing?.type === 'user' ? editingForDrawer : null}
        onClose={() => {
          setEditing(null);
          onCloseCreate();
        }}
        onSave={async (values) => {
          // Same bargain as onboarding a provider: the server creates the
          // account, mails the same invite, owns email uniqueness and answers
          // with the sentence to show.
          const { data } = editing
            ? await updateStaff.mutateAsync({
                // The profile's id, not the account's — except for an account
                // with no profile yet, which `staff/` accepts by account id
                // and gives one on save.
                uuid: editing.profileId || editing.id,
                data: toApiStaff(values),
              })
            : await createStaff.mutateAsync({ data: toApiStaff(values) });

          setEditing(null);
          showSuccess(data.message);
        }}
      />

      <ConfirmationPopUp
        open={deleting !== null}
        onClose={() => setDeleting(null)}
        onConfirm={() => {
          if (deleting) void archiveUser(deleting);
          setDeleting(null);
        }}
        confirmLabel="Delete"
        destructive
        title="Delete User?"
        message="Are you sure you want to delete this user? Anything they signed or authored stays on record."
      />

      {snackbar}
    </Box>
  );
}
