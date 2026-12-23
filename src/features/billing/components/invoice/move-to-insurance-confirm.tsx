import { useNavigate } from 'react-router-dom';
import { useInvoiceActions } from '../../hooks/use-invoices';
import { money } from '../billing-format';
import ReasonConfirm from '../payments/reason-confirm';

/**
 * "Move to Insurance" on an invoice: asks why, cancels the invoice (anything paid on it becomes the
 * patient's credit) and opens the claim the visit is billed on now.
 */
export default function MoveToInsuranceConfirm({ invoice, onClose, success }: {
  invoice: { uuid: string; invoice_number: string | null; paid_amount: string; patient: { name: string } };
  onClose: () => void;
  success: (message: string) => void;
}) {
  const navigate = useNavigate();
  const { toInsurance } = useInvoiceActions();
  const paid = Number(invoice.paid_amount);

  return (
    <ReasonConfirm
      title="Move to Insurance?"
      label="Reason"
      confirmLabel="Move to Insurance"
      message={`Invoice ${invoice.invoice_number ?? ''} is cancelled and ${invoice.patient.name}'s visit is billed to insurance on a claim.${
        paid > 0 ? ` The ${money(invoice.paid_amount, { symbol: true })} already paid stays as the patient's credit — it is not refunded.` : ''
      } The patient needs a policy in force on the date of service.`}
      onConfirm={async (reason) => {
        const { data } = await toInsurance.mutateAsync({ uuid: invoice.uuid, data: { reason } });
        success(data.message);
        onClose();
        if (data.claims[0]) navigate(`/billing/claims/${data.claims[0].uuid}`);
      }}
      onClose={onClose}
    />
  );
}
