import { useState } from 'react';
import { Box, Typography } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import DownloadOutlinedIcon from '@mui/icons-material/DownloadOutlined';
import { useNavigate } from 'react-router-dom';
import {
  ConfirmationPopUp,
  CustomButton,
  CustomSearchFilter,
  listPageSx,
  listTableRegionSx,
  listToolbarActionsSx,
  listToolbarSx,
} from '../../../components/common';
import { useSnackbar } from '../../../hooks/use-snackbar';
import { describeApiError } from '../../../lib/api-error';
import { palette } from '../../../theme/palette';
import MedicationDialog from '../components/medication-dialog';
import MedicationTable from '../components/medication-table';
import { toolbarButtonsSx } from '../constants/inventory-constants';
import { useMedicationExport } from '../hooks/inventory-use-export';
import { useMedications } from '../hooks/inventory-use-medications';
import type { Medication } from '../types';
import PermissionGate from '../../auth/components/permission-gate';

/**
 * Inventory → Medications: what the practice stocks, and how much of each is
 * left.
 *
 * The quantity here is not editable from this screen. It is whatever the count
 * sheet last confirmed, and a box for it would let this list disagree with the
 * document that produced it.
 */
export default function InventoryListPage() {
  const navigate = useNavigate();
  const { showSuccess, showError, snackbar } = useSnackbar();

  const [search, setSearch] = useState('');

  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [editing, setEditing] = useState<Medication | null>(null);
  const [deleting, setDeleting] = useState<Medication | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const {
    visibleRows,
    page,
    totalPages,
    totalRows,
    rowsPerPage,
    isLoading,
    isError,
    directionFor,
    handleToggleSort,
    handlePageChange,
    handleRowsPerPageChange,
    handleSubmit,
    handleToggleActive,
    handleDelete,
    isDeleting,
  } = useMedications(search);
  const { exportMedications, isExporting } = useMedicationExport(showError);

  const isFormOpen = isCreateOpen || editing !== null;

  const closeForm = () => {
    setEditing(null);
    setIsCreateOpen(false);
  };

  return (
    <Box sx={listPageSx}>
      <Box sx={listToolbarSx}>
        <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1.5, minWidth: 0 }}>
          <Typography
            component="h1"
            sx={{ fontSize: 18, fontWeight: 600, color: palette.text.primary }}
          >
            Stock levels
          </Typography>
          <CustomButton variant="text" onClick={() => navigate('/inventory')}>
            Back to the count sheet
          </CustomButton>
        </Box>

        <Box sx={{ ...listToolbarActionsSx, ...toolbarButtonsSx }}>
          <CustomSearchFilter
            textData={{ placeholder: 'Search name or strength' }}
            width={{ xs: '100%', sm: '260px' }}
            onSearch={setSearch}
            hasStartSearchIcon
          />

          <PermissionGate permission="inventory.export_sheet">
            <CustomButton
              variant="outline"
              icon={<DownloadOutlinedIcon sx={{ fontSize: 16 }} />}
              loading={isExporting}
              disabled={totalRows === 0}
              onClick={() => void exportMedications(search)}
            >
              Export CSV
            </CustomButton>
          </PermissionGate>

          <PermissionGate permission="inventory.add_medication">
            <CustomButton
              icon={<AddIcon sx={{ fontSize: 18 }} />}
              onClick={() => setIsCreateOpen(true)}
            >
              Add Medication
            </CustomButton>
          </PermissionGate>
        </Box>
      </Box>

      <Box sx={listTableRegionSx}>
        <MedicationTable
          rows={visibleRows}
          page={page}
          totalPages={totalPages}
          totalRows={totalRows}
          rowsPerPage={rowsPerPage}
          loading={isLoading}
          searched={search.trim() !== ''}
          error={isError}
          directionFor={directionFor}
          onToggleSort={handleToggleSort}
          onPageChange={handlePageChange}
          onRowsPerPageChange={handleRowsPerPageChange}
          onViewHistory={(row) => navigate(`/inventory/medications/${row.id}`)}
          onEdit={setEditing}
          onToggleActive={async (row) => {
            try {
              await handleToggleActive(row);
              showSuccess('Medication updated successfully.');
            } catch (error) {
              showError(describeApiError(error, `${row.name} could not be updated.`));
            }
          }}
          onDelete={(row) => {
            setDeleteError(null);
            setDeleting(row);
          }}
        />
      </Box>

      <MedicationDialog
        open={isFormOpen}
        onClose={closeForm}
        editing={editing}
        onSubmit={async (values) => {
          try {
            await handleSubmit(values, editing?.id ?? null);
            showSuccess(editing ? 'Medication updated successfully.' : 'Medication added successfully.');
          } catch (error) {
            // Rethrown so the drawer stays open with the user's values intact.
            showError(describeApiError(error, 'The medication could not be saved.'));
            throw error;
          }
        }}
      />

      <ConfirmationPopUp
        open={deleting !== null}
        onClose={() => setDeleting(null)}
        loading={isDeleting}
        onConfirm={async () => {
          const row = deleting;
          if (!row) return;
          try {
            await handleDelete(row.id);
            setDeleting(null);
            showSuccess('Medication deleted successfully.');
          } catch (error) {
            // A drug that has been counted cannot be removed. That is the
            // server's sentence and it belongs in the dialog, not a toast that
            // disappears while the user is still looking at the question.
            setDeleteError(describeApiError(error, `${row.name} could not be deleted.`));
          }
        }}
        destructive
        title="Delete Medication?"
        confirmLabel="Delete"
        errorMessage={deleteError}
        message="Are you sure you want to delete this medication? Counts already filed against it are not affected."
      />

      {snackbar}
    </Box>
  );
}
