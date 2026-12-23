import { Link as RouterLink } from 'react-router-dom';
import { useFieldArray, useFormState, useWatch, type Control, type UseFormGetValues, type UseFormSetValue } from 'react-hook-form';
import { Box, IconButton, Link, Typography } from '@mui/material';
import { CustomButton, MaterialSymbol } from '../../../../components/common';
import { RHFDatePicker, RHFInput, RHFSelect } from '../../../../components/common/rhf-wrappers';
import { formatDate, formatMoney } from '../../../../lib/formatters';
import type { ClaimDetail, PrimaryClaim } from '../../../../sdk/schemas';
import {
  adjustmentRowSx, cellTextSx, cobHeadSx, cobRowSx, cobTableSx, leftOverSx, notSentSx,
} from '../remits/secondary-cob-dialog-styles';
import {
  ADJUSTMENT_AMOUNT, ADJUSTMENT_GROUP, ADJUSTMENT_GROUPS, ADJUSTMENT_REASON, leftOver, MAX_COB_ADJUSTMENTS, PAID_DATE,
  PRIMARY_PAID, sentOn,
} from '../remits/secondary-cob-schema';
import { errorTextSx, fieldGridSx, mutedTextSx } from './claim-editor-styles';
import { lineTotal, type ClaimEditorValues } from './claim-editor-schema';
import { openClaimAttachment } from '../../hooks/use-claims';
import { CLAIM_STATUS_LABEL } from './claims-data';

const usd = (cents: number) => formatMoney(cents / 100, { symbol: true });
const money2 = (value: string | number) => Number(value).toFixed(2);

/**
 * The primary claim this secondary follows, prefilled from it: claim number (a link), status, ICN and when it paid,
 * then its payer, payer ID, member ID and relationship — what the secondary claim sends as the other insurance.
 */
export function PrimaryClaimFacts({ primary, claim }: { primary: PrimaryClaim; claim: ClaimDetail }) {
  // The primary payer's EOB, copied onto this claim when it was built (`Primary EOB - …`).
  const eob = claim.attachments.find((attachment) => attachment.file_name.startsWith('Primary EOB'));
  const facts: [string, string][] = [
    ['Primary payer name', primary.payer_name],
    ['Payer ID', primary.payer_id],
    ['Member ID', primary.member_id],
    ['Relationship', primary.relationship],
  ];
  return (
    <Box sx={{ mb: 2 }}>
      <Typography sx={{ fontSize: 14, mb: 1.5 }}>
        Primary claim{' '}
        <Link component={RouterLink} to={`/billing/claims/${primary.uuid}`} sx={{ fontWeight: 600 }}>{primary.claim_number}</Link>
        {' · '}{CLAIM_STATUS_LABEL[primary.status as keyof typeof CLAIM_STATUS_LABEL] ?? primary.status}
        {primary.payer_claim_number && ` · ICN ${primary.payer_claim_number}`}
        {primary.paid_date && ` · paid ${formatDate(primary.paid_date)}`}
        {eob && (
          <>
            {' · '}
            <Link component="button" type="button" sx={{ fontWeight: 600, verticalAlign: 'baseline' }} onClick={() => void openClaimAttachment(claim.uuid, eob.uuid)}>
              View primary EOB
            </Link>
          </>
        )}
      </Typography>
      <Box sx={{ ...fieldGridSx(4), mb: 0 }}>
        {facts.map(([label, value]) => (
          <Box key={label} sx={{ minWidth: 0 }}>
            <Typography sx={{ ...mutedTextSx, fontSize: 12 }}>{label}</Typography>
            <Typography sx={{ fontSize: 14, fontWeight: 500, overflowWrap: 'anywhere' }}>{value || '—'}</Typography>
          </Box>
        ))}
      </Box>
    </Box>
  );
}

/**
 * Edit form's Primary Payer (EOB) on a secondary claim: each line's primary paid, paid date and adjustments, with what
 * is left over (charge − paid − adjustments, which must be $0.00 to save). CO-45 is not sent: a line still carrying
 * one gets "Take CO-45 off the charge". "Copy again from primary ERA" restores the posted ERA's figures.
 */
export default function PrimaryEobEditor({ control, claim, setValue, getValues }: {
  control: Control<ClaimEditorValues>;
  claim: ClaimDetail;
  setValue: UseFormSetValue<ClaimEditorValues>;
  getValues: UseFormGetValues<ClaimEditorValues>;
}) {
  const lines = useWatch({ control, name: 'lines' });
  const primary = claim.primary_claim;
  const eraByNumber = new Map((primary?.era_lines ?? []).map((line) => [line.line_number, line]));

  /** The ERA's figures back on every line that was on the primary (the form's lines follow the claim's order). */
  const copyFromEra = () => {
    getValues('lines').forEach((line, index) => {
      const era = eraByNumber.get(claim.lines[index]?.line_number ?? -1);
      if (!era) return;
      const units = Number(line.units) || 1;
      setValue(`lines.${index}.charge`, money2(Number(era.charge) / units), { shouldDirty: true });
      setValue(`lines.${index}.carry`, {
        paid: era.primary_paid == null ? '' : money2(era.primary_paid),
        paidDate: era.primary_paid_date ?? '',
        adjustments: era.primary_adjustments.map((a) => ({ group: a.group, code: a.code, amount: money2(a.amount) })),
      }, { shouldDirty: true, shouldValidate: true });
    });
  };

  return (
    <>
      {primary && <PrimaryClaimFacts primary={primary} claim={claim} />}
      <Box sx={cobTableSx} role="table" aria-label="Primary payer EOB">
        <Box sx={cobHeadSx} role="row">
          <Box>#</Box><Box>CPT Code</Box><Box>Charge</Box><Box>{PRIMARY_PAID}</Box><Box>{PAID_DATE}</Box>
          <Box>Adjustments (group · reason · amount)</Box><Box sx={{ textAlign: 'right' }}>Left over</Box>
        </Box>
        {lines.map((line, index) => (
          <EobLine
            // The form's lines have no id of their own: the order is the key.
            key={index}
            control={control}
            index={index}
            setValue={setValue}
            getValues={getValues}
            code={line.procedureLabel.split(' - ')[0]}
            notSent={eraByNumber.get(claim.lines[index]?.line_number ?? -1)?.not_sent ?? []}
          />
        ))}
      </Box>
      <Typography sx={{ ...mutedTextSx, mt: 1 }}>
        Charge − primary paid − adjustments must be $0.00 on every line, or the secondary payer cannot process it. Copy the
        amounts from the primary payer&apos;s EOB or ERA; CO-45 is not sent (it comes off the charge).
      </Typography>
      {primary && primary.era_lines.some((line) => line.primary_paid != null) && (
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mt: 2, flexWrap: 'wrap' }}>
          <CustomButton variant="outline" size="sm" onClick={copyFromEra}>Copy again from primary ERA</CustomButton>
          <Typography sx={mutedTextSx}>Replaces the amounts above with the posted ERA&apos;s (your edits are lost).</Typography>
        </Box>
      )}
    </>
  );
}

function EobLine({ control, index, setValue, getValues, code, notSent }: {
  control: Control<ClaimEditorValues>;
  index: number;
  setValue: UseFormSetValue<ClaimEditorValues>;
  getValues: UseFormGetValues<ClaimEditorValues>;
  code: string;
  notSent: readonly { group: string; code: string; amount: string }[];
}) {
  const { fields, append, remove } = useFieldArray({ control, name: `lines.${index}.carry.adjustments` });
  const line = useWatch({ control, name: `lines.${index}` });
  const { errors } = useFormState({ control, name: `lines.${index}.carry` });
  const carryErrors = errors.lines?.[index]?.carry;
  const charge = lineTotal(line).toFixed(2);
  const left = leftOver({ charge, ...line.carry });
  const co45 = line.carry.adjustments.filter((a) => a.group && a.code && !sentOn(a));
  const tooMany = carryErrors?.adjustments?.root?.message ?? carryErrors?.adjustments?.message;

  /** CO-45 off the line: its amount comes off the charge instead, so the line still balances. */
  const takeOff = () => {
    const current = getValues(`lines.${index}`);
    const amount = co45.reduce((sum, a) => sum + Number(a.amount || 0), 0);
    const units = Number(current.units) || 1;
    setValue(`lines.${index}.charge`, money2((lineTotal(current) - amount) / units), { shouldDirty: true });
    setValue(`lines.${index}.carry.adjustments`, current.carry.adjustments.filter((a) => sentOn(a)), { shouldDirty: true, shouldValidate: true });
  };

  return (
    <Box sx={cobRowSx} role="row">
      <Typography sx={cellTextSx}>{index + 1}</Typography>
      <Typography sx={{ ...cellTextSx, fontWeight: 600 }}>{code || '—'}</Typography>
      <Box>
        <Typography sx={cellTextSx}>{formatMoney(Number(charge), { symbol: true })}</Typography>
        {notSent.length > 0 && (
          <Typography sx={notSentSx}>
            Not sent: {notSent.map((a) => `${a.group}-${a.code} ${formatMoney(Number(a.amount), { symbol: true })}`).join(', ')}
          </Typography>
        )}
      </Box>
      <RHFInput<ClaimEditorValues> name={`lines.${index}.carry.paid`} control={control} ariaLabel={`${PRIMARY_PAID}, line ${index + 1}`} placeholder="0.00" isDecimal maxDecimals={2} bgWhite />
      <RHFDatePicker<ClaimEditorValues> name={`lines.${index}.carry.paidDate`} control={control} disableFuture />
      <Box>
        {fields.map((field, n) => (
          <Box key={field.id} sx={adjustmentRowSx}>
            <RHFSelect<ClaimEditorValues> name={`lines.${index}.carry.adjustments.${n}.group`} control={control} items={ADJUSTMENT_GROUPS} placeholder="Select" ariaLabel={`${ADJUSTMENT_GROUP}, line ${index + 1}`} enableDeselect={false} bgWhite />
            <RHFInput<ClaimEditorValues> name={`lines.${index}.carry.adjustments.${n}.code`} control={control} ariaLabel={`${ADJUSTMENT_REASON}, line ${index + 1}`} placeholder="45" maxLength={5} bgWhite />
            <RHFInput<ClaimEditorValues> name={`lines.${index}.carry.adjustments.${n}.amount`} control={control} ariaLabel={`${ADJUSTMENT_AMOUNT}, line ${index + 1}`} placeholder="0.00" isDecimal maxDecimals={2} bgWhite />
            <IconButton aria-label={`Remove adjustment ${n + 1} from line ${index + 1}`} size="small" sx={{ mt: 0.5 }} onClick={() => remove(n)}>
              <MaterialSymbol name="delete" size={18} />
            </IconButton>
          </Box>
        ))}
        <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
          <CustomButton
            variant="text"
            size="sm"
            disabled={fields.length >= MAX_COB_ADJUSTMENTS}
            icon={<MaterialSymbol name="add" size={16} />}
            onClick={() => append({ group: 'PR', code: '', amount: '' })}
          >
            Add adjustment
          </CustomButton>
          {co45.length > 0 && (
            <CustomButton variant="text" size="sm" onClick={takeOff}>Take CO-45 off the charge</CustomButton>
          )}
        </Box>
        {tooMany && <Typography sx={errorTextSx}>{tooMany}</Typography>}
      </Box>
      <Box>
        <Typography sx={leftOverSx(left === 0)}>{left === null ? '—' : usd(left)}</Typography>
        {carryErrors?.leftOver?.message && <Typography role="alert" sx={{ ...errorTextSx, textAlign: 'right' }}>{carryErrors.leftOver.message}</Typography>}
      </Box>
    </Box>
  );
}
