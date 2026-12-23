import { useEffect, useState } from 'react';
import { Box } from '@mui/material';
import {
  CustomAutoComplete, CustomButton, CustomDialog, CustomLabel, LookupDeniedHint, MaterialSymbol, type DataTableColumn,
} from '../../../../components/common';
import { formatDate } from '../../../../lib/formatters';
import type { InvoiceList } from '../../../../sdk/schemas';
import PermissionGate from '../../../auth/components/permission-gate';
import { useInvoiceActions, useInvoiceDetails, usePatientInvoices, usePatientPick } from '../../hooks/use-invoices';
import { DotLabel, StatusChip } from '../billing-cells';
import { DASH, money, numericCellSx, runWrite } from '../billing-format';
import BillingTable from '../billing-table';
import PrintSheet, { type SheetAction } from '../payments/print-sheet';
import { AWAITING_EOB, AWAITING_EOB_TONE, INVOICE_STATUS_LABEL, INVOICE_STATUS_TONE, INVOICE_TYPE_COLOR, INVOICE_TYPE_LABEL } from './invoice-data';
import { InvoiceDocument } from './invoice-print';

const columns: DataTableColumn<InvoiceList>[] = [
  { id: 'id', label: 'Invoice ID', width: 130, render: (r) => `#${r.invoice_number ?? DASH}` },
  { id: 'invoiceDate', label: 'Invoice Date', width: 120, render: (r) => formatDate(r.invoice_date) },
  { id: 'dos', label: 'Date of Service', width: 130, render: (r) => formatDate(r.service_date) },
  {
    id: 'invoiceType', label: 'Invoice Type', width: 190,
    render: (r) => { const label = INVOICE_TYPE_LABEL[r.invoice_type]; return <DotLabel label={label} color={INVOICE_TYPE_COLOR[label]} />; },
  },
  { id: 'total', label: 'Total ($)', width: 110, align: 'right', cellSx: numericCellSx, render: (r) => money(r.total) },
  { id: 'payment', label: 'Payments ($)', width: 120, align: 'right', cellSx: numericCellSx, render: (r) => money(r.paid_amount) },
  { id: 'due', label: 'Due ($)', width: 100, align: 'right', cellSx: numericCellSx, render: (r) => money(r.balance) },
  {
    id: 'status', label: 'Status', width: 150,
    render: (r) => (r.awaiting_eob
      ? <StatusChip label={AWAITING_EOB} tones={AWAITING_EOB_TONE} />
      : <StatusChip label={INVOICE_STATUS_LABEL[r.status]} tones={INVOICE_STATUS_TONE} />),
  },
];

/** The ticked invoices as one PDF, each on its own page under the practice letterhead. */
function ConsolidatedPrint({ uuids, title, action, onDone }: { uuids: string[]; title: string; action: SheetAction; onDone: (ok: boolean) => void }) {
  const { invoices, isError } = useInvoiceDetails(uuids);
  useEffect(() => {
    if (isError) onDone(false);
  }, [isError, onDone]);
  if (!invoices) return null;
  return (
    <PrintSheet
      title={title}
      heading="Invoice"
      thanks="Thank you for choosing our practice. Questions about this invoice? Contact our billing office."
      action={action}
      onDone={onDone}
      pages={invoices.map((invoice) => <InvoiceDocument key={invoice.uuid} invoice={invoice} />)}
    />
  );
}

/**
 * Consolidated Invoice: pick a patient, tick their invoices, then print, download
 * or email the ticked ones together.
 */
export default function ConsolidatedInvoiceDialog({ onClose, success, error }: {
  onClose: () => void;
  success: (message: string) => void;
  error: (message: string) => void;
}) {
  const [search, setSearch] = useState('');
  const [patient, setPatient] = useState('');
  const [selected, setSelected] = useState<string[]>([]);
  const [output, setOutput] = useState<SheetAction | null>(null);
  const [sending, setSending] = useState(false);
  const patients = usePatientPick(search);
  const invoices = usePatientInvoices(patient);
  const { send } = useInvoiceActions();

  const patientName = invoices.rows[0]?.patient.name ?? 'patient';
  const count = selected.length;
  const busy = output !== null || sending;

  // ponytail: one email per ticked invoice through the existing send — a single combined email needs a backend endpoint.
  const email = async () => {
    setSending(true);
    await runWrite(async () => {
      for (const uuid of selected) await send.mutateAsync({ uuid, data: { kind: 'invoice' } });
      return `${count} invoice${count > 1 ? 's' : ''} emailed to ${patientName}.`;
    }, success, error);
    setSending(false);
  };

  return (
    <CustomDialog
      title="Consolidated Invoice"
      open
      onClose={onClose}
      width={{ xs: '100%', lg: 1100 }}
      actions={(
        <>
          <CustomButton variant="outline" icon={<MaterialSymbol name="print" size={16} />} disabled={!count || busy} loading={output === 'print'} onClick={() => setOutput('print')}>
            Print
          </CustomButton>
          <CustomButton variant="outline" icon={<MaterialSymbol name="download" size={16} />} disabled={!count || busy} loading={output === 'download'} onClick={() => setOutput('download')}>
            Download
          </CustomButton>
          <PermissionGate permission="billing.send_invoice">
            <CustomButton icon={<MaterialSymbol name="mail" size={16} />} disabled={!count || busy} loading={sending} onClick={() => void email()}>
              {count ? `Send to Email (${count})` : 'Send to Email'}
            </CustomButton>
          </PermissionGate>
        </>
      )}
    >
      <Box sx={{ width: { xs: '100%', sm: 360 }, mb: 2 }}>
        <CustomLabel label="Patient" />
        <CustomAutoComplete
          options={patients.options}
          value={patient}
          onChange={(uuid) => { setPatient(uuid); setSelected([]); }}
          onInputChange={setSearch}
          loading={patients.loading}
          placeholder="Select"
          ariaLabel="Patient"
        />
        {patients.denied && <LookupDeniedHint thing="patient search" />}
      </Box>
      {patient && (
        <Box sx={{ height: 420 }}>
          <BillingTable<InvoiceList>
            ariaLabel="Patient invoices"
            columns={columns}
            rows={invoices.rows}
            getRowKey={(r) => r.uuid}
            selection={{ selected, onChange: setSelected }}
            minWidth={1000}
            loading={invoices.isLoading}
            error={invoices.isError}
          />
        </Box>
      )}
      {output && (
        <ConsolidatedPrint
          uuids={selected}
          title={`Invoices - ${patientName}`}
          action={output}
          onDone={(ok) => {
            setOutput(null);
            if (!ok) error('Could not generate the PDF. Please try again.');
          }}
        />
      )}
    </CustomDialog>
  );
}
