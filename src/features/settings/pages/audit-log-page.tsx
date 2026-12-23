import { useState, type ReactNode } from 'react';
import { Badge, Box, Popover } from '@mui/material';
import FileDownloadOutlinedIcon from '@mui/icons-material/FileDownloadOutlined';
import FilterListIcon from '@mui/icons-material/FilterList';
import { CustomButton, CustomSearchFilter } from '../../../components/common';
import { listFilterPopoverPaperSx } from '../../../components/common/list-page/list-page-styles';
import { describeApiError } from '../../../lib/api-error';
import { useSnackbar } from '../../../hooks/use-snackbar';
import { settingsAuditLogsExportRetrieve } from '../../../sdk/settings-audit';
import { useSettingsPracticeUsersList } from '../../../sdk/settings-practice-users';
import AuditFiltersPanel from '../components/audit-components/audit-filters-panel';
import AuditLogTable from '../components/audit-components/audit-log-table';
import ViewAuditEntryDrawer from '../components/audit-components/view-audit-entry-drawer';
import {
  activeAuditFilterCount,
  auditListParams,
  EMPTY_AUDIT_FILTERS,
  useAuditLog,
  type AuditFilters,
} from '../hooks/audit-hooks/audit-use-log';
import type { AuditEntry } from '../types';
import PermissionGate from '../../auth/components/permission-gate';
import { useCan } from '../../auth/hooks/use-permissions';

const SEARCH_CODE = 'settings.search_audit_log';

/**
 * Audit Logs (Settings → Reports): who did what, to whose record, and whether it worked. `head` is the
 * Reports tab strip (change request #43), on the toolbar's left.
 *
 * Read-only end to end — no create, no edit, no delete. What the screen offers
 * instead is every way of narrowing a log too long to read: search, four filter
 * groups, and an export of whatever is left.
 */
export default function AuditLogPage({ head }: { head: ReactNode }) {
  const { showSuccess, showError, snackbar } = useSnackbar();
  const canSearch = useCan(SEARCH_CODE);

  const [query, setQuery] = useState('');
  const [filters, setFilters] = useState<AuditFilters>(EMPTY_AUDIT_FILTERS);
  /*
   * The anchor is held in state rather than a ref: `Popover` reads it while this
   * component renders, and a ref read during render is both a stale-value hazard
   * and against the repo's lint.
   */
  const [filterAnchor, setFilterAnchor] = useState<HTMLElement | null>(null);
  const [viewing, setViewing] = useState<AuditEntry | null>(null);

  const {
    rows,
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
  } = useAuditLog(query, filters);

  // The directory, for the User filter: one page is plenty for a practice, and
  // the API caps `page_size` at 200 anyway.
  const usersQuery = useSettingsPracticeUsersList({ page_size: 200, ordering: 'last_name' });
  const users = (usersQuery.data?.data.results ?? []).map((user) => ({
    value: user.uuid,
    label: user.full_name || user.email,
  }));

  const filterCount = activeAuditFilterCount(filters);

  /**
   * Server-side CSV of everything the filters left — the table only holds one
   * page now. Same params as the list, so the file matches the screen.
   */
  const handleExport = async () => {
    try {
      const response = await settingsAuditLogsExportRetrieve(auditListParams(query.trim(), filters));
      // The API answers text/csv; the client hands non-JSON through as a string.
      const blob = new Blob(['\ufeff', String(response.data ?? '')], {
        type: 'text/csv;charset=utf-8;',
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'audit-log.csv';
      link.click();
      URL.revokeObjectURL(url);
      showSuccess(`Exported ${totalRows} entries.`);
    } catch (error) {
      showError(describeApiError(error, 'The export could not be generated. Please try again.'));
    }
  };

  return (
    <Box
      sx={{
        px: { xs: 1, sm: 2 },
        py: { xs: 1, sm: 2 },
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        minHeight: 0,
      }}
    >
      <Box
        sx={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 1.5,
          flexShrink: 0,
        }}
      >
        {head}

        {/* A full row on a phone, with Filters / Export kept right where they wrap under the search. */}
        <Box
          sx={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'flex-end',
            gap: 1,
            minWidth: 0,
            flex: { xs: '1 1 100%', sm: '0 1 auto' },
            // Phones: Filters and Export split the row under the search edge to
            // edge. Every wrapper down to the <button> (Badge, PermissionGate,
            // CustomButton's div) widens too.
            '@media (max-width:599.95px)': {
              '& > :not(:first-child)': { flex: '1 1 0' },
              '& > :not(:first-child) *:has(button), & > :not(:first-child) button': { width: '100%' },
            },
          }}
        >
          {/* Search, filters and the entry detail are their own code (KAN-2456); viewing the list is not enough. */}
          <PermissionGate permission={SEARCH_CODE}>
            <CustomSearchFilter
              textData={{ placeholder: 'Search by User, Event, Resource, Patient Name or MRN' }}
              hasStartSearchIcon
              onSearch={setQuery}
              // Its own row on a phone; the default 13rem from sm up.
              width={{ xs: '100%', sm: '13rem' }}
            />
          </PermissionGate>

          <Badge badgeContent={filterCount} color="primary">
            <PermissionGate permission={SEARCH_CODE}>
              <CustomButton
                variant="outline"
                icon={<FilterListIcon sx={{ fontSize: 16 }} />}
                aria-label={filterCount ? `Filters, ${filterCount} applied` : 'Filters'}
                onClick={(event) => setFilterAnchor(event.currentTarget)}
              >
                Filters
              </CustomButton>
            </PermissionGate>
          </Badge>

          <PermissionGate permission="settings.export_audit_log">
            <CustomButton
              variant="outline"
              icon={<FileDownloadOutlinedIcon sx={{ fontSize: 16 }} />}
              // Nothing to write is not an export; the button says so by being off.
              disabled={totalRows === 0}
              onClick={handleExport}
            >
              Export
            </CustomButton>
          </PermissionGate>
        </Box>
      </Box>

      <Box sx={{ flex: 1, minHeight: 0, mt: 1.5 }}>
        <AuditLogTable
          rows={rows}
          page={page}
          totalPages={totalPages}
          totalRows={totalRows}
          rowsPerPage={rowsPerPage}
          loading={isLoading}
          searched={query.trim() !== ''}
          filtered={filterCount > 0}
          error={isError}
          directionFor={directionFor}
          onToggleSort={handleToggleSort}
          onPageChange={handlePageChange}
          onRowsPerPageChange={handleRowsPerPageChange}
          onView={canSearch ? setViewing : undefined}
        />
      </Box>

      <Popover
        open={filterAnchor !== null}
        anchorEl={filterAnchor}
        onClose={() => setFilterAnchor(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
        transformOrigin={{ vertical: 'top', horizontal: 'left' }}
        // The shared list-filter paper, minus its width — the panel inside
        // carries its own breakpoint width, and 320 here would strand 60px of
        // empty paper beside it on a phone.
        slotProps={{ paper: { sx: { ...listFilterPopoverPaperSx, width: 'auto' } } }}
      >
        <AuditFiltersPanel
          filters={filters}
          users={users}
          onChange={setFilters}
          onDone={() => setFilterAnchor(null)}
        />
      </Popover>

      <ViewAuditEntryDrawer entry={viewing} onClose={() => setViewing(null)} />

      {snackbar}
    </Box>
  );
}
