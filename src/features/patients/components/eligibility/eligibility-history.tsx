import { useState } from 'react';
import { DataTable, LookupDeniedHint, Paginator, type DataTableColumn } from '../../../../components/common';
import { isForbidden } from '../../../../api/error-message';
import { formatDate, formatDateTime } from '../../../../lib/formatters';
import type { EligibilityCheckResponse } from '../../../../sdk/schemas';
import { useChartPage } from '../../hooks/use-chart-page';
import { useEligibilityHistory } from '../../hooks/use-eligibility-checks';
import EligibilityResultDialog, { EligibilityStatusChip } from './eligibility-result-dialog';

const COLUMNS: DataTableColumn<EligibilityCheckResponse>[] = [
  { id: 'checked', label: 'Checked', render: (row) => formatDateTime(row.checked_at) },
  { id: 'status', label: 'Status', render: (row) => <EligibilityStatusChip status={row.status} /> },
  { id: 'source', label: 'Source', render: (row) => (row.source === 'payer' ? 'Payer' : 'Policy on file') },
  { id: 'plan', label: 'Plan', render: (row) => row.plan_name || row.plan || '—' },
  { id: 'date', label: 'Service Date', render: (row) => formatDate(row.service_date) },
];

/** Every check of one saved policy, newest first; a row opens its full answer. */
export default function EligibilityHistory({ patientUuid, insuranceUuid }: { patientUuid: string; insuranceUuid: string }) {
  const paging = useChartPage();
  const history = useEligibilityHistory(patientUuid, insuranceUuid, paging.params);
  const [open, setOpen] = useState<EligibilityCheckResponse | null>(null);

  if (isForbidden(history.error)) return <LookupDeniedHint thing="eligibility history" />;
  return (
    <>
      <DataTable<EligibilityCheckResponse>
        columns={COLUMNS}
        rows={history.rows}
        getRowKey={(row) => row.uuid}
        loading={history.isLoading}
        error={Boolean(history.error)}
        skeletonRows={3}
        minWidth={640}
        onRowClick={setOpen}
        footer={
          <Paginator
            page={paging.page}
            totalPages={Math.ceil(history.count / paging.rowsPerPage)}
            totalRecord={history.count}
            defaultSize={paging.rowsPerPage}
            onPageChange={paging.handlePageChange}
            onRecordsPerPageChange={paging.handleRowsPerPageChange}
          />
        }
      />
      <EligibilityResultDialog open={Boolean(open)} check={open} onClose={() => setOpen(null)} />
    </>
  );
}
