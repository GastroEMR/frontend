import { Skeleton } from '@mui/material';
import { ConfirmationPopUp } from '../../../../components/common';
import type { InvoiceList } from '../../../../sdk/schemas';
import { useInvoiceDetail } from '../../hooks/use-invoices';
import { money } from '../billing-format';

/**
 * Send Invoice asks first and names who gets it: the mail cannot be called back. The address is the invoice's
 * `patient_email`, the same recipient the server mails (the patient, else the guarantor); none on file → nothing to send.
 */
export default function SendInvoiceConfirm({ invoice, sending, onSend, onClose }: {
  invoice: InvoiceList;
  sending: boolean;
  onSend: () => void;
  onClose: () => void;
}) {
  const detail = useInvoiceDetail(invoice.uuid);
  const email = detail.invoice?.patient_email ?? '';
  const number = invoice.invoice_number ?? '';
  const message = detail.isLoading
    ? <Skeleton variant="text" width="80%" />
    : email
      ? <>Send invoice <strong>{number}</strong> ({money(invoice.balance, { symbol: true })} due) to <strong>{invoice.patient.name}</strong> at <strong>{email}</strong>?</>
      : detail.isError
        ? 'The email on file could not be loaded. Close and try again.'
        : <><strong>{invoice.patient.name}</strong> has no email on file, so this invoice cannot be emailed.</>;

  return (
    <ConfirmationPopUp
      open
      title="Send Invoice?"
      confirmLabel="Send Invoice"
      message={message}
      confirmDisabled={!email}
      loading={sending}
      onConfirm={onSend}
      onClose={onClose}
    />
  );
}
