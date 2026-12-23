import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Box, IconButton, Typography } from '@mui/material';
import PayerRateRows from './payer-rate-rows';
import AddIcon from '@mui/icons-material/Add';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useFieldArray, useForm, useWatch } from 'react-hook-form';
import {
  CustomButton,
  CustomDrawer,
  CustomInput,
  CustomLabel,
} from '../../../../components/common';
import {
  RHFDatePicker,
  RHFInput,
  RHFSelect,
  RHFTextArea,
} from '../../../../components/common/rhf-wrappers';
import { palette } from '../../../../theme/palette';
import { describeApiError } from '../../../../lib/api-error';
import { ApiError } from '../../../../api/client';
import {
  CPT_CATEGORY_OPTIONS,
  UNIT_OF_MEASURE_OPTIONS,
} from '../../constants/master-constants/master-constants';
import {
  buildAddCptCodeSchema,
  payerRateErrors,
  CPT_CODE_LENGTH,
  CPT_DESCRIPTION_MAX_LENGTH,
  CPT_MODIFIER_LENGTH,
  CPT_MODIFIER_SLOTS,
  type AddCptCodeValues,
} from './add-cpt-code-schema-master';

export type { AddCptCodeValues };

export interface AddCptCodeDrawerProps {
  open: boolean;
  onClose: () => void;
  /**
   * Persists the code. The drawer stays open until this resolves, so a
   * rejection can be shown against the form that caused it rather than
   * disappearing with it.
   */
  onSubmit: (values: AddCptCodeValues) => Promise<void>;
  /**
   * Values to open with. Present means editing an existing record: the
   * drawer relabels itself and prefills, and the caller sends a PATCH
   * rather than a POST. Absent means creating.
   *
   * Partial, because the caller can only prefill what the API sends back —
   * everything it does not know about opens blank.
   */
  initialValues?: Partial<AddCptCodeValues> | null;
}

/** One blank dated price — the shape the fee schedule starts and grows with. */
const EMPTY_FEE_ROW = { effectiveDate: '', professionalFee: '', facilityFee: '' };

const EMPTY_VALUES: AddCptCodeValues = {
  code: '',
  modifier: Array.from({ length: CPT_MODIFIER_SLOTS }, () => ''),
  description: '',
  category: '',
  // A procedure is being added because it is being billed, so the switch has
  // one sensible answer and the form opens on it.
  ndcNumber: '',
  quantity: '',
  unitOfMeasure: '',
  baseUnits: '',
  workRvu: '0',
  feeSchedule: [{ ...EMPTY_FEE_ROW }],
  payerRates: [],
};

/** A heading that opens a block of related fields, with a rule under it. */
function SectionHeading({ label, action }: { label: string; action?: ReactNode }) {
  return (
    <Box
      sx={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        mb: 1.5,
        mt: 0.5,
        pb: 0.75,
        borderBottom: `1px solid ${palette.divider}`,
      }}
    >
      <Typography sx={{ fontSize: 14, fontWeight: 600, color: palette.text.primary }}>
        {label}
      </Typography>
      {action}
    </Box>
  );
}

/**
 * Create form for the Procedure master list, in a right-hand drawer.
 *
 * Mirrors the ICD-10 drawer — same validation stack, same discard guard — plus
 * everything a procedure is billed with: the modifiers, the medication it
 * administers, its base units, and its prices over time.
 *
 * Only the code, category and description reach the API today; the rest of the
 * fields are collected and dropped, because `/codes/` has no columns for them
 * yet. `master-page.tsx` picks the ones it sends, so the day those columns land
 * the only change is there.
 */
export default function AddCptCodeDrawerMaster({
  open,
  onClose,
  onSubmit,
  initialValues = null,
}: AddCptCodeDrawerProps) {
  const {
    control,
    handleSubmit,
    reset,
    setValue,
    setError,
    formState: { errors },
  } = useForm<AddCptCodeValues>({
    resolver: zodResolver(buildAddCptCodeSchema()),
    defaultValues: EMPTY_VALUES,
    // Re-validate as the user fixes a field, so a corrected code clears its
    // error without waiting for another submit.
    mode: 'onTouched',
  });

  const { fields: feeRows, append, remove } = useFieldArray({ control, name: 'feeSchedule' });

  const isEditing = initialValues !== null;
  const modifierError = Array.from({ length: CPT_MODIFIER_SLOTS }, (_, slot) => errors.modifier?.[slot]?.message).find(Boolean);

  const [isSaving, setIsSaving] = useState(false);
  /* The server owns uniqueness now that the list is paginated, so its
   * rejection is shown here rather than guessed at by the form. */
  const [submitError, setSubmitError] = useState<string | null>(null);
  // The payer rates the last refused save named, and how many rows there were then: adding or removing a rate answers
  // that banner, so it goes (the rows' own errors go with their rows).
  const [rateErrorAt, setRateErrorAt] = useState<number | null>(null);
  const rateCount = useWatch({ control, name: 'payerRates' })?.length ?? 0;
  const shownError = rateErrorAt !== null && rateErrorAt !== rateCount ? null : submitError;
  const formRef = useRef<HTMLFormElement>(null);

  const description = useWatch({ control, name: 'description' }) ?? '';
  // Payer rates bill the Professional Fee, so the Fee Schedule is required once one is added.
  const feeRequired = (useWatch({ control, name: 'payerRates' }) ?? []).length > 0;

  /*
   * `CustomDrawer` keeps its children mounted, so the field can't rely on
   * `autoFocus` — that only fires on mount, and this form mounts once for the
   * life of the page. Focusing on each open puts the cursor where typing starts.
   */
  useEffect(() => {
    if (!open) return;

    // Load the record being edited (or clear back to blank for a create). Done
    // on open because `keepMounted` means this form is never remounted, so the
    // previous record's values would otherwise still be sitting in the fields.
    // Spread over the blanks: the caller prefills only what the API returns.
    reset({ ...EMPTY_VALUES, ...(initialValues ?? {}) });

    // One frame's delay: the drawer's own focus management runs as it opens and
    // would otherwise pull focus straight back off the field.
    const frame = requestAnimationFrame(() => {
      formRef.current?.querySelector<HTMLInputElement>('input[name="code"]')?.focus();
    });
    return () => cancelAnimationFrame(frame);
  }, [open, initialValues, reset]);

  /** The single exit path — every close runs through here, so the next open starts blank. */
  const closeAndReset = () => {
    reset({ ...EMPTY_VALUES, ...(initialValues ?? {}) });
    setSubmitError(null);
    onClose();
  };

  const submit = handleSubmit(async (values) => {
    setSubmitError(null);
    setIsSaving(true);
    try {
      await onSubmit(values);
      closeAndReset();
    } catch (error) {
      // Deliberately left open: closing would throw away everything typed
      // and give no clue what went wrong.
      // A payer rate the API refused (a removed payer, an overlap): under its own row and box.
      const rateErrors = error instanceof ApiError ? payerRateErrors(error.body) : [];
      rateErrors.forEach(({ index, field, message }) => setError(`payerRates.${index}.${field}`, { type: 'server', message }));
      setRateErrorAt(rateErrors.length ? values.payerRates.length : null);
      setSubmitError(rateErrors.length
        ? `Fix the payer rate${rateErrors.length > 1 ? 's' : ''} marked below: ${rateErrors.map((e) => `rate ${e.index + 1}`).join(', ')}.`
        : describeApiError(error, 'This code could not be saved. Please try again.'));
    } finally {
      setIsSaving(false);
    }
  });

  const descriptionLength = description.length;
  const isDescriptionOverLimit = descriptionLength > CPT_DESCRIPTION_MAX_LENGTH;

  return (
    <CustomDrawer
      open={open}
      title={isEditing ? 'Edit Procedure' : 'Add Procedure'}
      onClose={closeAndReset}
      // Wide enough that a fee row's date box shows the whole `MM-DD-YYYY`
      // beside its picker icon, with the two fee boxes still readable.
      drawerWidth={{ xs: '100vw', sm: '560px', md: '720px' }}
      // The content area stops being the scroller: the form below splits it
      // into a scrolling field list and a footer pinned under it. Left as
      // `auto` there would be two nested scrollbars.
      contentSx={{ overflowY: 'hidden', display: 'flex', flexDirection: 'column', minHeight: 0 }}
    >
      <Box
        component="form"
        ref={formRef}
        onSubmit={submit}
        noValidate
        sx={{ display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0 }}
      >
        {/* The only scrolling part. `minHeight: 0` because a flex child will
            not shrink below its content without it, which pushes the footer
            off the bottom instead of scrolling the fields. */}
        {/* Padded on the right so the fields do not sit against the scrollbar. */}
        <Box sx={{ flex: 1, minHeight: 0, overflowY: 'auto', pb: 2, pr: 1.5 }}>
          <Box sx={{ mb: 2 }}>
            <CustomLabel label="Procedure Code" isRequired />
            <RHFInput<AddCptCodeValues>
              name="code"
              control={control}
              placeholder="Add Procedure Code"
              bgWhite
              // Hard stop at the schema's length so the field can't take input
              // it is only going to reject.
              maxLength={CPT_CODE_LENGTH}
              autoComplete="off"
            />
            <Typography sx={{ mt: 0.5, fontSize: 12, color: palette.text.secondary }}>
              Five characters — CPT or HCPCS, for example 45378, 0075T or G0121.
            </Typography>
          </Box>

          <Box sx={{ mb: 2 }}>
            <CustomLabel label="Modifier" />
            {/* Four boxes rather than one comma-separated field: a claim carries
                up to four modifiers and their order is part of the meaning, so
                the form holds the same four slots the claim does. */}
            <Box sx={{ display: 'flex', gap: 1 }}>
              {Array.from({ length: CPT_MODIFIER_SLOTS }, (_, slot) => (
                <Box key={slot} sx={{ width: 56 }}>
                  {/* Border only per box; the one sentence goes under the row,
                      where it has room. */}
                  <Controller
                    name={`modifier.${slot}` as const}
                    control={control}
                    render={({ field, fieldState }) => (
                      <CustomInput
                        name={field.name}
                        value={field.value ?? ''}
                        onChange={(event) => field.onChange(event.target.value)}
                        onBlur={field.onBlur}
                        placeholder=""
                        maxLength={CPT_MODIFIER_LENGTH}
                        autoComplete="off"
                        ariaLabel={`Modifier ${slot + 1}`}
                        hasError={Boolean(fieldState.error)}
                        bgWhite
                      />
                    )}
                  />
                </Box>
              ))}
            </Box>
            {modifierError && (
              <Typography sx={{ mt: 0.5, fontSize: 12, color: palette.negative.main }}>{modifierError}</Typography>
            )}
          </Box>

          <Box sx={{ mb: 2 }}>
            <CustomLabel label="Category" isRequired />
            <RHFSelect<AddCptCodeValues> enableDeselect={false}
              name="category"
              control={control}
              placeholder="Select"
              items={CPT_CATEGORY_OPTIONS}
              bgWhite
            />
          </Box>

          <Box sx={{ mb: 2 }}>
            <CustomLabel label="Description" isRequired />
            <RHFTextArea<AddCptCodeValues>
              name="description"
              control={control}
              placeholder="Enter Description..."
              minRow={4}
              maxRow={10}
              disableResize
            />
            {/* Live count rather than a silent truncation, so the limit is
                visible while typing instead of only on submit. */}
            <Typography
              sx={{
                mt: 0.5,
                fontSize: 12,
                textAlign: 'right',
                color: isDescriptionOverLimit ? palette.negative.main : palette.text.secondary,
              }}
            >
              {descriptionLength}/{CPT_DESCRIPTION_MAX_LENGTH}
            </Typography>
          </Box>

          <Box sx={{ mb: 2.5 }}>
            <SectionHeading label="Medication" />
            <Box sx={{ mb: 2 }}>
              <CustomLabel label="NDC Number" />
              <RHFInput<AddCptCodeValues>
                name="ndcNumber"
                control={control}
                placeholder="e.g. 57894-030-01"
                mask="ndc"
                autoComplete="off"
                bgWhite
              />
            </Box>
            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1.5 }}>
              <Box sx={{ flex: '1 1 140px', minWidth: 0 }}>
                <CustomLabel label="Quantity" />
                <RHFInput<AddCptCodeValues>
                  name="quantity"
                  isDecimal
                  control={control}
                  placeholder="e.g. 20"
                  autoComplete="off"
                  bgWhite
                />
              </Box>
              <Box sx={{ flex: '1 1 160px', minWidth: 0 }}>
                <CustomLabel label="Unit of Measure" />
                <RHFSelect<AddCptCodeValues>
                  name="unitOfMeasure"
                  control={control}
                  placeholder="Select"
                  items={UNIT_OF_MEASURE_OPTIONS}
                  bgWhite
                />
              </Box>
            </Box>
          </Box>

          <Box sx={{ mb: 2.5, display: 'flex', flexWrap: 'wrap', gap: 1.5 }}>
            <Box sx={{ flex: '1 1 140px', minWidth: 0 }}>
              <CustomLabel label="Base Units" />
              <RHFInput<AddCptCodeValues>
                name="baseUnits"
                isDecimal
                control={control}
                placeholder="Enter Base Units"
                autoComplete="off"
                bgWhite
              />
            </Box>
            <Box sx={{ flex: '1 1 140px', minWidth: 0 }}>
              <CustomLabel label="WRVU" />
              <RHFInput<AddCptCodeValues>
                name="workRvu"
                isDecimal
                control={control}
                placeholder="e.g. 3.98"
                autoComplete="off"
                bgWhite
              />
            </Box>
          </Box>

          <Box sx={{ mb: 1 }}>
            <SectionHeading
              label="Fee Schedule"
              action={
                <IconButton
                  aria-label="Add fee row"
                  size="small"
                  onClick={() => append({ ...EMPTY_FEE_ROW })}
                  sx={{
                    p: 0.25,
                    color: palette.primary.main,
                    border: `1px solid ${palette.primary.main}`,
                    borderRadius: '6px',
                  }}
                >
                  <AddIcon sx={{ fontSize: 18 }} />
                </IconButton>
              }
            />
            <Typography sx={{ fontSize: 12, color: palette.text.secondary, mt: 0.5 }}>
              The practice&apos;s own prices (what is billed). What each payer allows is set under Payer Allowed Amounts
              below.
            </Typography>

            {feeRows.map((row, index) => (
              <Box
                key={row.id}
                sx={{ display: 'flex', alignItems: 'flex-start', gap: 1, mb: 1.25 }}
              >
                <Box sx={{ flex: '1.6 1 0', minWidth: 0 }}>
                  {/* Labelled on the first row only: repeating the three
                      headings down the list is noise once the shape is read. */}
                  {index === 0 && <CustomLabel label="Effective Date" isRequired={feeRequired} />}
                  <RHFDatePicker<AddCptCodeValues>
                    name={`feeSchedule.${index}.effectiveDate` as const}
                    control={control}
                    bgWhite
                  />
                </Box>
                <Box sx={{ flex: '1 1 0', minWidth: 0 }}>
                  {index === 0 && <CustomLabel label="Professional Fee" isRequired={feeRequired} />}
                  <RHFInput<AddCptCodeValues>
                    name={`feeSchedule.${index}.professionalFee` as const}
                  isDecimal
                    control={control}
                    placeholder="0.00"
                    autoComplete="off"
                    ariaLabel={`Professional fee, row ${index + 1}`}
                    bgWhite
                  />
                </Box>
                <Box sx={{ flex: '1 1 0', minWidth: 0 }}>
                  {index === 0 && <CustomLabel label="Facility Fee" />}
                  <RHFInput<AddCptCodeValues>
                    name={`feeSchedule.${index}.facilityFee` as const}
                  isDecimal
                    control={control}
                    placeholder="None"
                    autoComplete="off"
                    ariaLabel={`Facility fee, row ${index + 1}`}
                    bgWhite
                  />
                </Box>
                <IconButton
                  aria-label={`Remove fee row ${index + 1}`}
                  // The last row stays: an empty fee schedule has no way back to
                  // a first row except this button, which would be gone with it.
                  disabled={feeRows.length === 1}
                  onClick={() => remove(index)}
                  sx={{
                    // Clears the label row so the icon lines up with the boxes.
                    mt: index === 0 ? 3.5 : 0.75,
                    p: 0.5,
                    flexShrink: 0,
                    color: palette.negative.main,
                  }}
                >
                  <DeleteOutlineIcon sx={{ fontSize: 18 }} />
                </IconButton>
              </Box>
            ))}

            <Typography sx={{ mt: 1.5, fontSize: 12, color: palette.text.secondary, lineHeight: 1.5 }}>
              A new price is a new dated row. The one it replaces stays, because a claim is
              priced by the date of service.
            </Typography>
          </Box>

          <Box sx={{ mt: 3 }}>
            <SectionHeading label="Payer Allowed Amounts" />
            <PayerRateRows control={control} setValue={setValue} />
          </Box>
        </Box>

        {shownError && (
          <Typography
            role="alert"
            sx={{
              flexShrink: 0,
              mb: 1.5,
              px: 1.5,
              py: 1,
              fontSize: 13,
              lineHeight: 1.5,
              borderRadius: '8px',
              color: palette.negative.main,
              backgroundColor: palette.negative['01'],
              border: `1px solid ${palette.negative['05']}`,
            }}
          >
            {shownError}
          </Typography>
        )}

        <Box
          sx={{
            display: 'flex',
            justifyContent: 'flex-end',
            gap: 1.5,
            flexShrink: 0,
            pt: 2,
            pb: 2,
            backgroundColor: palette.background.default,
            borderTop: `1px solid ${palette.divider}`,
          }}
        >
          <CustomButton variant="outline" onClick={closeAndReset} disabled={isSaving}>
            Cancel
          </CustomButton>
          <CustomButton type="submit" loading={isSaving}>
            {isEditing ? 'Save' : 'Add'}
          </CustomButton>
        </Box>
      </Box>
    </CustomDrawer>

  );
}
