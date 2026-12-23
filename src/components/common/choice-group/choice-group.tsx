import { Box, Typography } from '@mui/material';
import { palette } from '../../../theme/palette';
import { CustomCheckbox } from '../custom-checkbox/custom-checkbox';
import { CustomRadio } from '../custom-radio/custom-radio';

export interface ChoiceOption {
  code: string;
  label: string;
}

interface Common {
  options: readonly ChoiceOption[];
  disabled?: boolean;
  errorMessage?: string;
  /** Accessible name for the group. */
  'aria-label'?: string;
  /** Narrowest a column may be; the grid fits as many as the width allows. */
  minColumn?: string;
  /** Options flow left to right and a whole option moves to the next line; a label never wraps inside itself (KAN-2015). */
  flow?: boolean;
}

/**
 * The option grid both pickers share: as many columns as fit, one on a phone.
 *
 * `auto-fit` with `minmax(min(<min>, 100%), 1fr)` — the paper form's rows of
 * five become 3-, 2- then 1-across on their own; no breakpoint code per
 * section, and a label longer than the column wraps inside it rather than
 * widening it.
 */
function OptionGrid({
  children,
  minColumn = '11rem',
  columns,
  flow,
}: {
  children: React.ReactNode;
  minColumn?: string;
  /** A fixed count from `md` up (two on a tablet, one on a phone) instead of "as many as fit". */
  columns?: number;
  flow?: boolean;
}) {
  if (flow) {
    return <Box sx={{ display: 'flex', flexWrap: 'wrap', columnGap: 2.5, rowGap: 1, '& > *': { whiteSpace: 'nowrap' } }}>{children}</Box>;
  }
  return (
    <Box
      sx={{
        display: 'grid',
        gridTemplateColumns: columns
          ? { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))', md: `repeat(${columns}, minmax(0, 1fr))` }
          : `repeat(auto-fit, minmax(min(${minColumn}, 100%), 1fr))`,
        columnGap: 1.5,
        rowGap: 1,
      }}
    >
      {children}
    </Box>
  );
}

/**
 * A group with an error outlines its (unanswered) controls in red as well as
 * saying so beneath — the message alone is easy to miss in a five-across row.
 * The rule sits on the wrapper so it lifts the moment the error does.
 */
const erroredGroupSx = (errored: boolean) =>
  errored
    ? { '& [role="radio"][aria-checked="false"], & [role="checkbox"][aria-checked="false"]': { borderColor: palette.negative.main } }
    : undefined;

function GroupError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <Typography role="alert" sx={{ mt: 0.75, fontSize: 12, color: palette.negative.main }}>
      {message}
    </Typography>
  );
}

/** One of N. `value` is the chosen code, `''` when none. */
export function RadioGroupField({
  value,
  onChange,
  options,
  disabled,
  errorMessage,
  minColumn,
  'aria-label': ariaLabel,
}: Common & { value: string; onChange: (code: string) => void }) {
  return (
    <Box role="radiogroup" aria-label={ariaLabel} sx={erroredGroupSx(!!errorMessage)}>
      <OptionGrid minColumn={minColumn}>
        {options.map((option) => (
          <CustomRadio
            key={option.code}
            label={option.label}
            value={option.code}
            checked={value === option.code}
            disabled={disabled}
            onChange={() => onChange(option.code)}
          />
        ))}
      </OptionGrid>
      <GroupError message={errorMessage} />
    </Box>
  );
}

/** Any of N. `value` is the chosen codes. */
export function CheckboxGroupField({
  value,
  onChange,
  options,
  disabled,
  errorMessage,
  minColumn,
  flow,
  'aria-label': ariaLabel,
}: Common & { value: string[]; onChange: (codes: string[]) => void }) {
  const toggle = (code: string, checked: boolean) =>
    onChange(checked ? [...value, code] : value.filter((item) => item !== code));

  return (
    <Box role="group" aria-label={ariaLabel} sx={erroredGroupSx(!!errorMessage)}>
      <OptionGrid minColumn={minColumn} flow={flow}>
        {options.map((option) => (
          <CustomCheckbox
            key={option.code}
            label={option.label}
            checked={value.includes(option.code)}
            disabled={disabled}
            onChange={(checked) => toggle(option.code, checked)}
          />
        ))}
      </OptionGrid>
      <GroupError message={errorMessage} />
    </Box>
  );
}

export { OptionGrid };
