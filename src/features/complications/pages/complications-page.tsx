import { useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Badge, Box, Popover } from '@mui/material';
// An SVG, not a `MaterialSymbol`: `filter_alt` is absent from the webfont
// subset Google serves for `icon_names` in index.html, so the button rendered
// its own ligature text ("filter_alt") instead of a funnel. The other icons
// here are in the subset and stay on the font.
import FilterAltOutlinedIcon from '@mui/icons-material/FilterAltOutlined';
import {
  ConfirmationPopUp,
  CustomButton,
  CustomSearchFilter,
  MaterialSymbol,
  listFilterPopoverPaperSx,
  listPageSx,
  listTableRegionSx,
  listToolbarActionsSx,
  listToolbarSx,
} from '../../../components/common';
import { useSnackbar } from '../../../hooks/use-snackbar';
import { describeApiError } from '../../../lib/api-error';
import { formatDateTime } from '../../../lib/formatters';
import PermissionGate from '../../auth/components/permission-gate';
import ComplicationFormDrawer from '../components/complication-form-drawer';
import ComplicationTable from '../components/complication-table';
import ComplicationViewDrawer from '../components/complication-view-drawer';
import ComplicationsFiltersPanel from '../components/complications-filters-panel';
import ComplicationsPrintSheet from '../components/complications-print-sheet';
import ComplicationsStats from '../components/complications-stats';
import {
  activeComplicationFilterCount,
  COMPLICATION_TYPE_META,
  EMPTY_COMPLICATION_FILTERS,
  formatOccurredOn,
} from '../constants/complications-constants';
import { useComplications } from '../hooks/complications-use-list';
import { useComplicationSummary } from '../hooks/complications-use-summary';
import type { Complication, ComplicationFilters } from '../types';

/** The tiles sit between two bands, so they carry their own breathing room. */
const statsBandSx = { mt: 2.5, mb: 0.5, flexShrink: 0 };

/**
 * Complications Tracker: the log, the figures above it, and a printable signed
 * report. Print builds a real PDF off-screen (`ComplicationsPrintSheet`) rather
 * than printing this page, so nothing here needs print styling. `head` is the
 * Settings → Reports tab strip, on the toolbar's left.
 */
export default function ComplicationsPage({ head }: { head: ReactNode }) {
  const { showSuccess, showError, snackbar } = useSnackbar();
  const [search, setSearch] = useState('');
  const [filters, setFilters] = useState<ComplicationFilters>(EMPTY_COMPLICATION_FILTERS);
  const [filterAnchor, setFilterAnchor] = useState<HTMLElement | null>(null);
  const [form, setForm] = useState<{ open: boolean; editing: Complication | null }>({ open: false, editing: null });
  const [viewing, setViewing] = useState<Complication | null>(null);
  const [deleting, setDeleting] = useState<Complication | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  // Whether the report is being built off-screen for the print dialog.
  const [printing, setPrinting] = useState(false);

  const log = useComplications({ search, filters });
  const { summary, isLoading: summaryLoading } = useComplicationSummary(log.listParams);

  const filterCount = activeComplicationFilterCount(filters);
  const scopeLabel = [
    filters.from || filters.to ? `${filters.from ? formatOccurredOn(filters.from) : '…'} – ${filters.to ? formatOccurredOn(filters.to) : '…'}` : 'All dates',
    filters.types.length ? filters.types.map((t) => COMPLICATION_TYPE_META[t].label).join(', ') : null,
    search.trim() ? `Matching "${search.trim()}"` : null,
    `${log.totalRows} recorded`,
    `Printed ${formatDateTime(new Date().toISOString())}`,
  ].filter(Boolean).join(' · ');

  return (
    <Box sx={listPageSx}>
      <Box sx={listToolbarSx}>
        {head}
        <Box
          sx={[
            listToolbarActionsSx,
            {
              // Phones: under the search, Filters and Print share a row and Record
              // takes the next, each stretched edge to edge rather than ragged.
              // Every wrapper down to the <button> (Badge, PermissionGate, CustomButton's div) widens too.
              '@media (max-width:599.95px)': {
                '& > :not(:first-child)': { flex: '1 1 auto' },
                '& > :not(:first-child) *:has(button), & > :not(:first-child) button': { width: '100%' },
              },
            },
          ]}
        >
          {/* Searching and filtering are their own code (KAN-2456); viewing the log is not enough. */}
          <PermissionGate permission="complications.search_complications">
            <CustomSearchFilter
              textData={{ placeholder: 'Search patient or procedure' }}
              onSearch={setSearch}
              hasStartSearchIcon
              width={{ xs: '100%', sm: '280px' }}
            />
          </PermissionGate>
          <Badge badgeContent={filterCount} color="primary" invisible={filterCount === 0} sx={{ '& .MuiBadge-badge': { fontSize: 10, height: 16, minWidth: 16 } }}>
            <PermissionGate permission="complications.search_complications">
              <CustomButton variant="outline" icon={<FilterAltOutlinedIcon sx={{ fontSize: 16 }} />} onClick={(e) => setFilterAnchor(e.currentTarget)} aria-label={filterCount ? `Filters, ${filterCount} applied` : 'Filters'}>
                Filters
              </CustomButton>
            </PermissionGate>
          </Badge>
          <PermissionGate permission="complications.print_report">
            <CustomButton variant="outline" icon={<MaterialSymbol name="print" size={16} />} loading={printing} disabled={log.totalRows === 0} onClick={() => setPrinting(true)}>
              Print Report
            </CustomButton>
          </PermissionGate>
          <PermissionGate permission="complications.record_complication">
            <CustomButton icon={<MaterialSymbol name="add" size={16} />} onClick={() => setForm({ open: true, editing: null })}>
              Record Complication
            </CustomButton>
          </PermissionGate>
        </Box>
      </Box>

      <Box sx={statsBandSx}>
        <ComplicationsStats summary={summary} loading={summaryLoading} />
      </Box>

      <Box sx={listTableRegionSx}>
        <ComplicationTable
          rows={log.visibleRows}
          page={log.page}
          totalPages={log.totalPages}
          totalRows={log.totalRows}
          rowsPerPage={log.rowsPerPage}
          loading={log.isLoading}
          searched={search.trim() !== ''}
          filtered={filterCount > 0}
          error={log.isError}
          directionFor={log.directionFor}
          onToggleSort={log.handleToggleSort}
          onPageChange={log.handlePageChange}
          onRowsPerPageChange={log.handleRowsPerPageChange}
          onView={setViewing}
          onEdit={(row) => setForm({ open: true, editing: row })}
          onDelete={(row) => { setDeleteError(null); setDeleting(row); }}
        />
      </Box>

      <Popover open={filterAnchor !== null} anchorEl={filterAnchor} onClose={() => setFilterAnchor(null)} anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }} transformOrigin={{ vertical: 'top', horizontal: 'left' }} slotProps={{ paper: { sx: listFilterPopoverPaperSx } }}>
        <ComplicationsFiltersPanel filters={filters} onChange={setFilters} onDone={() => setFilterAnchor(null)} />
      </Popover>

      <ComplicationViewDrawer open={viewing !== null} viewing={viewing} onClose={() => setViewing(null)} />

      <ComplicationFormDrawer
        open={form.open}
        editing={form.editing}
        onClose={() => setForm({ open: false, editing: null })}
        onSubmit={async (values) => {
          if (form.editing) {
            await log.updateComplication(form.editing.uuid, values);
            showSuccess('Complication updated successfully.');
          } else {
            await log.createComplication(values);
            showSuccess('Complication recorded successfully.');
          }
        }}
      />

      <ConfirmationPopUp
        open={deleting !== null}
        onClose={() => setDeleting(null)}
        loading={log.isDeleting}
        onConfirm={async () => {
          const row = deleting;
          if (!row) return;
          try {
            await log.deleteComplication(row.uuid);
            setDeleting(null);
            showSuccess('Complication deleted successfully.');
          } catch (error) {
            // The server's sentence belongs in the dialog, not a toast that fades while the question is still open.
            setDeleteError(describeApiError(error, 'The complication could not be deleted.'));
          }
        }}
        destructive
        title="Delete Complication?"
        confirmLabel="Delete"
        errorMessage={deleteError}
        message={deleting ? `${COMPLICATION_TYPE_META[deleting.complication_type].label} recorded for ${deleting.procedure_name} on ${formatOccurredOn(deleting.occurred_on)} will be removed from the tracker.` : ''}
      />

      {snackbar}

      {printing &&
        createPortal(
          // Off-screen rather than hidden: `elementToPdf` measures real layout,
          // which a `display: none` element does not have.
          <Box aria-hidden sx={{ position: 'fixed', left: '-10000px', top: 0 }}>
            <ComplicationsPrintSheet
              rows={log.printRows}
              total={log.totalRows}
              summary={summary}
              scopeLabel={scopeLabel}
              onDone={(ok) => {
                setPrinting(false);
                if (!ok) showError('Could not generate the PDF. Please try again.');
              }}
            />
          </Box>,
          document.body,
        )}
    </Box>
  );
}
