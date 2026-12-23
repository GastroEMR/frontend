import { useEffect, type ReactNode } from 'react';
import { Box, Typography } from '@mui/material';
import { Controller, useWatch, type Control, type UseFormSetValue } from 'react-hook-form';
import { CustomLabel, RadioGroupField } from '../../../../components/common';
import { RHFInput, RHFSelect, RHFTextArea } from '../../../../components/common/rhf-wrappers';
import { palette } from '../../../../theme/palette';
import { ARRIVAL_MODES, DIRECTIVE_OUTCOMES, DISCHARGE_ARRANGEMENTS, YES_NO } from '../../constants/check-in';
import { needsDriver, withdrawnDirectives, type MissingAnswers } from '../../data/check-in-progress';
import type { CheckInValues } from '../../validation/check-in-schema';

interface PaneProps {
  control: Control<CheckInValues>;
  readOnly?: boolean;
  /** The answers a refused Next / Complete Check-In found missing, by field. */
  missing?: MissingAnswers;
}

/**
 * The design's question grid: two cards across (one on a phone), each a fact
 * about what happened at the desk with its two answers beneath it. The
 * directives chain is up to four.
 */
const QuestionGrid = ({ children }: { children: ReactNode }) => (
  <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'repeat(2, minmax(0, 1fr))' }, gap: 1.5 }}>
    {children}
  </Box>
);

/** One card of the grid (design `cin__q`): the question, then its answers inline. */
function Question({ control, name, question, options = YES_NO, readOnly, missing }: PaneProps & {
  name: 'has_directives' | 'directives_on_file' | 'directives_offered' | 'directives_outcome';
  question: string;
  options?: { code: string; label: string }[];
}) {
  return (
    <Box
      // The design's card: 10px 12px of padding, 10px between question and answers.
      sx={{
        display: 'flex', flexDirection: 'column', gap: 1.25, minWidth: 0,
        px: 1.5, py: 1.25, border: `1px solid ${palette.neutral['10']}`, borderRadius: '8px', backgroundColor: palette.solid.white,
      }}
    >
      {/* Every question on screen is required: a follow-up only appears once its answer is needed. */}
      <Typography sx={{ fontSize: 14, fontWeight: 500, color: palette.text.primary }}>
        {question}
        {!readOnly && <Box component="span" aria-hidden sx={{ color: palette.negative.main }}> *</Box>}
      </Typography>
      {/* Held to a short width so the two answers sit together, as inline options do. */}
      <Box sx={{ maxWidth: 200 }}>
        <Controller
          name={name}
          control={control}
          render={({ field }) => (
            <RadioGroupField aria-label={question} aria-required={!readOnly} options={options} value={field.value} onChange={field.onChange} disabled={readOnly} minColumn="5rem" />
          )}
        />
      </Box>
      {missing?.[name] && (
        <Typography role="alert" sx={{ fontSize: 12, color: palette.negative.main }}>{missing[name]}</Typography>
      )}
    </Box>
  );
}

/**
 * A progressive chain: Has? Yes → On file?; No → Offered?; Offered Yes → Outcome.
 * An answer the chain stops asking for is cleared, so a stale "on file" never
 * rides along under a "no".
 */
export function DirectivesPane({ setValue, ...props }: PaneProps & { setValue: UseFormSetValue<CheckInValues> }) {
  const values = useWatch({ control: props.control }) as CheckInValues;
  useEffect(() => {
    for (const [field, value] of Object.entries(withdrawnDirectives(values))) {
      setValue(field as keyof CheckInValues, value, { shouldDirty: true });
    }
  }, [values, setValue]);

  return (
    <QuestionGrid>
      <Question {...props} name="has_directives" question="Patient has advance directives" />
      {values.has_directives === 'yes' && (
        <Question {...props} name="directives_on_file" question="Does the patient have advance directives on file?" />
      )}
      {values.has_directives === 'no' && (
        <Question {...props} name="directives_offered" question="Advance directive information offered?" />
      )}
      {values.has_directives === 'no' && values.directives_offered === 'yes' && (
        <Question {...props} name="directives_outcome" question="Patient response" options={DIRECTIVE_OUTCOMES} />
      )}
    </QuestionGrid>
  );
}

const grid = { display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2 } as const;

/** How they came and how they leave; a sedated patient's escort is named. */
export function ArrivalPane({ control, readOnly, missing }: PaneProps) {
  const discharge = useWatch({ control, name: 'discharge_arrangement' });
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Box sx={grid}>
        <Box>
          <CustomLabel label="Arrival Mode" />
          <RHFSelect name="arrival_mode" control={control} items={ARRIVAL_MODES} placeholder="Select" isDisabled={readOnly} bgWhite enableDeselect={false} errorMessage={missing?.arrival_mode} />
        </Box>
        <Box>
          <CustomLabel label="Discharge Arrangement" />
          <RHFSelect name="discharge_arrangement" control={control} items={DISCHARGE_ARRANGEMENTS} placeholder="Select" isDisabled={readOnly} bgWhite enableDeselect={false} errorMessage={missing?.discharge_arrangement} />
        </Box>
      </Box>
      {needsDriver(discharge) && (
        <Box sx={grid}>
          <Box>
            <CustomLabel label="Driver Name" />
            <RHFInput name="driver_name" control={control} placeholder="Full name of driver" disableField={readOnly} errorMessage={missing?.driver_name} />
          </Box>
          <Box>
            <CustomLabel label="Driver Phone" />
            <RHFInput name="driver_phone" control={control} placeholder="(701) 555-0100" phone disableField={readOnly} errorMessage={missing?.driver_phone} />
          </Box>
        </Box>
      )}
    </Box>
  );
}

export function NotesPane({ control, readOnly }: PaneProps) {
  return (
    <Box>
      <CustomLabel label="Check-in Notes" />
      <RHFTextArea name="notes" control={control} placeholder="Anything the clinical team should see" minRow={6} maxRow={10} isDisabled={readOnly} />
    </Box>
  );
}
