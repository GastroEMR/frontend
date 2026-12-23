import { Box, Typography } from '@mui/material';
import dayjs from '../../../../lib/dayjs';
import {
  CheckboxGroupField,
  CustomCheckbox,
  CustomInput,
  CustomLabel,
  CustomRadio,
  CustomSelect,
  MacroTextArea,
  CustomButton,
  DatePickerField,
  TimePickerField,
} from '../../../../components/common';
import DateTimeField from '../../../../components/common/date-time-field/date-time-field';
import { palette } from '../../../../theme/palette';
import { fieldPlaceholder } from '../../data/spec-values';
import type { SpecField as Field, SpecOption } from '../../types';
import SelectWithOther from '../select-with-other';
import { CHECKS_COLUMN, helperSx } from '../styles';

export interface SpecFieldProps {
  field: Field;
  value: unknown;
  onChange: (value: unknown) => void;
  /** react-hook-form's own blur (touched state); every control reports it. */
  onBlur?: () => void;
  disabled?: boolean;
  /** Options for a `source` field (the instrument master), resolved by the sheet. */
  sourceOptions?: SpecOption[];
  /** The zod message for this answer (range, length), from the field's state. */
  error?: string;
  /** The patient's date of birth — the earliest a `past_only` date may be. */
  dob?: string | null;
}

const str = (v: unknown) => (v === undefined || v === null ? '' : String(v));

/** A field's label: the app's `CustomLabel` (one size and weight across every encounter form), its unit, the red mark when required. */
export function FieldLabel({ field }: { field: Field }) {
  if (field.label_hidden) return null;
  return <CustomLabel label={`${field.label}${field.unit ? ` (${field.unit})` : ''}`} isRequired={field.required} />;
}

function Hint({ field }: { field: Field }) {
  return field.hint ? <Typography sx={{ ...helperSx, mt: 0.5 }}>{field.hint}</Typography> : null;
}

/** One answer control, by the spec's `type`. Custom widgets are the sheet's business, not this file's. */
export default function SpecField(props: SpecFieldProps) {
  const control = <Control {...props} />;
  // Inputs and selects print their own message; every other control gets it underneath.
  const below = props.error && ['radio', 'check'].includes(props.field.type);
  if (!below && !(props.field.hint && props.field.type !== 'check')) return control;
  return (
    <Box>
      {control}
      {props.field.type !== 'check' && <Hint field={props.field} />}
      {below && <FieldError message={props.error!} />}
    </Box>
  );
}

export function FieldError({ message }: { message: string }) {
  return <Typography role="alert" sx={{ fontSize: 12, color: palette.negative.main, mt: 0.5 }}>{message}</Typography>;
}

function Control({ field, value, onChange, onBlur, disabled, sourceOptions, error, dob }: SpecFieldProps) {
  const options = field.source ? (sourceOptions ?? []) : (field.options ?? []);
  const placeholder = field.placeholder ?? fieldPlaceholder(field.label, field.type === 'select');
  // Every control carries its own name for assistive tech; the visible label above is not tied to it.
  const ariaLabel = field.label;
  // Pickers and lists report a pick as a blur too, so the field counts as touched.
  const pick = (next: unknown) => { onChange(next); onBlur?.(); };

  switch (field.type) {
    case 'text':
    case 'number':
      return (
        <Box>
          <FieldLabel field={field} />
          <CustomInput
            name={field.key} placeholder={placeholder} value={str(value)} isNumeric={field.type === 'number'}
            isDecimal={field.type === 'number'} maxLength={field.max_length} disableField={disabled} bgWhite
            hasError={Boolean(error)} errorMessage={error} onChange={(e) => onChange(e.target.value)} onBlur={onBlur} ariaLabel={ariaLabel}
          />
        </Box>
      );
    case 'textarea':
      return (
        <Box>
          <FieldLabel field={field} />
          <MacroTextArea disableResize
            name={field.key} placeholder={placeholder} value={str(value)} minRow={field.rows ?? 3} isDisabled={disabled} ariaLabel={ariaLabel}
            hasError={Boolean(error)} errorMessage={error} onChange={onChange} onBlur={onBlur}
          />
        </Box>
      );
    case 'select':
      return (
        <Box>
          <FieldLabel field={field} />
          {field.free_text ? (
            <SelectWithOther enableDeselect={!field.required}
              name={field.key} value={str(value)} items={options} other={field.other} placeholder="Select"
              typedPlaceholder={field.other ? `Specify other ${field.label.toLowerCase()}` : 'Or type another'}
              disabled={disabled} hasError={Boolean(error)} errorMessage={error} searchable ariaLabel={ariaLabel} commitTyped="change"
              onChange={(next) => { onChange(next); onBlur?.(); }}
            />
          ) : (
            <CustomSelect enableDeselect={!field.required}
              name={field.key} placeholder="Select" value={str(value)} items={options} isDisabled={disabled} hasError={Boolean(error)} errorMessage={error} bgWhite
              searchable={options.length > 8} onChange={(e) => pick(e.target.value)} ariaLabel={ariaLabel}
            />
          )}
        </Box>
      );
    case 'radio':
      return (
        <Box>
          <FieldLabel field={field} />
          <Box role="radiogroup" aria-label={field.label} sx={{ display: 'flex', alignItems: 'center', gap: 2, flexWrap: 'wrap', minHeight: 40 }}>
            {options.map((o) => (
              <CustomRadio key={o.value} name={field.key} value={o.value} label={o.label} size="sm" checked={str(value) === o.value} disabled={disabled} onChange={() => pick(o.value)} />
            ))}
          </Box>
        </Box>
      );
    case 'checks':
      return (
        <Box>
          <FieldLabel field={field} />
          <CheckboxGroupField
            value={Array.isArray(value) ? (value as string[]) : []} onChange={pick} disabled={disabled}
            aria-label={field.label} options={options.map((o) => ({ code: o.value, label: o.label }))} minColumn={CHECKS_COLUMN} errorMessage={error}
            flow={field.widget === 'readiness'}
          />
        </Box>
      );
    case 'check':
      return <CustomCheckbox label={field.label} size="sm" checked={Boolean(value)} disabled={disabled} onChange={pick} />;
    case 'date':
      return (
        <Box>
          <FieldLabel field={field} />
          <DatePickerField
            value={str(value) ? dayjs(str(value)) : null} disabled={disabled} bgWhite label={placeholder} hasError={Boolean(error)} errorMessage={error}
            disableFuture={field.past_only} minDate={field.past_only && dob ? dayjs(dob) : undefined}
            onChange={(d) => pick(d && d.isValid() ? d.format('YYYY-MM-DD') : '')}
          />
        </Box>
      );
    case 'time':
      return (
        <Box>
          <FieldLabel field={field} />
          <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1 }}>
            <Box sx={{ flex: 1 }}>
              <TimePickerField value={str(value)} disabled={disabled} hasError={Boolean(error)} errorMessage={error} onChange={pick} />
            </Box>
            {field.now_button && !disabled && (
              <CustomButton variant="outline" onClick={() => pick(dayjs().format('HH:mm'))}>Now</CustomButton>
            )}
          </Box>
        </Box>
      );
    case 'datetime':
      return (
        <Box>
          <FieldLabel field={field} />
          {/* An instant: stored as an ISO time with its zone, unlike `date` / `time`, which are wall-clock answers. */}
          <DateTimeField
            value={str(value) ? dayjs(str(value)) : null} disabled={disabled} label={placeholder} hasError={Boolean(error)} errorMessage={error}
            onChange={(d) => pick(d && d.isValid() ? d.toISOString() : '')}
          />
        </Box>
      );
    case 'lines':
      return (
        <Box>
          <FieldLabel field={field} />
          {/* A read-only order set: a list, two across when it is long; a drug line reads name first, range after. */}
          <Box component="ul" sx={{ m: 0, p: 0, listStyle: 'none', display: 'grid', gap: '6px 24px', gridTemplateColumns: { xs: '1fr', md: (field.items ?? []).length > 6 ? 'repeat(2, minmax(0, 1fr))' : '1fr' } }}>
            {(field.items ?? []).map((line) => {
              // "Fentanyl 25–250 mcg IV": the drug, then its range; a plain order line ("NPO per protocol") is one span.
              const drug = /^([A-Za-z][\w-]*)\s+(\d.*)$/.exec(line);
              return (
                <Box component="li" key={line} sx={{ display: 'flex', alignItems: 'baseline', gap: 1, fontSize: 14, lineHeight: 1.45, color: palette.text.primary }}>
                  <Box component="span" aria-hidden sx={{ flexShrink: 0, width: 5, height: 5, borderRadius: '50%', backgroundColor: palette.primary.main, transform: 'translateY(-2px)' }} />
                  {drug ? (
                    <span><Box component="span" sx={{ fontWeight: 600 }}>{drug[1]}</Box>{' '}<Box component="span" sx={{ color: palette.text.secondary, fontVariantNumeric: 'tabular-nums' }}>{drug[2]}</Box></span>
                  ) : <span>{line}</span>}
                </Box>
              );
            })}
          </Box>
        </Box>
      );
    default:
      return null;
  }
}
