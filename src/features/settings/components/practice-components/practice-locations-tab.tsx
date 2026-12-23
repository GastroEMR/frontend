import { useEffect, useState } from 'react';
import { Box } from '@mui/material';
import { useLocation, useNavigate } from 'react-router-dom';
import { ConfirmationPopUp } from '../../../../components/common';
import { useSnackbar } from '../../../../hooks/use-snackbar';
import { describeApiError } from '../../../../lib/api-error';
import {
  usePracticeLocations,
  type LocationStatusFilter,
} from '../../hooks/practice-hooks/practice-use-locations';
import type { PracticeLocation } from '../../types';
import PracticeLocationsTable from './practice-locations-table';
import ViewLocationDrawer from './view-location-drawer';

export interface PracticeLocationsTabProps {
  /** Search text, owned by the page so one search box can serve every tab. */
  query: string;
  /** Active / inactive / both — the toolbar dropdown, server-side (`?status=`). */
  statusFilter: LocationStatusFilter;
}

/**
 * The Locations tab: every place the practice sees patients or bills from.
 *
 * Add and edit are a separate route rather than a drawer. The location form runs
 * to sixty-odd fields across a dozen sections — that is a page, and squeezing it
 * into a panel would mean scrolling a form inside a scrolling page.
 */
export default function PracticeLocationsTab({ query, statusFilter }: PracticeLocationsTabProps) {
  const navigate = useNavigate();

  const {
    visibleRows,
    matchedRows,
    isLoading,
    page,
    totalPages,
    rowsPerPage,
    directionFor,
    handleToggleSort,
    handlePageChange,
    handleRowsPerPageChange,
    handleToggleStatus,
    handleDelete,
  } = usePracticeLocations(query, statusFilter);

  const { showSuccess, snackbar } = useSnackbar();

  // The add/edit page saves and comes back here; its toast shows on arrival.
  const { pathname, state } = useLocation();
  const flash = (state as { flash?: string } | null)?.flash;
  useEffect(() => {
    if (flash) {
      showSuccess(flash);
      navigate(pathname, { replace: true, state: null });
    }
  }, [flash, navigate, pathname, showSuccess]);
  const [pendingStatusId, setPendingStatusId] = useState<string | null>(null);

  /*
   * Both writes are awaited and caught. An uncaught rejection here is a console
   * message the user never sees, so the row would simply appear not to respond
   * to the menu they had just used.
   */
  const toggleStatus = async (location: PracticeLocation) => {
    setPendingStatusId(location.id);
    try {
      const { data } = await handleToggleStatus(location);
      showSuccess(data.message);
    } catch (error) {
      showSuccess(describeApiError(error, `${location.name} could not be updated.`));
    }
    setPendingStatusId(null);
  };

  const archive = async (location: PracticeLocation) => {
    try {
      const { data } = await handleDelete(location.id);
      showSuccess(data.message);
    } catch (error) {
      showSuccess(describeApiError(error, `${location.name} could not be archived.`));
    }
  };

  const [deleting, setDeleting] = useState<PracticeLocation | null>(null);
  const [viewing, setViewing] = useState<PracticeLocation | null>(null);

  /** Closed on the way through, so Edit replaces the detail view rather than
   * leaving it open behind the page it navigates to. */
  const openEdit = (location: PracticeLocation) => {
    setViewing(null);
    navigate(`/settings/practice/locations/${location.id}`);
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0 }}>
      <Box sx={{ flex: 1, minHeight: 0 }}>
        <PracticeLocationsTable
          filtered={statusFilter !== 'all'}
          rows={visibleRows}
          loading={isLoading}
          page={page}
          totalPages={totalPages}
          matchedRows={matchedRows}
          rowsPerPage={rowsPerPage}
          query={query}
          directionFor={directionFor}
          onToggleSort={handleToggleSort}
          onPageChange={handlePageChange}
          onRowsPerPageChange={handleRowsPerPageChange}
          onView={setViewing}
          onEdit={openEdit}
          onToggleStatus={(location) => void toggleStatus(location)}
          pendingStatusId={pendingStatusId}
          onDelete={setDeleting}
        />
      </Box>

      <ViewLocationDrawer location={viewing} onClose={() => setViewing(null)} />

      <ConfirmationPopUp
        open={deleting !== null}
        onClose={() => setDeleting(null)}
        onConfirm={() => {
          if (deleting) void archive(deleting);
          setDeleting(null);
        }}
        confirmLabel="Delete"
        destructive
        title="Delete Location?"
        message="Are you sure you want to delete this location? Appointments already booked there keep the location on record."
      />

      {snackbar}
    </Box>
  );
}
