import { useState } from 'react';
import { Box, Typography } from '@mui/material';
import { ConfirmationPopUp } from '../../../../components/common';
import { useAppointmentStatuses } from '../../hooks/appointment-hooks/appointment-use-statuses';
import { palette } from '../../../../theme/palette';
import type { AppointmentStatus } from '../../types';
import AppointmentStatusDrawer from './appointment-status-drawer';
import AppointmentStatusTable from './appointment-status-table';

export interface AppointmentStatusTabProps {
  /** Search text, owned by the page so one search box can serve every tab. */
  query: string;
}

/**
 * The Appointment Status tab: the list, and the drawer that edits a status.
 * Statuses are not created here — each one carries a `system_code` the
 * scheduler keys off, which the database seeds and this form cannot set.
 */
export default function AppointmentStatusTab({ query }: AppointmentStatusTabProps) {
  const {
    visibleRows,
    page,
    totalPages,
    totalRows,
    rowsPerPage,
    directionFor,
    handleToggleSort,
    handlePageChange,
    handleRowsPerPageChange,
    handleSubmit,
    handleDelete,
    isSaving,
    isLoading,
    saveError,
    snackbar,
  } = useAppointmentStatuses({ query });

  const [editing, setEditing] = useState<AppointmentStatus | null>(null);
  const [deleting, setDeleting] = useState<AppointmentStatus | null>(null);

  const closeDrawer = () => setEditing(null);

  return (
    <Box sx={{ height: '100%', minHeight: 0, display: 'flex', flexDirection: 'column' }}>
      {saveError && (
        <Typography sx={{ fontSize: 13, color: palette.negative.main, mb: 1 }}>
          {saveError}
        </Typography>
      )}
      <AppointmentStatusTable
        rows={visibleRows}
        loading={isLoading}
        page={page}
        totalPages={totalPages}
        totalRows={totalRows}
        rowsPerPage={rowsPerPage}
        query={query}
        directionFor={directionFor}
        onToggleSort={handleToggleSort}
        onPageChange={handlePageChange}
        onRowsPerPageChange={handleRowsPerPageChange}
        onEdit={setEditing}
        onDelete={setDeleting}
      />

      <ConfirmationPopUp
        open={deleting !== null}
        onClose={() => setDeleting(null)}
        onConfirm={() => {
          if (deleting) handleDelete(deleting.id);
          setDeleting(null);
        }}
        confirmLabel="Delete"
        destructive
        title="Delete Status?"
        message="Are you sure you want to delete this status? Appointments already in this status keep it until they are moved."
      />

      {/*
        Keyed by the record so opening a different status remounts the form with
        fresh defaults. `CustomDrawer` keeps its children mounted, so without
        this the previous status's values would still be in the fields.
      */}
      <AppointmentStatusDrawer
        key={editing?.id ?? 'closed'}
        open={editing !== null}
        onClose={closeDrawer}
        editing={editing}
        onSubmit={(draft) => handleSubmit(draft, editing?.id ?? null)}
        isSaving={isSaving}
        onDelete={setDeleting}
      />
      {snackbar}
    </Box>
  );
}
