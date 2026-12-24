import { useState } from 'react';
import { Badge, Box, Popover } from '@mui/material';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ConfirmationPopUp,
  CustomButton,
  CustomSearchFilter,
  MaterialSymbol,
  Paginator,
  PillTabs,
  listFilterPopoverPaperSx,
  listPageSx,
  listTableRegionSx,
  listToolbarActionsSx,
  listToolbarSx,
} from '../../../components/common';
import { useSnackbar } from '../../../hooks/use-snackbar';
import { describeApiError } from '../../../lib/api-error';
import LeadDetailsDialog from '../components/lead-details-dialog';
import LeadExistingPatientDialog from '../components/lead-existing-patient-dialog';
import LeadFiltersPanel from '../components/lead-filters-panel';
import LeadRejectDialog from '../components/lead-reject-dialog';
import LeadsTable from '../components/leads-table';
import QrCardDialog from '../components/qr-card-dialog';
import { HAS_SCREENING } from '../hooks/use-screening';
import {
  PATIENT_DIRECTORY,
  findDuplicates,
  fullName,
} from '../data/leads-mock-data';
import { EMPTY_LEAD_FILTERS, activeFilterCount, useLeadsTable } from '../hooks/use-leads-table';
import type { Lead as ApiLead, LeadsExportListParams } from '../../../sdk/schemas';
import type { DirectoryPatient, Lead, LeadTab } from '../types';
import PermissionGate from '../../auth/components/permission-gate';
import { useCsvDownload } from '../../settings/hooks/use-csv-download';
import { leadsExportList } from '../../../sdk/leads';

const TABS: { value: LeadTab; label: string }[] = [
  { value: 'active', label: 'Active Leads' },
  { value: 'rejected', label: 'Rejected Leads' },
];

/**
 * Leads — the website-enquiry inbox. Two lists, not one list with a filter:
 * the inbox is worked every morning, the Rejected tab is looked back at when
 * somebody rings again. The tab lives in the URL (`/leads/<tab>`) so either
 * list is shareable and survives a reload.
 */
export default function LeadsPage() {
  const navigate = useNavigate();
  const { tab } = useParams<{ tab: string }>();
  const activeTab: LeadTab = tab === 'rejected' ? 'rejected' : 'active';

  const table = useLeadsTable(activeTab);
  const { showSuccess, showError, snackbar } = useSnackbar();
  // Server-built CSV of the whole filtered list; the server audits it (KAN-722).
  const { download: exportLeads, isBusy: isExporting } = useCsvDownload<[LeadsExportListParams]>(
    leadsExportList,
    () => 'leads.csv',
    showError,
    'The export could not be downloaded. Please try again.',
  );

  const [filterAnchor, setFilterAnchor] = useState<HTMLElement | null>(null);
  const [showCard, setShowCard] = useState(false);
  const [detailsId, setDetailsId] = useState<string | null>(null);
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [reopeningId, setReopeningId] = useState<string | null>(null);
  const [existingMatches, setExistingMatches] = useState<{
    leadId: string;
    matches: DirectoryPatient[];
  } | null>(null);

  /** Dialogs hold ids, not snapshots — a transition re-renders them live. */
  const leadById = (id: string | null) =>
    id ? (table.leads.find((lead) => lead.id === id) ?? null) : null;
  const detailsLead = leadById(detailsId);
  const rejectingLead = leadById(rejectingId);
  const reopeningLead = leadById(reopeningId);
  const existingLead = leadById(existingMatches?.leadId ?? null);

  const handleTabChange = (next: LeadTab) => {
    // Carrying a query or filter across lists silently hides rows on arrival.
    table.setSearch('');
    table.setFilters(EMPTY_LEAD_FILTERS);
    setFilterAnchor(null);
    navigate(`/leads/${next}`);
  };

  const handleReject = (reason: string, note: string) => {
    if (!rejectingLead) return;
    const name = fullName(rejectingLead);
    table
      .rejectLead(rejectingLead.id, reason, note)
      .then(() => showSuccess(`${name} rejected.`))
      .catch((error) => showError(describeApiError(error, `Could not reject ${name}.`)));
    setRejectingId(null);
  };

  const handleReopen = () => {
    if (!reopeningLead) return;
    const lead = reopeningLead;
    const name = fullName(lead);
    table
      .reopenLead(lead.id)
      .then((response) => {
        // The SDK types the reopen body as `void | Lead`; it always carries the lead.
        const status = (response.data as ApiLead | undefined)?.status;
        showSuccess(`${name} reopened — back in Active Leads as ${status === 'draft' ? 'Draft' : 'New'}.`);
      })
      .catch((error) => showError(describeApiError(error, `Could not reopen ${name}.`)));
    setReopeningId(null);
  };

  /**
   * Convert to Patient: the duplicate check runs FIRST. Matches open the
   * "already a patient" dialog; a clean lead goes straight to the Add Patient
   * form, prefilled from the submission.
   */
  const startConversion = (lead: Lead) => {
    const matches = findDuplicates(lead, PATIENT_DIRECTORY);
    if (matches.length > 0) {
      setExistingMatches({ leadId: lead.id, matches });
    } else {
      navigate(`/patients/new?lead=${lead.id}`);
    }
  };

  /** View Patient: the chart this lead became. Only a converted lead shows the button. */
  const openChart = (lead: Lead) => {
    if (lead.conversion) navigate(`/patients/${lead.conversion.patientUuid}`);
  };

  const filterCount = activeFilterCount(table.filters);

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
        <PillTabs
          value={activeTab}
          options={TABS}
          onChange={handleTabChange}
          ariaLabel="Leads"
          variant="segmented"
        />

        <Box sx={listToolbarActionsSx}>
          {/* Keyed by tab so the box clears with the query it produced. */}
          <CustomSearchFilter
            key={activeTab}
            textData={{ placeholder: 'Search by Lead Name, Phone or Email' }}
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
            {/* "View/Filter lead details" — the API refuses filtered reads without it (KAN-2084). */}
            <PermissionGate permission="leads.view_lead_details">
              <CustomButton
                variant="outline"
                icon={<MaterialSymbol name="filter_alt" size={16} />}
                onClick={(event) => setFilterAnchor(event.currentTarget)}
                aria-label={filterCount ? `Filters, ${filterCount} applied` : 'Filters'}
              >
                Filters
              </CustomButton>
            </PermissionGate>
          </Badge>

          {HAS_SCREENING ? <CustomButton variant="outline" onClick={() => setShowCard(true)}>QR card</CustomButton> : null}

          {/* Last in the row: the only control here that doesn't narrow the list.
              The server builds the whole filtered list and audits the export. */}
          <PermissionGate permission="leads.export_leads">
            <CustomButton
              variant="outline"
              icon={<MaterialSymbol name="download" size={16} />}
              loading={isExporting}
              onClick={() => void exportLeads(table.filterParams)}
            >
              Export
            </CustomButton>
          </PermissionGate>
        </Box>
      </Box>

      <Box sx={listTableRegionSx}>
        <LeadsTable
          tab={activeTab}
          rows={table.pagedRows}
          searched={!!table.search.trim()}
          filtered={filterCount > 0}
          error={table.isError}
          loading={table.isLoading}
          directionFor={table.directionFor}
          onToggleSort={table.handleToggleSort}
          onOpen={(lead) => setDetailsId(lead.id)}
          onReject={(lead) => setRejectingId(lead.id)}
          onReopen={(lead) => setReopeningId(lead.id)}
          onConvert={startConversion}
          onViewPatient={openChart}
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
        <LeadFiltersPanel
          tab={activeTab}
          filters={table.filters}
          onChange={table.setFilters}
          onDone={() => setFilterAnchor(null)}
        />
      </Popover>

      {detailsLead && (
        <LeadDetailsDialog
          lead={detailsLead}
          onClose={() => setDetailsId(null)}
          onReject={(lead) => setRejectingId(lead.id)}
          onReopen={(lead) => setReopeningId(lead.id)}
          onConvert={startConversion}
          onViewPatientChart={openChart}
          onSuccess={showSuccess}
        />
      )}

      {showCard ? <QrCardDialog onClose={() => setShowCard(false)} /> : null}

      {rejectingLead && (
        <LeadRejectDialog
          onCancel={() => setRejectingId(null)}
          onConfirm={handleReject}
        />
      )}

      <ConfirmationPopUp
        open={Boolean(reopeningLead)}
        onClose={() => setReopeningId(null)}
        title="Reopen Lead?"
        confirmLabel="Reopen"
        message="Are you sure you want to reopen this lead? It will go back to Active Leads."
        onConfirm={handleReopen}
      />

      {existingLead && existingMatches && (
        <LeadExistingPatientDialog
          lead={existingLead}
          matches={existingMatches.matches}
          onCancel={() => setExistingMatches(null)}
          onViewChart={() => navigate('/patients')}
          // "This is them" (link an existing chart, no new patient) has no
          // endpoint yet — the button hides until one exists.
          onNew={() => navigate(`/patients/new?lead=${existingLead.id}`)}
        />
      )}

      {snackbar}
    </Box>
  );
}
