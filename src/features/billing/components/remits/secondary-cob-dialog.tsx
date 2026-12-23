import type { ReactNode } from 'react';
import { useFieldArray, useForm, useFormState, useWatch, type Control } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Box, IconButton, Typography } from '@mui/material';
import { CustomButton, CustomDialog, MaterialSymbol } from '../../../../components/common';
import { RHFDatePicker, RHFInput, RHFSelect } from '../../../../components/common/rhf-wrappers';
import { formatDate, formatMoney } from '../../../../lib/formatters';
import type { ClaimLine, RemitClaim, SecondaryLine } from '../../../../sdk/schemas';
import { errorTextSx, mutedTextSx, sectionTitleSx } from '../claims/claim-editor-styles';
import {
  adjustmentRowSx, cellTextSx, cobHeadSx, cobRowSx, cobTableSx, leftOverSx, notSentSx,
} from './secondary-cob-dialog-styles';
import {
  ADJUSTMENT_AMOUNT, ADJUSTMENT_GROUP, ADJUSTMENT_GROUPS, ADJUSTMENT_REASON, cobFromEra, leftOver, MAX_COB_ADJUSTMENTS,
  PAID_DATE, PRIMARY_PAID, secondaryCobSchema, toSecondaryLines, type SecondaryCobValues,
} from './secondary-cob-schema';

const usd = (cents: number) => formatMoney(cents / 100, { symbol: true });

/**
 * Post ERA → Process with Secondary: the secondary claim's Primary Payer (EOB) before it is built. Each line of this
 * ERA with what the primary paid, when, and its adjustments (group · reason · amount), prefilled from the ERA and
 * editable; CO-45 is not sent (it came off the charge). Every line must leave $0.00 over before the claim is made.
 */
export default function SecondaryCobDialog({ rc, claimLines, paidDate, secondary, primary, creating, onClose, onCreate, eligibility }: {
  rc: RemitClaim;
  claimLines: readonly ClaimLine[];
  /** The remit's paid date: each line's Paid Date to start with. */
  paidDate: string | null;
  /** The secondary payer's name. */
  secondary: string;
  /** The primary payer's name. */
  primary: string;
  creating: boolean;
  onClose: () => void;
  /** Posts and builds the claim; the API scrubs it and sends it to Claim.MD when clean. */
  onCreate: (lines: SecondaryLine[]) => Promise<void>;
  /** The secondary's eligibility check, above the EOB. */
  eligibility?: ReactNode;
}) {
  const fromEra = () => cobFromEra(rc, claimLines, paidDate);
  const { control, handleSubmit, reset } = useForm<SecondaryCobValues>({ resolver: zodResolver(secondaryCobSchema), defaultValues: fromEra() });
  const lines = useWatch({ control, name: 'lines' });
  const busy = creating;
  const create = handleSubmit((values) => onCreate(toSecondaryLines(values)));
  const totals = lines.reduce(
    (sum, line) => ({ charge: sum.charge + Math.round(Number(line.charge) * 100), paid: sum.paid + Math.round(Number(line.paid || 0) * 100) }),
    { charge: 0, paid: 0 },
  );

  return (
    <CustomDialog
      title={`Secondary Claim — ${secondary}`}
      open
      onClose={() => !busy && onClose()}
      width={{ xs: '100%', md: 1200 }}
      formProps={{ onSubmit: (e) => void create(e), noValidate: true }}
      actions={(
        <>
          <CustomButton variant="outline" disabled={busy} onClick={onClose}>Cancel</CustomButton>
          <CustomButton type="submit" loading={creating}>Create Secondary Claim</CustomButton>
        </>
      )}
    >
      {eligibility}
      <Typography sx={sectionTitleSx}>Primary Payer (EOB)</Typography>
      <Typography sx={{ ...mutedTextSx, mb: 1.5 }}>
        What {primary || 'the primary payer'} paid and adjusted on each line, sent with the secondary claim as its coordination of
        benefits. Check it against the EOB. CO-45 (contractual) is not sent to the secondary: its amount comes off the charge,
        so the secondary is billed the allowed amount. Billed to {secondary}: {usd(totals.charge)}; primary paid {usd(totals.paid)}.
      </Typography>

      <Box sx={cobTableSx} role="table" aria-label="Primary payer EOB for the secondary claim">
        <Box sx={cobHeadSx} role="row">
          <Box>#</Box><Box>CPT Code</Box><Box>Charge</Box><Box>{PRIMARY_PAID}</Box><Box>{PAID_DATE}</Box>
          <Box>Adjustments (group · reason · amount)</Box><Box sx={{ textAlign: 'right' }}>Left over</Box>
        </Box>
        {lines.map((line, index) => <CobLine key={line.claimLine} control={control} index={index} />)}
        {!lines.length && (
          <Typography sx={{ ...mutedTextSx, p: 2 }}>No line of this ERA matches a line of the claim; there is nothing to send.</Typography>
        )}
      </Box>
      <Typography sx={{ ...mutedTextSx, mt: 1 }}>
        Charge − primary paid − adjustments must be $0.00 on every line, or the secondary payer cannot process it.
      </Typography>

      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mt: 2, flexWrap: 'wrap' }}>
        <CustomButton variant="outline" size="sm" disabled={busy} onClick={() => reset(fromEra())}>Copy again from primary ERA</CustomButton>
        <Typography sx={mutedTextSx}>
          Replaces the amounts above with the posted ERA&apos;s{paidDate ? ` (paid ${formatDate(paidDate)})` : ''}; your edits are lost.
        </Typography>
      </Box>
    </CustomDialog>
  );
}

function CobLine({ control, index }: { control: Control<SecondaryCobValues>; index: number }) {
  const { fields, append, remove } = useFieldArray({ control, name: `lines.${index}.adjustments` });
  const line = useWatch({ control, name: `lines.${index}` });
  const { errors } = useFormState({ control, name: `lines.${index}` });
  const lineErrors = errors.lines?.[index];
  const left = leftOver(line);
  const tooMany = lineErrors?.adjustments?.root?.message ?? lineErrors?.adjustments?.message;
  return (
    <Box sx={cobRowSx} role="row">
      <Typography sx={cellTextSx}>{index + 1}</Typography>
      <Typography sx={{ ...cellTextSx, fontWeight: 600 }}>{line.code}</Typography>
      <Box>
        <Typography sx={cellTextSx}>{formatMoney(Number(line.charge), { symbol: true })}</Typography>
        {line.notSent && <Typography sx={notSentSx}>Not sent: {line.notSent}</Typography>}
      </Box>
      <RHFInput<SecondaryCobValues> name={`lines.${index}.paid`} control={control} ariaLabel={`${PRIMARY_PAID}, line ${index + 1}`} placeholder="0.00" isDecimal maxDecimals={2} bgWhite />
      <RHFDatePicker<SecondaryCobValues> name={`lines.${index}.paidDate`} control={control} disableFuture />
      <Box>
        {fields.map((field, n) => (
          <Box key={field.id} sx={adjustmentRowSx}>
            <RHFSelect<SecondaryCobValues> name={`lines.${index}.adjustments.${n}.group`} control={control} items={ADJUSTMENT_GROUPS} placeholder="Select" ariaLabel={`${ADJUSTMENT_GROUP}, line ${index + 1}`} enableDeselect={false} bgWhite />
            <RHFInput<SecondaryCobValues> name={`lines.${index}.adjustments.${n}.code`} control={control} ariaLabel={`${ADJUSTMENT_REASON}, line ${index + 1}`} placeholder="45" maxLength={5} bgWhite />
            <RHFInput<SecondaryCobValues> name={`lines.${index}.adjustments.${n}.amount`} control={control} ariaLabel={`${ADJUSTMENT_AMOUNT}, line ${index + 1}`} placeholder="0.00" isDecimal maxDecimals={2} bgWhite />
            <IconButton aria-label={`Remove adjustment ${n + 1} from line ${index + 1}`} size="small" sx={{ mt: 0.5 }} onClick={() => remove(n)}>
              <MaterialSymbol name="delete" size={18} />
            </IconButton>
          </Box>
        ))}
        <CustomButton
          variant="text"
          size="sm"
          disabled={fields.length >= MAX_COB_ADJUSTMENTS}
          icon={<MaterialSymbol name="add" size={16} />}
          onClick={() => append({ group: 'PR', code: '', amount: '' })}
        >
          Add adjustment
        </CustomButton>
        {tooMany && <Typography sx={errorTextSx}>{tooMany}</Typography>}
      </Box>
      <Box>
        <Typography sx={leftOverSx(left === 0)}>{left === null ? '—' : usd(left)}</Typography>
        {lineErrors?.leftOver?.message && <Typography role="alert" sx={{ ...errorTextSx, textAlign: 'right' }}>{lineErrors.leftOver.message}</Typography>}
      </Box>
    </Box>
  );
}
