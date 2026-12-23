import { Box, IconButton, Typography } from '@mui/material';
import { CardSkeleton, DataTable, ListEmptyState, MaterialSymbol, type DataTableColumn } from '../../../../components/common';
import { formatDate } from '../../../../lib/formatters';
import type { ArPatientDocument, ArPayerDocument } from '../../../../sdk/schemas';
import { palette } from '../../../../theme/palette';
import { useArAccount, type ArKind, type ArQuery } from '../../hooks/use-ar';
import { DASH, money as usd, numericCellSx } from '../billing-format';
import BillingTable from '../billing-table';
import { ageingColumns } from './ar-columns';
import { toArRow, type ArRow } from './ar-management-data';

const num = { align: 'right' as const, cellSx: numericCellSx };
const money = (value: string | null) => usd(value, { symbol: true });

const INVOICE_COLUMNS: DataTableColumn<ArPatientDocument>[] = [
  { id: 'number', label: 'Invoice', render: (d) => d.invoice_number || d.number },
  { id: 'dos', label: 'Date of Service', render: (d) => (d.service_date ? formatDate(d.service_date) : DASH) },
  { id: 'billed', label: 'Date of Billing', render: (d) => formatDate(d.billed_on) },
  { id: 'bill', label: 'Bill Amount', ...num, render: (d) => money(d.bill_amount) },
  { id: 'claim', label: 'Claim Amount', ...num, render: (d) => money(d.claim_amount) },
  { id: 'claimPaid', label: 'Claim Paid', ...num, render: (d) => money(d.claim_paid) },
  { id: 'patientPaid', label: 'Payments', ...num, render: (d) => money(d.patient_paid) },
  { id: 'balance', label: 'Balance Amount', ...num, render: (d) => <strong>{money(d.balance)}</strong> },
];

const CLAIM_COLUMNS: DataTableColumn<ArPayerDocument>[] = [
  { id: 'number', label: 'Claim Number', render: (d) => d.claim_number },
  { id: 'patient', label: 'Patient Name', render: (d) => d.patient },
  { id: 'dos', label: 'Date of Service', render: (d) => formatDate(d.service_date) },
  { id: 'billed', label: 'Date of Billing', render: (d) => formatDate(d.billed_on) },
  { id: 'submitted', label: 'Date of Claim Submission', render: (d) => (d.submitted_on ? formatDate(d.submitted_on) : DASH) },
  { id: 'bill', label: 'Bill Amount', ...num, render: (d) => money(d.bill_amount) },
  { id: 'claim', label: 'Claim Amount', ...num, render: (d) => money(d.claim_amount) },
  { id: 'paid', label: 'Paid Amount', ...num, render: (d) => money(d.paid_amount) },
  { id: 'balance', label: 'Balance Amount', ...num, render: (d) => <strong>{money(d.balance)}</strong> },
];

/**
 * One account's ageing row over the documents it is made of — the open
 * invoices a patient owes on (named by their superbill when they came from
 * one), or the unsettled claims a payer does.
 */
export default function ArListing({ kind, uuid, query, onBack }: { kind: ArKind; uuid: string; query: ArQuery; onBack: () => void }) {
  const account = useArAccount(kind, uuid, query).data?.data;
  const isPatient = kind === 'patient';
  const row = account ? toArRow(account) : null;
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5, height: '100%', minHeight: 0 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
        <IconButton size="small" onClick={onBack} aria-label="Back to AR Management">
          <MaterialSymbol name="chevron_left" size={22} color={palette.text.primary} />
        </IconButton>
        <Typography component="h2" sx={{ fontSize: 18, fontWeight: 600, color: palette.text.primary }}>
          {isPatient ? 'Patient Listing' : 'Insurance Listing'}
        </Typography>
      </Box>
      {!account || !row ? <CardSkeleton fields={6} /> : (
        <>
          <DataTable<ArRow>
            columns={ageingColumns({ idLabel: isPatient ? 'Patient ID' : 'Payer ID', nameLabel: isPatient ? 'Patient Name' : 'Payer Name', bucketLabels: account.labels, avatar: isPatient })}
            rows={[row]} getRowKey={(r) => r.id} ariaLabel="Account ageing" minWidth={1000}
          />
          <Box sx={{ flex: 1, minHeight: 320 }}>
            {isPatient && !account.documents.length
              ? <ListEmptyState icon="check_circle" title="No outstanding balance" text="This patient doesn't owe anything right now." />
              : isPatient
              ? <BillingTable<ArPatientDocument> ariaLabel="Open invoices" columns={INVOICE_COLUMNS} rows={account.documents as ArPatientDocument[]} getRowKey={(d) => d.uuid} minWidth={1100} />
              : <BillingTable<ArPayerDocument> ariaLabel="Claims" columns={CLAIM_COLUMNS} rows={account.documents as ArPayerDocument[]} getRowKey={(d) => d.uuid} minWidth={1300} />}
          </Box>
        </>
      )}
    </Box>
  );
}
