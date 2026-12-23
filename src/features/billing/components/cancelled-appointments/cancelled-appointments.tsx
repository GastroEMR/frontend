import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Box } from '@mui/material';
import { type DataTableColumn } from '../../../../components/common';
import type { ActionMenuItem } from '../../../../components/common/action-menu';
import { formatTime } from '../../../../lib/formatters';
import type { CancelledAppointment } from '../../../../sdk/schemas';
import { useItemGate } from '../../../auth/hooks/use-permissions';
import { useProviderOptions } from '../../hooks/use-billing-lookups';
import { useCancelledAppointments } from '../../hooks/use-cancelled-appointments';
import { canInvoice, canWriteOff, cancelledStatus } from './cancelled-appointments-data';
import { INVOICE_STATUS_TONE } from '../invoice/invoice-data';
import ReasonConfirm from '../payments/reason-confirm';
import { AppointmentTypeCell, BillingActionMenu, CareTypeCell, ClippedText, DateCell, MenuIcon, PatientCell, ProviderCell, StatusChip } from '../billing-cells';
import { DASH, isFiltered, toBillingPatient, type BillingFilters } from '../billing-format';
import BillingTable from '../billing-table';
import type { BillingTabProps } from '../billing-tab-props';
import { BillingFilterButton, BillingSearch, BillingToolbar, type FilterSpec } from '../billing-toolbar';

/** The fee's status badge: yellow while it still has to be invoiced, then its invoice's own colours — amber Unpaid, blue Partially Paid, green Paid, red Written Off. */
const FEE_TONE = { ...INVOICE_STATUS_TONE, 'Not Invoiced': 'yellow', 'Written Off': 'critical' } as const;
const INVOICED_OPTIONS = [{ key: 'no', value: 'Not invoiced' }, { key: 'yes', value: 'Invoiced' }];

/**
 * Cancelled Appointments — every cancelled or no-show visit, newest first. The Cancellation Fee column is what
 * the cancellation policy (Settings → Appointments) puts on the visit: a flat amount comes pre-filled, a
 * percent policy leaves the amount for the biller to type. Generate Invoice opens the Cancellation Fee invoice
 * to review — one fee line, no procedure code — and a visit already invoiced shows its invoice number instead.
 */
export default function CancelledAppointments({ actionsEl, success }: BillingTabProps) {
  const navigate = useNavigate();
  const gate = useItemGate();
  const [search, setSearch] = useState('');
  const [filters, setFilters] = useState<BillingFilters>({});
  const providers = useProviderOptions();
  const cancelled = useCancelledAppointments(search, filters);
  const [writingOff, setWritingOff] = useState<CancelledAppointment | null>(null);
  const specs: FilterSpec[] = [
    { key: 'provider', label: 'Provider', options: providers.options },
    { key: 'invoiced', label: 'Invoice', options: INVOICED_OPTIONS },
  ];

  const columns: DataTableColumn<CancelledAppointment>[] = [
    { id: 'date', label: 'Appointment Date', width: 150, render: (r) => <DateCell date={r.start_datetime} time={formatTime(r.start_datetime)} /> },
    { id: 'patient', label: 'Patient Name', width: 220, render: (r) => <PatientCell patient={toBillingPatient(r.patient)} /> },
    { id: 'mrn', label: 'MRN', width: 120, cellSx: { maxWidth: 0 }, render: (r) => <ClippedText text={r.patient.mrn || DASH} /> },
    { id: 'provider', label: 'Provider', width: 180, render: (r) => <ProviderCell provider={r.provider} /> },
    { id: 'careType', label: 'Care Type', width: 130, render: (r) => <CareTypeCell careType={r.care_type} /> },
    { id: 'type', label: 'Appointment Type', width: 220, render: (r) => (r.appointment_type ? <AppointmentTypeCell type={r.appointment_type} /> : DASH) },
    { id: 'reason', label: 'Reason', width: 220, cellSx: { maxWidth: 0 }, render: (r) => <ClippedText text={r.cancellation_reason || DASH} /> },
    { id: 'fee', label: 'Cancellation Fee', width: 190, cellSx: { maxWidth: 0 }, render: (r) => <ClippedText text={r.fee_label} /> },
    { id: 'invoice', label: 'Invoice', width: 130, render: (r) => r.invoice?.invoice_number ?? DASH },
    { id: 'status', label: 'Status', width: 150, render: (r) => <StatusChip label={cancelledStatus(r)} tones={FEE_TONE} /> },
    {
      id: 'actions', label: 'Actions', width: 90, align: 'right',
      render: (r) => {
        const menu: ActionMenuItem[] = [
          canInvoice(r) && gate({ label: 'Generate Invoice', icon: <MenuIcon name="payments" />, onClick: () => navigate(`/billing/invoices/new?cancelled=${r.appointment}`) }, 'billing.add_invoice'),
          r.invoice && { label: 'View Invoice', icon: <MenuIcon name="visibility" />, onClick: () => navigate(`/billing/invoices/${r.invoice?.uuid}`) },
          canWriteOff(r) && gate({ label: 'Write Off', icon: <MenuIcon name="remove" />, onClick: () => setWritingOff(r) }, 'billing.write_off_balance'),
        ].filter((item): item is ActionMenuItem => Boolean(item));
        return (
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end' }}>
            <BillingActionMenu items={menu} />
          </Box>
        );
      },
    },
  ];

  return (
    <>
      <BillingToolbar el={actionsEl}>
        <BillingSearch onSearch={setSearch} placeholder="Search patient or MRN" />
        <BillingFilterButton specs={specs} value={filters} onChange={setFilters} />
      </BillingToolbar>
      <BillingTable<CancelledAppointment>
        ariaLabel="Cancelled appointments"
        columns={columns}
        rows={cancelled.rows}
        getRowKey={(r) => r.appointment}
        minWidth={1820}
        searched={search.trim() !== ''}
        filtered={isFiltered(filters)}
        paging={cancelled.paging}
        loading={cancelled.isLoading}
        error={cancelled.isError}
      />
      {writingOff && (
        <ReasonConfirm
          title="Write Off Cancellation Fee?"
          label="Reason"
          confirmLabel="Write Off"
          destructive
          message={<>The {writingOff.fee_label} cancellation fee for <strong>{writingOff.patient.name}</strong> will be written off and no longer collected.</>}
          onConfirm={async (reason) => {
            await cancelled.writeOff.mutateAsync({ uuid: writingOff.appointment, data: { reason } });
            success(`Cancellation fee for ${writingOff.patient.name} written off.`);
          }}
          onClose={() => setWritingOff(null)}
        />
      )}
    </>
  );
}
