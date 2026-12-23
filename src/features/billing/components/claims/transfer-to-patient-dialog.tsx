import { useMemo, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Box, Typography } from '@mui/material';
import {
  CardSkeleton, CustomButton, CustomDialog, CustomLabel, compactDialogBodySx, compactDialogFooterSx, compactDialogSx,
} from '../../../../components/common';
import { RHFInput, RHFTextArea } from '../../../../components/common/rhf-wrappers';
import { formatMoney } from '../../../../lib/formatters';
import type { ClaimDetail } from '../../../../sdk/schemas';
import { useClaimTransfer } from '../../hooks/use-claims';
import { apiMessage, money } from '../billing-format';
import { errorTextSx, moneyCellSx, moneyGridSx, moneyHeadSx, mutedTextSx } from './claim-editor-styles';
import {
  buildTransferSchema, claimRemaining, lineRemaining, toTransferPayload, transferDefaults, transferredOf, type TransferValues,
} from './transfer-to-patient-schema';

const gridSx = moneyGridSx('1.4fr repeat(5, 0.9fr) 1.1fr');

/**
 * Transfer to patient (W20): what the payer left on a denied or processed
 * claim becomes a patient invoice. Each line defaults to its remaining
 * balance; the biller can lower one or zero it out.
 */
export default function TransferToPatientDialog({ uuid, onClose, success }: {
  uuid: string;
  onClose: () => void;
  /** The invoice was created — the tab toasts it. */
  success: (message: string) => void;
}) {
  const { claim, isLoading, isError, transfer } = useClaimTransfer(uuid);

  return (
    <CustomDialog
      title={`Transfer to Patient${claim?.claim_number ? ` — ${claim.claim_number}` : ''}`}
      open
      onClose={() => !transfer.isPending && onClose()}
      width={{ xs: '100%', md: 820 }}
      sx={compactDialogSx}
    >
      {isLoading && <Box sx={compactDialogBodySx}><CardSkeleton fields={4} /></Box>}
      {(isError || (!isLoading && !claim)) && (
        <Typography sx={{ ...mutedTextSx, p: 1 }}>This claim could not be loaded. Close the dialog and try again.</Typography>
      )}
      {claim && (
        <TransferForm
          claim={claim}
          onClose={onClose}
          onSubmit={async (values) => {
            const { data } = await transfer.mutateAsync({ uuid, data: toTransferPayload(values) });
            success(`${money(data.total, { symbol: true })} transferred to the patient on ${data.invoice_number ?? 'a new invoice'}.`);
            onClose();
          }}
        />
      )}
    </CustomDialog>
  );
}

function TransferForm({ claim, onClose, onSubmit }: {
  claim: ClaimDetail;
  onClose: () => void;
  onSubmit: (values: TransferValues) => Promise<void>;
}) {
  const remaining = useMemo(() => claim.lines.map(lineRemaining), [claim.lines]);
  const [failure, setFailure] = useState<string | null>(null);
  const { control, handleSubmit, formState: { isSubmitting, errors } } = useForm<TransferValues>({
    resolver: zodResolver(buildTransferSchema(remaining)),
    defaultValues: transferDefaults(claim.lines),
  });
  const rows = useWatch({ control, name: 'lines' });
  const total = (rows ?? []).reduce((sum, row) => sum + (Number(row.amount) || 0), 0);
  const nothingLeft = claimRemaining(claim.lines) <= 0;
  const linesError = errors.lines?.root?.message ?? errors.lines?.message;

  const submit = handleSubmit(async (values) => {
    setFailure(null);
    try {
      await onSubmit(values);
    } catch (e) {
      setFailure(apiMessage(e));
    }
  });

  return (
    <Box component="form" onSubmit={submit} noValidate>
      <Box sx={compactDialogBodySx}>
        <Typography sx={{ ...mutedTextSx, mb: 1.5 }}>
          {claim.status === 'denied'
            ? 'The payer denied this claim. The amounts below go on a Non-Covered invoice for the patient.'
            : 'The amounts below go on a Patient Responsibility invoice for the patient.'}
        </Typography>
        <Box sx={{ overflowX: 'auto' }}>
          <Box sx={{ minWidth: 640 }}>
            <Box sx={gridSx}>
              {['Procedure', 'Charge', 'Paid', 'Adjusted', 'Patient Resp.', 'Transferred', 'Amount ($)'].map((label, index) => (
                <Typography key={label} sx={{ ...moneyHeadSx, textAlign: index ? 'right' : 'left' }}>{label}</Typography>
              ))}
            </Box>
            {claim.lines.map((line, index) => (
              <Box key={line.uuid} sx={gridSx}>
                <Typography sx={{ fontSize: 13 }}>{line.line_number}. {line.procedure_code}</Typography>
                <Typography sx={moneyCellSx}>{money(line.charge)}</Typography>
                <Typography sx={moneyCellSx}>{money(line.paid)}</Typography>
                <Typography sx={moneyCellSx}>{money(line.adjusted)}</Typography>
                <Typography sx={moneyCellSx}>{money(line.patient_responsibility)}</Typography>
                <Typography sx={moneyCellSx}>{formatMoney(transferredOf(line))}</Typography>
                <RHFInput<TransferValues>
                  name={`lines.${index}.amount`}
                  control={control}
                  placeholder={remaining[index].toFixed(2)}
                  isDecimal
                  disableField={remaining[index] <= 0}
                  ariaLabel={`Line ${line.line_number} amount`}
                  bgWhite
                />
              </Box>
            ))}
          </Box>
        </Box>
        {linesError && <Typography sx={errorTextSx}>{linesError}</Typography>}
        <Typography sx={{ fontSize: 14, fontWeight: 600, textAlign: 'right', my: 1.5 }}>
          Total to patient {formatMoney(total, { symbol: true })}
        </Typography>
        {nothingLeft && <Typography sx={{ ...mutedTextSx, mb: 1 }}>Nothing is left to transfer on this claim.</Typography>}
        <CustomLabel label="Reason" isRequired />
        <RHFTextArea<TransferValues> name="reason" control={control} placeholder="Why the patient owes this (e.g. non-covered service, denied as not medically necessary)" minRow={2} maxLength={255} ariaLabel="Reason" />
        {failure && <Typography role="alert" sx={{ ...errorTextSx, fontSize: 13, mt: 1 }}>{failure}</Typography>}
      </Box>
      <Box sx={compactDialogFooterSx}>
        <CustomButton variant="outline" disabled={isSubmitting} onClick={onClose}>Cancel</CustomButton>
        <CustomButton type="submit" disabled={nothingLeft} loading={isSubmitting}>Transfer</CustomButton>
      </Box>
    </Box>
  );
}
