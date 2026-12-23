import { useState } from 'react';
import { Controller, useFieldArray, useWatch, type Control, type FieldArrayWithId, type UseFormGetValues } from 'react-hook-form';
import { Box, Typography } from '@mui/material';
import {
  CustomButton, CustomMultiAutoComplete, DataTable, LookupDeniedHint, MaterialSymbol, TruncatedText, type DataTableColumn,
} from '../../../../components/common';
import { RHFInput } from '../../../../components/common/rhf-wrappers';
import { formatMoney } from '../../../../lib/formatters';
import type { ClaimKindEnum, ScrubProblem } from '../../../../sdk/schemas';
import { palette } from '../../../../theme/palette';
import { useCodeSearch } from '../../hooks/use-billing-lookups';
import {
  emptyLine, fourBoxes, lineTotal, MAX_LINES, MAX_MODIFIERS, MAX_POINTERS, ndcUnitOfMaster, POINTER_LETTERS, problemsAt,
  type ClaimEditorValues,
} from './claim-editor-schema';
import { cardHeadSx, errorTextSx, modifierGridSx, mutedTextSx, pointerChipSx, searchBoxSx, sectionTitleSx } from './claim-editor-styles';
import { ScrubNotes } from './claim-scrub-notes';

type Row = FieldArrayWithId<ClaimEditorValues, 'lines'>;

interface LinesProps {
  control: Control<ClaimEditorValues>;
  getValues: UseFormGetValues<ClaimEditorValues>;
  readOnly: boolean;
  problems: readonly ScrubProblem[];
  /** Professional lines price at the master's professional fee, facility lines at its facility fee. */
  kind: ClaimKindEnum;
  /** An ASC procedure's one claim: a code added here prices professional + facility fee. */
  includesFacilityFee: boolean;
  /** A new line starts on the claim's date of service. */
  serviceDate: string;
}



/** "45378 - Colonoscopy, diagnostic" → code and description. */
const splitLabel = (label: string) => {
  const at = label.indexOf(' - ');
  return at < 0 ? { code: label, description: '' } : { code: label.slice(0, at), description: label.slice(at + 3) };
};

/**
 * The claim's service lines as a table: code, modifiers, billed amount, units
 * and the diagnosis pointers inline. A drug line's NDC, dosage and measure come from the code's Master row, never typed here.
 * A code searched in the header is added as a new line priced from the master.
 */
export default function ClaimLines({ control, getValues, readOnly, problems, kind, includesFacilityFee, serviceDate }: LinesProps) {
  const { fields, append, remove } = useFieldArray({ control, name: 'lines' });
  const diagnoses = useWatch({ control, name: 'diagnoses' });
  const [search, setSearch] = useState('');
  const { codes, loading, denied, loadMore } = useCodeSearch('CPT', search);
  const full = fields.length >= MAX_LINES;

  /** A pick becomes a line carrying what the code master knows: the fee, its modifiers and NDC. */
  const addCode = (uuid: string) => {
    const code = codes.find((row) => row.uuid === uuid);
    if (code) {
      const fee = kind === 'facility' ? Number(code.facility_fee)
        : Number(code.professional_fee) + (includesFacilityFee ? Number(code.facility_fee ?? 0) : 0);
      append({
        ...emptyLine(serviceDate, getValues('lines.0.pos') ?? '11', getValues('diagnoses')[0]?.uuid),
        procedure: code.uuid,
        procedureLabel: `${code.code} - ${code.description}`,
        charge: fee ? fee.toFixed(2) : '',
        modifiers: fourBoxes((code.modifier ?? '').split(',').map((m) => m.trim()).filter(Boolean)),
        ndcCode: code.ndc_number ?? '',
        // A drug code brings its dosage and measure from the Master too; none of the three is typed on the claim.
        ndcQuantity: code.ndc_number && code.quantity ? String(Number(code.quantity)) : '',
        ndcUnit: code.ndc_number ? ndcUnitOfMaster(code.unit_of_measure) : '',
      });
    }
  };

  /** Every code on the claim, ticked once however many lines carry it. */
  const ticked = [...new Map(fields.map((field) => [field.procedure, {
    key: field.procedure, value: field.procedureLabel, chip: splitLabel(field.procedureLabel).code,
  }])).values()].filter((option) => option.key);

  /** A tick adds a line priced from the master; an untick removes every line of that code. */
  const onTick = (next: { key: string }[]) => {
    const keep = new Set(next.map((option) => option.key));
    fields.map((field, index) => ({ field, index })).filter(({ field }) => field.procedure && !keep.has(field.procedure)).reverse()
      .forEach(({ index }) => remove(index));
    const kept = fields.filter((field) => !field.procedure || keep.has(field.procedure)).length;
    next.filter((option) => !fields.some((field) => field.procedure === option.key))
      .slice(0, MAX_LINES - kept)
      .forEach((option) => addCode(option.key));
  };

  const columns: DataTableColumn<Row>[] = [
    { id: 'n', label: '#', width: 40, render: (_, index) => index + 1 },
    {
      id: 'code',
      label: 'CPT Code',
      width: 90,
      render: (row, index) => (
        <Box>
          <Typography sx={{ fontSize: 14, fontWeight: 600 }}>{splitLabel(row.procedureLabel).code}</Typography>
          <PointerCount control={control} index={index} />
        </Box>
      ),
    },
    {
      id: 'description',
      label: 'Description',
      width: 260,
      render: (row, index) => <LineDescription control={control} index={index} label={row.procedureLabel} problems={problemsAt(problems, `lines.${index + 1}`)} />,
    },
    {
      id: 'modifier',
      label: 'Modifier',
      width: MAX_MODIFIERS * 76,
      render: (_, index) => (
        <Box sx={modifierGridSx}>
          {Array.from({ length: MAX_MODIFIERS }, (__, m) => (
            <RHFInput<ClaimEditorValues>
              key={m}
              name={`lines.${index}.modifiers.${m}`}
              control={control}
              placeholder={`M${m + 1}`}
              maxLength={2}
              disableField={readOnly}
              ariaLabel={`Line ${index + 1} modifier ${m + 1}`}
              bgWhite
            />
          ))}
        </Box>
      ),
    },
    {
      id: 'pointer',
      label: 'Diagnosis Pointer',
      width: 170,
      render: (_, index) => (
        <Controller
          name={`lines.${index}.pointers`}
          control={control}
          render={({ field, fieldState }) => {
            const picked: string[] = field.value ?? [];
            return (
              <Box>
                <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
                  {(diagnoses ?? []).map((diagnosis, d) => {
                    const on = picked.includes(diagnosis.uuid);
                    return (
                      <Box
                        key={diagnosis.uuid}
                        component="button"
                        type="button"
                        title={`${diagnosis.code} — ${diagnosis.description}`}
                        aria-pressed={on}
                        aria-label={`Line ${index + 1} points to diagnosis ${POINTER_LETTERS[d]} ${diagnosis.code}`}
                        disabled={readOnly || (!on && picked.length >= MAX_POINTERS)}
                        onClick={() => field.onChange(on ? picked.filter((uuid) => uuid !== diagnosis.uuid) : [...picked, diagnosis.uuid])}
                        sx={pointerChipSx(on)}
                      >
                        {POINTER_LETTERS[d]}
                      </Box>
                    );
                  })}
                  {!diagnoses?.length && <Typography sx={mutedTextSx}>Add an ICD code</Typography>}
                </Box>
                {fieldState.error && <Typography sx={errorTextSx}>{fieldState.error.message}</Typography>}
              </Box>
            );
          }}
        />
      ),
    },
    {
      id: 'billed',
      label: 'Billed Amount',
      width: 120,
      render: (_, index) => (
        <RHFInput<ClaimEditorValues> name={`lines.${index}.charge`} control={control} placeholder="0.00" isDecimal disableField={readOnly} ariaLabel={`Line ${index + 1} billed amount`} bgWhite />
      ),
    },
    {
      id: 'units',
      label: 'Qty/ Min',
      width: 90,
      render: (_, index) => (
        <RHFInput<ClaimEditorValues> name={`lines.${index}.units`} control={control} placeholder="1" isNumeric disableField={readOnly} ariaLabel={`Line ${index + 1} quantity`} bgWhite />
      ),
    },
    { id: 'total', label: 'Total', width: 110, align: 'right', render: (_, index) => <LineTotal control={control} index={index} /> },
    ...(readOnly ? [] : [{
      id: 'actions',
      label: '',
      align: 'right' as const,
      width: 56,
      pinned: false,
      render: (_: Row, index: number) => (
        <CustomButton
          variant="text"
          size="sm"
          aria-label={`Remove line ${index + 1}`}
          icon={<MaterialSymbol name="delete" size={18} color={palette.negative.main} />}
          onClick={() => remove(index)}
        />
      ),
    }]),
  ];

  return (
    <Box>
      <Box sx={cardHeadSx}>
        <Typography sx={{ ...sectionTitleSx, mb: 0 }}>CPT Code</Typography>
        {!readOnly && (
          <Box sx={searchBoxSx}>
            <CustomMultiAutoComplete
              options={codes.map((code) => ({ key: code.uuid, value: `${code.code} - ${code.description}`, chip: code.code, favorite: code.is_favorite }))}
              value={ticked}
              onChange={onTick}
              compact
              onLoadMore={loadMore}
              onInputChange={setSearch}
              loading={loading}
              placeholder="Select"
              ariaLabel="Search CPT codes and tick to add lines"
            />
          </Box>
        )}
      </Box>
      {denied && <LookupDeniedHint thing="the procedure codes" />}
      <ScrubNotes problems={problemsAt(problems, 'lines')} />
      <DataTable<Row>
        columns={columns}
        rows={fields}
        getRowKey={(row) => row.id}
        minWidth={960}
        ariaLabel="CPT codes"
      />
      {full && !readOnly && <Typography sx={{ ...mutedTextSx, mt: 1 }}>A claim carries at most {MAX_LINES} lines.</Typography>}
    </Box>
  );
}

/** The code's description, its NDC when it is a drug line, and the line's own scrub findings. */
function LineDescription({ control, index, label, problems }: {
  control: Control<ClaimEditorValues>;
  index: number;
  label: string;
  problems: readonly ScrubProblem[];
}) {
  const ndc = useWatch({ control, name: `lines.${index}.ndcCode` });
  return (
    // A set width, so a long description ends in an ellipsis (whole on hover) instead of widening the table.
    <Box sx={{ width: { xs: 200, md: 260 }, maxWidth: '100%' }}>
      <TruncatedText text={splitLabel(label).description} sx={{ fontSize: 14 }} />
      {ndc && <Typography sx={{ ...mutedTextSx, fontSize: 12 }}>NDC {ndc}</Typography>}
      <ScrubNotes problems={problems} />
    </Box>
  );
}

/** Billed Amount × Qty — what the line charges the payer. */
function LineTotal({ control, index }: { control: Control<ClaimEditorValues>; index: number }) {
  const [charge, units] = useWatch({ control, name: [`lines.${index}.charge`, `lines.${index}.units`] });
  return <Typography sx={{ fontSize: 14, fontWeight: 500, fontVariantNumeric: 'tabular-nums' }}>{formatMoney(lineTotal({ charge, units }), { symbol: true })}</Typography>;
}

/** How many diagnoses the line points at, of the four a line may carry. */
function PointerCount({ control, index }: { control: Control<ClaimEditorValues>; index: number }) {
  const count = useWatch({ control, name: `lines.${index}.pointers` })?.length ?? 0;
  return (
    <Typography sx={{ fontSize: 12, color: count ? palette.primary['80'] : palette.negative.main }}>
      {count}/{MAX_POINTERS} Dx
    </Typography>
  );
}
