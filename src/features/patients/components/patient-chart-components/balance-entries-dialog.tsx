import { useState } from 'react';
import { Box, Typography } from '@mui/material';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { CustomButton, CustomDialog, CustomLabel, DataTable, type DataTableColumn } from '../../../../components/common';
import { RHFInput } from '../../../../components/common/rhf-wrappers';
import { useSnackbar } from '../../../../hooks/use-snackbar';
import { describeApiError } from '../../../../lib/api-error';
import { formatDateTime } from '../../../../lib/formatters';
import { palette } from '../../../../theme/palette';
import PermissionGate from '../../../auth/components/permission-gate';
import { heldVisitText, money, numericCellSx, type HeldVisit } from '../../../billing';
import { isCreditIn, usePatientBillingSummary, usePatientCreditEntries, useRefundCredit, type CreditEntry } from '../../hooks/use-patient-billing';
import { creditFooterSx, creditTotalsSx, refundFormSx, refundInputSx } from './patient-chart-styles';
import { buildRefundCreditSchema, type RefundCreditValues } from './refund-credit-schema';

const amount = (value: number) => money(value.toFixed(2));
const columns: DataTableColumn<CreditEntry>[] = [
  { id: 'date', label: 'Date', width: 170, render: (r) => formatDateTime(r.date) },
  { id: 'entry', label: 'Entry', render: (r) => r.description },
  { id: 'invoice', label: 'Invoice #', width: 120, render: (r) => r.invoiceNumber || '—' },
  { id: 'receipt', label: 'Receipt #', width: 150, render: (r) => r.receiptNumber || '—' },
  { id: 'credit', label: 'Credit ($)', width: 110, align: 'right', cellSx: numericCellSx, render: (r) => (isCreditIn(r) ? amount(r.amount) : '—') },
  { id: 'debit', label: 'Debit ($)', width: 110, align: 'right', cellSx: numericCellSx, render: (r) => (isCreditIn(r) ? '—' : amount(r.amount)) },
  { id: 'balance', label: 'Credit Left ($)', width: 130, align: 'right', cellSx: numericCellSx, render: (r) => amount(r.balance) },
];

/** The amount to hand back, no more than the credit; the form closes once the refund is recorded. */
function RefundForm({ patientUuid, credit, onDone }: { patientUuid: string; credit: number; onDone: (refunded: string) => void }) {
  const refund = useRefundCredit(patientUuid);
  const { control, handleSubmit, setError } = useForm<RefundCreditValues>({
    resolver: zodResolver(buildRefundCreditSchema(credit)),
    defaultValues: { amount: '' },
  });
  const submit = handleSubmit(async ({ amount: value }) => {
    try {
      await refund.mutateAsync(value);
      onDone(value);
    } catch (error) {
      setError('amount', { message: describeApiError(error, 'Could not record the refund. Try again.') });
    }
  });

  return (
    <Box component="form" onSubmit={submit} sx={refundFormSx}>
      <CustomLabel label="Refund Amount" isRequired style={{ marginBottom: 0, whiteSpace: 'nowrap' }} />
      <Box sx={refundInputSx}>
        <RHFInput<RefundCreditValues> name="amount" control={control} placeholder={`Max ${credit.toFixed(2)}`} />
      </Box>
      <CustomButton size="md" type="submit" loading={refund.isPending}>Refund</CustomButton>
    </Box>
  );
}

/** The credit's history, newest first (each credit into the wallet and each debit out of it) and a Refund of what is left. */
export default function BalanceEntriesDialog({ patientUuid, credit, creditAmount, onClose }: {
  patientUuid: string; credit: string; creditAmount: number; onClose: () => void;
}) {
  const { entries, isLoading, isError } = usePatientCreditEntries(patientUuid);
  // TODO(sdk:gen): `refundable` / `held_for_visits` are typed here until the SDK has them; an older API sends neither.
  const { totals } = usePatientBillingSummary(patientUuid, true);
  const split = totals?.payments as { refundable?: string; held_for_visits?: string; held_visits?: HeldVisit[] } | undefined;
  // A copay held for its visit (scheduled, not yet posted, cancelled or a no-show) is credit, but not refundable yet.
  const refundable = split?.refundable !== undefined ? Number(split.refundable) : creditAmount;
  const held = Number(split?.held_for_visits ?? 0);
  const [refunding, setRefunding] = useState(false);
  const { showSuccess, snackbar } = useSnackbar();

  return (
    <CustomDialog title="Credit Entries" open onClose={onClose} width="76rem">
      <DataTable<CreditEntry> ariaLabel="Credit history" columns={columns} rows={entries} getRowKey={(r) => r.key} loading={isLoading} error={isError} />
      <Box sx={creditFooterSx}>
        {refundable > 0 && (
          <PermissionGate permission="billing.refund_payment">
            {refunding ? (
              <RefundForm
                patientUuid={patientUuid}
                credit={refundable}
                onDone={(refunded) => {
                  setRefunding(false);
                  showSuccess(`${money(refunded, { symbol: true })} refunded successfully.`);
                }}
              />
            ) : (
              <CustomButton size="md" variant="outline" onClick={() => setRefunding(true)}>Refund</CustomButton>
            )}
          </PermissionGate>
        )}
        <Box sx={{ textAlign: 'right' }}>
          <Typography sx={creditTotalsSx}>Credit left {credit}</Typography>
          {held > 0 && (
            <>
              <Typography sx={{ fontSize: 13, color: palette.text.secondary }}>
                {money(held.toFixed(2), { symbol: true })} held for visits until their claims are posted (or the visit is cancelled
                or a no-show): not refundable yet.
              </Typography>
              {(split?.held_visits ?? []).map((visit) => (
                <Typography key={visit.appointment} sx={{ fontSize: 12.5, color: palette.text.secondary }}>
                  {heldVisitText(visit)}
                </Typography>
              ))}
            </>
          )}
        </Box>
      </Box>
      {snackbar}
    </CustomDialog>
  );
}
