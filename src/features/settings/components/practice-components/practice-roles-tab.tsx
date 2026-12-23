import { useState } from 'react';
import { Box } from '@mui/material';
import { useNavigate } from 'react-router-dom';
import { ConfirmationPopUp } from '../../../../components/common';
import { useSnackbar } from '../../../../hooks/use-snackbar';
import { usePermissionCatalog } from '../../hooks/practice-hooks/practice-use-permission-catalog';
import { usePracticeRoles } from '../../hooks/practice-hooks/practice-use-roles';
import type { PracticeRole } from '../../types';
import PracticeRolesTable from './practice-roles-table';
import RoleDrawer from './role-drawer';

export interface PracticeRolesTabProps {
  /** Search text, owned by the page so one search box can serve every tab. */
  query: string;
  /** The page's "Add Role" button, which lives in the header beside the search. */
  isCreateOpen: boolean;
  onCloseCreate: () => void;
}

/**
 * The Roles & Responsibility tab: every role, and how much of the app it reaches.
 *
 * The permission editor is a separate route rather than a drawer — it is a
 * three-pane screen over 203 toggles, which is a page.
 */
export default function PracticeRolesTab({
  query,
  isCreateOpen,
  onCloseCreate,
}: PracticeRolesTabProps) {
  const navigate = useNavigate();
  const {
    visibleRoles,
    isLoading,
    page,
    totalPages,
    matchedRows,
    rowsPerPage,
    handlePageChange,
    handleRowsPerPageChange,
    handleDelete,
    handleSave,
  } = usePracticeRoles(query);
  /*
   * Still fetched, though no column shows it: creating a role seeds its codes
   * from the catalog. Cached for the session, so this costs one request.
   */
  const { catalog, isPending: isCatalogPending } = usePermissionCatalog();
  const [deleting, setDeleting] = useState<PracticeRole | null>(null);
  const [editing, setEditing] = useState<PracticeRole | null>(null);
  const { showSuccess, showError, snackbar } = useSnackbar();

  const isDrawerOpen = isCreateOpen || editing !== null;

  const closeDrawer = () => {
    setEditing(null);
    onCloseCreate();
  };

  /*
   * Every *other* role's name, for the duplicate check. Searched-away rows are
   * absent from `visibleRoles`, so the check is only as complete as the list —
   * the API owns the real answer and refuses a clash with its own message,
   * which the drawer places on the field.
   */
  const otherNames = visibleRoles
    .filter((role) => role.id !== editing?.id)
    .map((role) => role.name);

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0 }}>
      <Box sx={{ flex: 1, minHeight: 0 }}>
        <PracticeRolesTable
          rows={visibleRoles}
          query={query}
          // The rows are the only thing the table waits for now — the catalog
          // is for the drawer, not for a column.
          loading={isLoading}
          page={page}
          totalPages={totalPages}
          matchedRows={matchedRows}
          rowsPerPage={rowsPerPage}
          onPageChange={handlePageChange}
          onRowsPerPageChange={handleRowsPerPageChange}
          onManagePermissions={(role) => navigate(`/settings/practice/roles/${role.id}`)}
          onEdit={setEditing}
          onDelete={setDeleting}
        />
      </Box>

      <ConfirmationPopUp
        open={deleting !== null}
        onClose={() => setDeleting(null)}
        onConfirm={() => {
          if (!deleting) return;
          const { name } = deleting;
          handleDelete(deleting.id)
            .then(() => showSuccess(`${name} deleted.`))
            // The protected role is refused by the API too, and its message is
            // the one worth reading.
            .catch((error: Error) => showError(error.message));
          setDeleting(null);
        }}
        confirmLabel="Delete"
        destructive
        title="Delete Role?"
        message={
          deleting
            ? // The user count is the whole question: deleting a role in use
              // leaves those accounts with no permissions at all.
              `Are you sure you want to delete this role? ${deleting.userCount} ${
                deleting.userCount === 1 ? 'account holds' : 'accounts hold'
              } this role and would be left without one.`
            : ''
        }
      />

      <RoleDrawer
        open={isDrawerOpen}
        onClose={closeDrawer}
        editing={editing}
        existingNames={otherNames}
        // A new role's permissions are seeded from the catalog, so creating one
        // before it lands would silently make a role granting nothing.
        isSeedPending={!editing && isCatalogPending}
        onSave={(values) =>
          handleSave(values, editing?.id ?? null, catalog).then(() =>
            showSuccess(editing ? `${values.name} updated.` : `${values.name} created.`),
          )
        }
      />

      {snackbar}
    </Box>
  );
}
