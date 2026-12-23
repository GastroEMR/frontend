import { useState } from 'react';
import { Box, Typography } from '@mui/material';
import dayjs from '../dayjs';
import { Controller, useController, useFieldArray, useWatch, type Control, type Path } from 'react-hook-form';
import {
  CheckboxGroupField,
  CustomButton,
  CustomCheckbox,
  CustomInput,
  CustomLabel,
  CustomSelect,
  DatePickerField,
  MaterialSymbol,
  OptionGrid,
  RadioGroupField,
  type ChoiceOption,
} from '../../components/common';
import { RHFInput, RHFTextArea } from '../../components/common/rhf-wrappers';
import { formatDate, toIsoDate } from '../../lib/formatters';
import { palette } from '../../theme/palette';
import { compactButton, dividerSx, grid2Sx, grid3Sx, habitRowSx, squareIcon, TILE_PAD, tileSx } from './interview-styles';
import { INTERVIEW_OPTIONS } from './options';
import { OTHER_MAX, type HabitRow, type InterviewAnswers } from './schema';

/**
 * The sections of the Patient Interview Form, one component each.
 *
 * Three hosts render these — the portal (to fill), the chart's paper-entry
 * drawer (the desk fills) and the print view — so they live in `lib/`, where
 * both features may import from. `readOnly` is the print case: on paper every
 * question keeps its radio row and checkbox list, so the sheet reads like the
 * form it replaces; on screen single choices are dropdowns and ticks are tiles.
 */

export type SectionProps = {
  control: Control<InterviewAnswers>;
  /** The patient's date of birth, ISO — the earliest a "When:" may be. */
  born?: string;
  /** Grey out every control — the printed sheet. */
  readOnly?: boolean;
  /** Hide the add / remove affordances without greying the answers — the chart's view of a signed form. */
  inert?: boolean;
};

type OptionSection = Exclude<keyof typeof INTERVIEW_OPTIONS, '_comment'>;

/** The five-across option row of the paper form, that becomes 1-across on a phone. */
const OPTION_MIN = '11rem';

/** A question's heading inside a section card, with an optional hint under it. */
function SubHeading({ children, required }: { children: string; required?: boolean }) {
  return (
    <Typography sx={{ mb: 1.25, fontSize: 14, fontWeight: 600, color: palette.text.primary }}>
      {children}
      {required && <Box component="span" sx={{ ml: 0.5, color: palette.negative.main }}>*</Box>}
    </Typography>
  );
}

/** A hint line on its own — for a section whose card head is the question. */
function Hint({ children }: { children: string }) {
  return <Typography sx={{ mb: 1.25, fontSize: 12.5, color: palette.text.secondary }}>{children}</Typography>;
}

/** A hairline across the card between questions; nothing on paper. */
export function Divider({ readOnly }: { readOnly?: boolean }) {
  return readOnly ? null : <Box sx={dividerSx} />;
}

/** One checkbox in a bordered tile that tints once ticked. */
function CheckTile({
  label,
  checked,
  onChange,
  inline,
  plain,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  /** Hug the label — the "None" above a list — rather than fill a grid cell. */
  inline?: boolean;
  /** Just the checkbox, no border or tint when ticked — email, allergies, social history. */
  plain?: boolean;
}) {
  return (
    <Box sx={{ ...(plain ? TILE_PAD : tileSx(checked)), ...(inline && { display: 'inline-flex' }) }}>
      <CustomCheckbox label={label} checked={checked} onChange={onChange} />
    </Box>
  );
}

/** "None" (or a box beside it): a tile on screen, a plain box on paper. */
function NoneBox({
  checked,
  readOnly,
  plain,
  onChange,
  label = 'None',
}: {
  checked: boolean;
  readOnly?: boolean;
  plain?: boolean;
  onChange: (checked: boolean) => void;
  label?: string;
}) {
  return readOnly ? (
    <CustomCheckbox label={label} checked={checked} disabled onChange={onChange} />
  ) : (
    <CheckTile label={label} checked={checked} onChange={onChange} inline plain={plain} />
  );
}

/** Drug Use: None · Marijuana · Other. None clears the other two (and the rows); either clears None. Other opens the Type · Quantity · Frequency rows. */
function DrugChecks({ control, readOnly, onNone, onOther }: SectionProps & { onNone: () => void; onOther: (checked: boolean) => void }) {
  const none = useController({ control, name: 'social.drugs.none' }).field;
  const marijuana = useController({ control, name: 'social.drugs.marijuana' }).field;
  const other = useController({ control, name: 'social.drugs.other' }).field;
  const pick = (field: { onChange: (checked: boolean) => void }) => (checked: boolean) => {
    field.onChange(checked);
    if (checked) none.onChange(false);
  };
  return (
    <Box sx={{ display: 'flex', flexWrap: 'wrap', columnGap: 1 }}>
      <NoneBox
        checked={none.value}
        readOnly={readOnly}
        plain
        onChange={(checked) => {
          none.onChange(checked);
          if (!checked) return;
          marijuana.onChange(false);
          other.onChange(false);
          onNone();
        }}
      />
      <NoneBox label="Marijuana" checked={marijuana.value} readOnly={readOnly} plain onChange={pick(marijuana)} />
      <NoneBox
        label="Other"
        checked={other.value}
        readOnly={readOnly}
        plain
        onChange={(checked) => {
          pick(other)(checked);
          onOther(checked);
        }}
      />
    </Box>
  );
}

/** Any of N: tiles on screen, the option grid on paper. */
function CheckTiles({
  value,
  onChange,
  options,
  label,
  readOnly,
  minColumn = OPTION_MIN,
}: {
  value: string[];
  onChange: (codes: string[]) => void;
  options: readonly ChoiceOption[];
  label: string;
  readOnly?: boolean;
  minColumn?: string;
}) {
  if (readOnly) {
    return <CheckboxGroupField aria-label={label} value={value} onChange={onChange} options={options} disabled minColumn={minColumn} />;
  }
  return (
    <Box role="group" aria-label={label} sx={grid3Sx}>
      {options.map((option) => (
        <CheckTile
          key={option.code}
          label={option.label}
          checked={value.includes(option.code)}
          onChange={(checked) =>
            onChange(checked ? [...value, option.code] : value.filter((code) => code !== option.code))
          }
          plain
        />
      ))}
    </Box>
  );
}

/** A radio question — the consents, and every single choice on paper. */
function Choice({
  control,
  name,
  section,
  readOnly,
  label,
  minColumn = OPTION_MIN,
}: SectionProps & {
  name: Path<InterviewAnswers>;
  section: OptionSection;
  label: string;
  minColumn?: string;
}) {
  return (
    <Controller
      name={name}
      control={control}
      render={({ field, fieldState }) => (
        <RadioGroupField
          aria-label={label}
          value={String(field.value ?? '')}
          onChange={field.onChange}
          options={INTERVIEW_OPTIONS[section]}
          disabled={readOnly}
          errorMessage={fieldState.error?.message}
          minColumn={minColumn}
        />
      )}
    />
  );
}

/** A single choice as a dropdown on screen; the radio row on paper. */
function Dropdown(
  props: SectionProps & {
    name: Path<InterviewAnswers>;
    section: OptionSection;
    label: string;
    /** A required answer has no "None" row to un-pick it. */
    required?: boolean;
  },
) {
  const { control, name, section, label, readOnly, required } = props;
  if (readOnly) return <Choice {...props} />;
  return (
    <Controller
      name={name}
      control={control}
      render={({ field, fieldState }) => (
        // Full width and the inputs' 40px / 16px, so a dropdown and a text box
        // side by side (Social History) are the same size.
        <CustomSelect
          name={name}
          ariaLabel={label}
          placeholder="Select"
          value={String(field.value ?? '')}
          items={INTERVIEW_OPTIONS[section].map((option) => ({ value: option.code, label: option.label }))}
          onChange={(event) => field.onChange(event.target.value)}
          hasError={!!fieldState.error}
          errorMessage={fieldState.error?.message}
          enableDeselect={!required}
          height={40}
          bgWhite
        />
      )}
    />
  );
}

// --- 1. Patient information + email ------------------------------------------------

export function NotesSection({ control, readOnly }: SectionProps) {
  return (
    <Box>
      <CustomLabel label="Notes" />
      <RHFTextArea<InterviewAnswers>
        name="notes"
        control={control}
        placeholder="Anything you would like us to know before your visit"
        minRow={2}
        maxRow={5}
        isDisabled={readOnly}
        disableResize
      />
    </Box>
  );
}

/** What registration recorded about the patient — shown, not edited here. */
export function PatientFacts({ facts }: { facts: [label: string, value: string][] }) {
  return (
    <Box sx={grid2Sx}>
      {facts.map(([label, value]) => (
        <Box key={label}>
          <CustomLabel label={label} />
          <CustomInput name={label} value={value} onChange={() => undefined} placeholder="Not on file" disableField />
        </Box>
      ))}
    </Box>
  );
}

/** Which addresses we may write to — one or both — then the addresses. */
export function EmailSection({ control, readOnly }: SectionProps) {
  return (
    <Box sx={{ display: 'grid', gap: 2 }}>
      <Box>
        <Hint>Please check the email(s) you would like us to use for communications</Hint>
        <Controller
          name="preferred_email.kinds"
          control={control}
          render={({ field }) => (
            <CheckTiles label="Preferred email" value={field.value} onChange={field.onChange} options={INTERVIEW_OPTIONS.email_kind} readOnly={readOnly} />
          )}
        />
      </Box>
      <Box sx={grid2Sx}>
        {INTERVIEW_OPTIONS.email_kind.map((option) => (
          <Box key={option.code}>
            <CustomLabel label={`${option.label} email`} />
            <RHFInput<InterviewAnswers> name={`preferred_email.${option.code}` as Path<InterviewAnswers>} control={control} placeholder="name@example.com" isEmail disableField={readOnly} bgWhite />
          </Box>
        ))}
      </Box>
    </Box>
  );
}

// --- 2. Demographics ------------------------------------------------------------------

/** A single choice whose "Other" opens a line to say what. */
function ChoiceWithOther({
  otherName,
  ...props
}: SectionProps & {
  name: Path<InterviewAnswers>;
  otherName: Path<InterviewAnswers>;
  section: OptionSection;
  label: string;
}) {
  const value = useWatch({ control: props.control, name: props.name });
  return (
    <>
      <Dropdown {...props} />
      {value === 'other' && (
        <Box sx={{ mt: 1.5 }}>
          <CustomLabel label="Other" />
          <RHFInput<InterviewAnswers>
            name={otherName}
            control={props.control}
            placeholder="Please specify"
            disableField={props.readOnly}
            bgWhite
          />
        </Box>
      )}
    </>
  );
}

export function DemographicsSection({ control, readOnly }: SectionProps) {
  return (
    <Box sx={readOnly ? { display: 'grid', gap: 3 } : grid2Sx}>
      <Box>
        <SubHeading>Race</SubHeading>
        <ChoiceWithOther control={control} name="demographics.race" otherName="demographics.race_other" section="race" label="Race" readOnly={readOnly} />
      </Box>
      <Box>
        <SubHeading>Ethnicity</SubHeading>
        <Dropdown control={control} name="demographics.ethnicity" section="ethnicity" label="Ethnicity" readOnly={readOnly} />
      </Box>
      <Box>
        <SubHeading>Sex</SubHeading>
        <ChoiceWithOther control={control} name="demographics.birth_sex" otherName="demographics.birth_sex_other" section="birth_sex" label="Sex" readOnly={readOnly} />
      </Box>
      <Box>
        <SubHeading>Gender Identity</SubHeading>
        <ChoiceWithOther control={control} name="demographics.gender_identity" otherName="demographics.gender_identity_other" section="gender_identity" label="Gender identity" readOnly={readOnly} />
      </Box>
      <Box>
        <SubHeading>Preferred Language</SubHeading>
        <Dropdown control={control} name="demographics.preferred_language" section="preferred_language" label="Preferred language" readOnly={readOnly} />
      </Box>
    </Box>
  );
}

// --- 3. Allergies -----------------------------------------------------------------------

export function AllergiesSection({ control, readOnly, inert }: SectionProps) {
  return (
    <Box>
      <Hint>Tick any that apply, or add each allergy under Other.</Hint>
      <Controller
        name="allergies.codes"
        control={control}
        render={({ field }) => (
          <CheckTiles label="Allergies" value={field.value} onChange={field.onChange} options={INTERVIEW_OPTIONS.allergies} readOnly={readOnly} minColumn="16rem" />
        )}
      />
      <OtherLines control={control} name="allergies.other" count={3} readOnly={readOnly} inert={inert} />
    </Box>
  );
}

type ChecklistName = 'immunizations' | 'studies' | 'conditions' | 'procedures';

/**
 * The "Other: ____" lines under a section. On paper, the sheet's blank lines
 * (`count`) or every line written, whichever is more; on screen they start
 * closed behind "+ Other" and the patient adds as many as they need, up to
 * `OTHER_MAX`.
 */
function OtherLines({
  control,
  name,
  count,
  readOnly,
  inert,
}: SectionProps & { name: `${'allergies' | ChecklistName}.other`; count: number }) {
  const written = useWatch({ control, name }).length;
  if (count === 0) return null;
  if (readOnly) {
    return (
      <Box sx={{ mt: 1.5, display: 'grid', gap: 1.5, gridTemplateColumns: `repeat(auto-fit, minmax(min(${OPTION_MIN}, 100%), 1fr))` }}>
        {Array.from({ length: Math.max(count, written) }, (_, index) => (
          <Box key={index}>
            <CustomLabel label="Other" />
            <RHFInput<InterviewAnswers> name={`${name}.${index}` as const} control={control} placeholder="" disableField bgWhite />
          </Box>
        ))}
      </Box>
    );
  }
  return (
    <Controller
      name={name}
      control={control}
      render={({ field }) => <OtherRows lines={field.value} onChange={field.onChange} inert={inert} />}
    />
  );
}

function OtherRows({
  lines,
  onChange,
  inert,
}: {
  lines: string[];
  onChange: (lines: string[]) => void;
  inert?: boolean;
}) {
  // Open as many rows as reach the last filled line; the blanks the paper
  // pads with stay closed.
  const [shown, setShown] = useState(() => lines.reduce((last, line, index) => (line ? index + 1 : last), 0));
  const rows = Array.from({ length: shown }, (_, index) => lines[index] ?? '');
  const setLine = (index: number, text: string) => onChange(rows.map((line, at) => (at === index ? text : line)));
  const addAfter = (index: number) => {
    onChange([...rows.slice(0, index + 1), '', ...rows.slice(index + 1)]);
    setShown(shown + 1);
  };
  const remove = (index: number) => {
    onChange(rows.filter((_, at) => at !== index));
    setShown(shown - 1);
  };
  const canAdd = !inert && shown < OTHER_MAX;

  if (shown === 0) {
    return canAdd ? (
      <Box sx={{ mt: 1.25 }}>
        <CustomButton variant="outline" size="sm" sx={compactButton} icon={<MaterialSymbol name="add" size={16} />} onClick={() => addAfter(-1)}>
          Other
        </CustomButton>
      </Box>
    ) : null;
  }
  return (
    <Box sx={{ mt: 1.25, display: 'grid', gap: 0.75 }}>
      <Typography sx={{ fontSize: 12.5, fontWeight: 600, color: palette.text.secondary }}>Other</Typography>
      {rows.map((line, index) => (
        <Box key={index} sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <CustomInput
              name={`other-${index}`}
              ariaLabel={`Other ${index + 1}`}
              value={line}
              onChange={(event) => setLine(index, event.target.value)}
              placeholder="Please specify"
              bgWhite
            />
          </Box>
          {canAdd && (
            <CustomButton variant="outline" size="sm" sx={squareIcon} aria-label="Add another" tooltip="Add another" icon={<MaterialSymbol name="add" size={16} />} onClick={() => addAfter(index)} />
          )}
          {!inert && (
            <CustomButton variant="outline-danger" size="sm" sx={squareIcon} aria-label={`Delete other ${index + 1}`} tooltip="Delete" icon={<MaterialSymbol name="delete" size={16} />} onClick={() => remove(index)} />
          )}
        </Box>
      ))}
      {shown >= OTHER_MAX && (
        <Typography sx={{ fontSize: 12.5, color: palette.text.secondary }}>Up to {OTHER_MAX} entries.</Typography>
      )}
    </Box>
  );
}

// --- 4–7. None / ☐ + When / Other ----------------------------------------------------

/**
 * Immunizations, studies, conditions, procedures: "None", then a box per
 * item that reveals a "When:" line once ticked, then the Other lines.
 * Ticking None clears the items — the two cannot both be true.
 */
export function ChecklistSection({
  control,
  readOnly,
  inert,
  born,
  name,
  otherCount,
}: SectionProps & { name: ChecklistName; otherCount: number }) {
  const options = INTERVIEW_OPTIONS[name];
  return (
    <Box>
      {!readOnly && (
        <Hint>
          {name === 'conditions'
            ? 'Tick each condition you have now or had before, and add when.'
            : 'Tick each one you have had and add when.'}
        </Hint>
      )}
      <Controller
        name={name}
        control={control}
        render={({ field, fieldState }) => {
          const value = field.value;
          const picked = new Map(value.items.map((item) => [item.code, item.when]));
          // Errors sit at `items.N.when` (RHF types the parent's as flat); the
          // grid is by option, so look up by index.
          const itemErrors = (fieldState.error as { items?: { when?: { message?: string } }[] } | undefined)?.items;
          const whenError = (code: string) =>
            itemErrors?.[value.items.findIndex((item) => item.code === code)]?.when?.message;
          const setNone = (none: boolean) => field.onChange({ ...value, none, items: none ? [] : value.items });
          const toggle = (code: string, checked: boolean) =>
            field.onChange({
              ...value,
              none: false,
              items: checked
                ? [...value.items, { code, when: '' }]
                : value.items.filter((item) => item.code !== code),
            });
          const setWhen = (code: string, when: string) =>
            field.onChange({
              ...value,
              items: value.items.map((item) => (item.code === code ? { ...item, when } : item)),
            });

          if (readOnly) {
            // On paper the date is just read, so it is text beside the label.
            return (
              <Box>
                <Box sx={{ mb: 1.25 }}>
                  <NoneBox checked={value.none} readOnly onChange={setNone} />
                </Box>
                <OptionGrid columns={3}>
                  {options.map((option) => {
                    const when = picked.get(option.code);
                    return (
                      <Box key={option.code} sx={{ py: 0.25 }}>
                        <CustomCheckbox
                          label={when ? `${option.label} — ${formatDate(when)}` : option.label}
                          checked={picked.has(option.code)}
                          disabled
                        />
                      </Box>
                    );
                  })}
                </OptionGrid>
              </Box>
            );
          }
          return (
            <Box>
              <Box sx={{ mb: 1 }}>
                <NoneBox checked={value.none} onChange={setNone} />
              </Box>
              <Box sx={grid3Sx}>
                {options.map((option) => {
                  const checked = picked.has(option.code);
                  return (
                    // A tile per item, tinted once ticked, with its date beneath.
                    <Box key={option.code} sx={{ ...tileSx(checked), px: 0, py: 0 }}>
                      <Box sx={TILE_PAD}>
                        <CustomCheckbox
                          label={option.label}
                          checked={checked}
                          onChange={(next) => toggle(option.code, next)}
                        />
                      </Box>
                      {checked && (
                        // Indented to line up with the label (tile padding + box + gap).
                        <Box sx={{ pr: 1.25, pb: 1, pl: 4.25, display: 'flex', alignItems: 'center', gap: 1 }}>
                          <Typography sx={{ fontSize: 12, fontWeight: 600, color: palette.text.secondary, flexShrink: 0 }}>
                            When
                          </Typography>
                          <Box sx={{ flex: 1, minWidth: 0 }}>
                            <DatePickerField
                              name={`${name}-${option.code}-when`}
                              value={picked.get(option.code) ? dayjs(picked.get(option.code)) : null}
                              onChange={(next) => setWhen(option.code, toIsoDate(next))}
                              disableFuture
                              minDate={born ? dayjs(born) : undefined}
                              fontSize="13px"
                              hasError={!!whenError(option.code)}
                              errorMessage={whenError(option.code)}
                            />
                          </Box>
                        </Box>
                      )}
                    </Box>
                  );
                })}
              </Box>
            </Box>
          );
        }}
      />
      <OtherLines control={control} name={`${name}.other`} count={otherCount} readOnly={readOnly} inert={inert} />
    </Box>
  );
}

// --- 8. Social history -------------------------------------------------------------------

const MAX_HABIT_ROWS = 5;

type HabitColumn = {
  key: keyof HabitRow;
  label: string;
  /** The placeholder: an example to type, or what to pick. */
  hint: string;
  /** A dropdown instead of a text box; the row stores the chosen label as its text. */
  options?: string[];
};

/** Each habit's columns. */
const HABIT_COLUMNS: Record<'social.alcohol' | 'social.drugs' | 'social.exercise', HabitColumn[]> = {
  'social.alcohol': [
    { key: 'type', label: 'Type', hint: 'Select', options: ['Beer', 'Wine', 'Liquor', 'Other'] },
    { key: 'quantity', label: 'Quantity', hint: 'Select', options: ['1 to 2', '2 to 4', '4 or more'] },
    { key: 'frequency', label: 'Frequency', hint: 'Select', options: ['Occasional', 'Weekly', 'Daily'] },
  ],
  'social.drugs': [
    { key: 'type', label: 'Type', hint: 'e.g. Cannabis' },
    { key: 'quantity', label: 'Quantity', hint: 'e.g. 1 joint' },
    { key: 'frequency', label: 'Frequency', hint: 'e.g. Per month' },
  ],
  'social.exercise': [
    { key: 'type', label: 'Type', hint: 'e.g. Walking' },
    { key: 'length', label: 'Length', hint: 'e.g. 30 minutes' },
    { key: 'frequency', label: 'Frequency', hint: 'e.g. 3 times a week' },
  ],
};

/** Each habit's rows: alcohol Type · Quantity · Frequency (dropdowns), drugs Type · Quantity · Frequency, exercise Type · Length · Frequency. */
function HabitRows({
  control,
  readOnly,
  inert,
  name,
  title,
}: SectionProps & { name: 'social.alcohol' | 'social.drugs' | 'social.exercise'; title: string }) {
  const { fields, append, remove } = useFieldArray({ control, name: `${name}.rows` });
  const noneTicked = useWatch({ control, name: `${name}.none` });
  const drugOther = useWatch({ control, name: 'social.drugs.other' });
  // Drugs: rows only while Other is ticked. Alcohol / exercise: unless None.
  const none = name === 'social.drugs' ? !drugOther : noneTicked;
  const rows = useWatch({ control, name: `${name}.rows` });
  const editable = !readOnly && !inert;
  const columns = HABIT_COLUMNS[name];
  const rowSx = {
    ...habitRowSx,
    gridTemplateColumns: { ...habitRowSx.gridTemplateColumns, sm: `repeat(${columns.length}, minmax(0, 1fr)) auto` },
    ...(readOnly && { backgroundColor: 'transparent' }),
  };

  return (
    <Box>
      <SubHeading>{title}</SubHeading>
      {name === 'social.drugs' ? (
        <DrugChecks
          control={control}
          readOnly={readOnly}
          onNone={() => remove()}
          onOther={(checked) => {
            if (!checked) remove();
            else if (fields.length === 0) append({ type: '', type_other: '', quantity: '', number: '', length: '', frequency: '' });
          }}
        />
      ) : (
        <Controller
          name={`${name}.none`}
          control={control}
          render={({ field }) => (
            <NoneBox
              checked={field.value}
              readOnly={readOnly}
              plain
              onChange={(checked) => {
                field.onChange(checked);
                if (checked) remove();
              }}
            />
          )}
        />
      )}
      {!none && (
        <Box sx={{ mt: 1, display: 'grid', gap: 1 }}>
          {fields.map((row, index) => (
            <Box key={row.id} sx={rowSx}>
              {columns.map(({ key, label, hint, options }) => (
                <Box key={key}>
                  <CustomLabel label={label} />
                  {options && !readOnly ? (
                    <Controller
                      name={`${name}.rows.${index}.${key}` as const}
                      control={control}
                      render={({ field }) => (
                        <CustomSelect
                          name={field.name}
                          ariaLabel={`${title} ${label.toLowerCase()}, row ${index + 1}`}
                          placeholder="Select"
                          value={field.value}
                          items={options.map((option) => ({ value: option, label: option }))}
                          onChange={(event) => field.onChange(event.target.value)}
                          height={40}
                          bgWhite
                        />
                      )}
                    />
                  ) : (
                    <RHFInput<InterviewAnswers>
                      name={`${name}.rows.${index}.${key}` as const}
                      control={control}
                      // Blank on paper: a printed hint reads as an answer.
                      placeholder={readOnly ? '' : hint}
                      disableField={readOnly}
                      bgWhite
                    />
                  )}
                </Box>
              ))}
              {editable && (
                // The same delete as an Other line, centred on the inputs
                // ((39px input − 28px button) / 2 above the row's bottom);
                // on a phone, last in the row at the right.
                <Box sx={{ gridColumn: { xs: '1 / -1', sm: 'auto' }, justifySelf: { xs: 'end', sm: 'auto' }, mb: { sm: '5.5px' }, order: { xs: 1, sm: 0 } }}>
                  <CustomButton
                    variant="outline-danger"
                    size="sm"
                    sx={squareIcon}
                    aria-label={`Remove row ${index + 1}`}
                    tooltip="Remove row"
                    icon={<MaterialSymbol name="delete" size={16} />}
                    onClick={() => remove(index)}
                  />
                </Box>
              )}
              {/* Alcohol "Other": what it is, on its own line under the row. */}
              {name === 'social.alcohol' && rows?.[index]?.type === 'Other' && (
                <Box sx={{ gridColumn: '1 / -1' }}>
                  <CustomLabel label="Other" />
                  <RHFInput<InterviewAnswers>
                    name={`${name}.rows.${index}.type_other` as const}
                    control={control}
                    placeholder={readOnly ? '' : 'Please specify'}
                    disableField={readOnly}
                    bgWhite
                  />
                </Box>
              )}
            </Box>
          ))}
          {editable && (
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
              {fields.length < MAX_HABIT_ROWS ? (
                <CustomButton
                  variant="outline"
                  size="sm"
                  sx={compactButton}
                  icon={<MaterialSymbol name="add" size={16} />}
                  onClick={() => append({ type: '', type_other: '', quantity: '', number: '', length: '', frequency: '' })}
                >
                  Add row
                </CustomButton>
              ) : (
                <Typography sx={{ fontSize: 12.5, color: palette.text.secondary }}>Up to {MAX_HABIT_ROWS} rows.</Typography>
              )}
            </Box>
          )}
        </Box>
      )}
    </Box>
  );
}

export function SocialHistorySection({ control, readOnly, inert }: SectionProps) {
  const noCaffeine = useWatch({ control, name: 'social.caffeine.none' });
  return (
    <Box sx={{ display: 'grid', gap: 3 }}>
      <Box sx={grid2Sx}>
        <Box>
          <CustomLabel label="Occupation" />
          <RHFInput<InterviewAnswers> name="social.occupation" control={control} placeholder={readOnly ? '' : 'Enter Occupation'} disableField={readOnly} bgWhite />
        </Box>
        <Box>
          <CustomLabel label="Number of Children" />
          <RHFInput<InterviewAnswers> name="social.children" control={control} placeholder={readOnly ? '' : 'Enter Number of Children'} disableField={readOnly} bgWhite />
        </Box>
      </Box>
      <Box sx={readOnly ? { display: 'grid', gap: 3 } : grid2Sx}>
        <Box>
          <SubHeading>Marital Status</SubHeading>
          <ChoiceWithOther control={control} name="demographics.marital_status" otherName="demographics.marital_status_other" section="marital_status" label="Marital status" readOnly={readOnly} />
        </Box>
        <Box>
          <SubHeading>Tobacco — Smoking Status</SubHeading>
          <ChoiceWithOther control={control} name="social.smoking" otherName="social.smoking_other" section="smoking" label="Smoking status" readOnly={readOnly} />
        </Box>
      </Box>
      <Divider readOnly={readOnly} />
      <HabitRows control={control} readOnly={readOnly} inert={inert} name="social.alcohol" title="Alcohol" />
      <Divider readOnly={readOnly} />
      <Box>
        <SubHeading>Caffeine</SubHeading>
        <Controller
          name="social.caffeine.none"
          control={control}
          render={({ field }) => <NoneBox checked={field.value} readOnly={readOnly} plain onChange={field.onChange} />}
        />
        {!noCaffeine && (
          <Box sx={{ mt: 1.5, maxWidth: 480 }}>
            <CustomLabel label="Intake" />
            <RHFInput<InterviewAnswers> name="social.caffeine.intake" control={control} placeholder="e.g. two coffees a day" disableField={readOnly} bgWhite />
          </Box>
        )}
      </Box>
      <Divider readOnly={readOnly} />
      <HabitRows control={control} readOnly={readOnly} inert={inert} name="social.drugs" title="Drug Use" />
      <Divider readOnly={readOnly} />
      <HabitRows control={control} readOnly={readOnly} inert={inert} name="social.exercise" title="Exercise" />
    </Box>
  );
}

// --- 9. Consents + reviewed with ------------------------------------------------------------

export function ConsentsSection({ control, readOnly }: SectionProps) {
  return (
    <Box sx={{ display: 'grid', gap: 3 }}>
      <Box>
        <SubHeading required>Consent to Import Medication History</SubHeading>
        <Typography sx={{ mb: 1.25, fontSize: 13.5, color: palette.text.primary }}>
          I consent to obtaining a history of my medications purchased at pharmacies.
        </Typography>
        <Choice control={control} name="consents.medication_history" section="consent" label="Consent to import medication history" readOnly={readOnly} minColumn="6rem" />
      </Box>
      <Box>
        <SubHeading required>Consent to Share Data</SubHeading>
        <Typography sx={{ mb: 1.25, fontSize: 13.5, color: palette.text.primary }}>
          I consent to having my medical and demographic information shared with other health care entities.
        </Typography>
        <Choice control={control} name="consents.share_data" section="consent" label="Consent to share data" readOnly={readOnly} minColumn="6rem" />
      </Box>
      {/* Half the card, like a dropdown in the two-column sections. */}
      <Box sx={readOnly ? undefined : { maxWidth: { sm: '50%' } }}>
        <SubHeading required>Reviewed with</SubHeading>
        <Dropdown control={control} name="reviewed_with" section="reviewed_with" label="Reviewed with" readOnly={readOnly} required />
      </Box>
    </Box>
  );
}
