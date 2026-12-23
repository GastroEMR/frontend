import { useState } from 'react';
import { Badge, Box, Popover, Typography } from '@mui/material';
import { useNavigate } from 'react-router-dom';
import {
  CustomButton,
  CustomSearchFilter,
  MaterialSymbol,
  Paginator,
  listFilterPopoverPaperSx,
  listPageSx,
  listTableRegionSx,
  listToolbarActionsSx,
  listToolbarSx,
} from '../../../components/common';
import { palette } from '../../../theme/palette';
import PatientDirectoryFiltersPanel from '../components/patient-directory-components/patient-directory-filters-panel';
import PatientDirectoryTable from '../components/patient-directory-components/patient-directory-table';
import { activeFilterCount, usePatientsTable } from '../hooks/use-patients-table';
import PermissionGate from '../../auth/components/permission-gate';

/** Patients — the chart roster, served by `GET /api/patients/`. */
export default function PatientDirectoryPage() {
  const navigate = useNavigate();
  const table = usePatientsTable();
  const [filterAnchor, setFilterAnchor] = useState<HTMLElement | null>(null);
  const filterCount = activeFilterCount(table.filters);

  /** Paginator prints "1-10 of N Rows" off the server's count. */
  const footer = (
    <Paginator
      page={table.page}
      totalPages={table.totalPages}
      totalRecord={table.totalRows}
      defaultSize={table.rowsPerPage}
      onPageChange={table.handlePageChange}
      onRecordsPerPageChange={table.handleRowsPerPageChange}
    />
  );

  return (
    <Box sx={listPageSx}>
      <Box sx={listToolbarSx}>
        <Typography component="h1" sx={{ fontSize: 18, fontWeight: 600, color: palette.text.primary }}>
          Patients
        </Typography>

        <Box sx={listToolbarActionsSx}>
          <CustomSearchFilter
            textData={{ placeholder: 'Search by Patient Name, MRN or Contact Number' }}
            onSearch={table.setSearch}
            hasStartSearchIcon
            width={{ xs: '100%', sm: '300px' }}
          />

          <Badge
            badgeContent={filterCount}
            color="primary"
            invisible={filterCount === 0}
            sx={{ '& .MuiBadge-badge': { fontSize: 10, height: 16, minWidth: 16 } }}
          >
            <CustomButton
              variant="outline"
              icon={<MaterialSymbol name="filter_alt" size={16} />}
              onClick={(event) => setFilterAnchor(event.currentTarget)}
              aria-label={filterCount ? `Filters, ${filterCount} applied` : 'Filters'}
            >
              Filters
            </CustomButton>
          </Badge>

          <PermissionGate permission="patients.add_patient">
            <CustomButton
              icon={<MaterialSymbol name="add" size={16} />}
              onClick={() => navigate('/patients/new')}
            >
              New Patient
            </CustomButton>
          </PermissionGate>
        </Box>
      </Box>

      {table.pinned.length > 0 && (
        <Box role="status" sx={{ display: 'flex', alignItems: 'center', gap: 1.5, flexWrap: 'wrap', px: 2, py: 1, borderRadius: '8px', backgroundColor: palette.secondary['10'], fontSize: 13, color: palette.text.primary }}>
          Showing today&apos;s patients from the dashboard ({table.pinned.length}).
          <CustomButton variant="text" size="sm" onClick={table.clearPinned}>Show all patients</CustomButton>
        </Box>
      )}

      <Box sx={listTableRegionSx}>
        <PatientDirectoryTable
          rows={table.pagedRows}
          loading={table.isLoading}
          searched={!!table.search.trim()}
          filtered={filterCount > 0 || table.pinned.length > 0}
          error={table.isError}
          directionFor={table.directionFor}
          onToggleSort={table.handleToggleSort}
          onOpen={(patient) => navigate(`/patients/${patient.id}`)}
          footer={footer}
        />
      </Box>

      <Popover
        open={filterAnchor !== null}
        anchorEl={filterAnchor}
        onClose={() => setFilterAnchor(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
        transformOrigin={{ vertical: 'top', horizontal: 'left' }}
        slotProps={{ paper: { sx: listFilterPopoverPaperSx } }}
      >
        <PatientDirectoryFiltersPanel
          filters={table.filters}
          onChange={table.setFilters}
          onDone={() => setFilterAnchor(null)}
        />
      </Popover>

      {/* Says what the switch just did to the patient's portal access — the
          half of the change that does not show up in the row. */}
    </Box>
  );
}
