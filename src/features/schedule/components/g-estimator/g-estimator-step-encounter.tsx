import type { ReactNode } from 'react';
import { Box, IconButton, Tooltip, Typography } from '@mui/material';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import { Controller, useFieldArray, useFormState, useWatch, type Control, type UseFormSetValue } from 'react-hook-form';
import {
  CustomAutoComplete,
  CustomCheckbox,
  CustomInput,
  CustomLabel,
  CustomRadio,
  CustomSelect,
} from '../../../../components/common';
import { RHFDatePicker, RHFInput, RHFSelect } from '../../../../components/common/rhf-wrappers';
import { formatDate } from '../../../../lib/formatters';
import type { GEstimate } from '../../../../sdk/schemas';
import { palette } from '../../../../theme/palette';
import {
  ELIGIBILITY_SERVICES,
  NETWORK_OPTIONS,
  PLACE_OF_SERVICE_OPTIONS,
  PROVIDER_ROLE_OPTIONS,
  RELATIONSHIP,
} from '../../constants/g-estimator';
import { useProviderOptions } from '../../data/use-schedule-options';
import { useCodeSearch } from '../../hooks/use-g-estimator';
import { emptyLine, modifierSlots, placeFor, showModifiers, type GEstimatorValues } from './g-estimator-schema';
import {
  fieldGridSx,
  infoLabelSx,
  infoValueSx,
  linkButtonSx,
  modifierBoxesSx,
  removeLineSx,
  procedureRowSx,
  sectionSx,
  sectionTitleSx,
} from './g-estimator-styles';

const DASH = '—';
const NONE = { value: '', label: 'None' };

export function Field({ label, required, children }: { label: string; required?: boolean; children: ReactNode }) {
  return (
    <Box>
      <CustomLabel label={label} isRequired={required} />
      {children}
    </Box>
  );
}

export function Info({ label, value }: { label: string; value: ReactNode }) {
  return (
    <Box sx={{ display: 'flex', gap: 1, minWidth: 0 }}>
      <Typography sx={{ ...infoLabelSx, minWidth: 110, flexShrink: 0 }}>{label}</Typography>
      {/* One line, cut with an ellipsis; the full value on hover. */}
      <Typography noWrap title={typeof value === 'string' ? value : undefined} sx={{ ...infoValueSx, minWidth: 0 }}>
        {value || DASH}
      </Typography>
    </Box>
  );
}


const COVERAGE: Record<string, string> = { PRIMARY: 'Primary', SECONDARY: 'Secondary', TERTIARY: 'Tertiary' };

/**
 * The PATIENT and INSURANCE boxes, read off the chart. The dropdown picks which
 * of the patient's policies the estimate is for (primary by default).
 */
export function EstimateHeader({ estimate, control }: { estimate: GEstimate; control: Control<GEstimatorValues> }) {
  const picked = useWatch({ control, name: 'patient_insurance' });
  const policy = estimate.policies.find((p) => p.uuid === picked) ?? null;
  const options = estimate.policies.map((p) => ({
    value: p.uuid,
    label: `${COVERAGE[p.coverage_order] ?? p.coverage_order} — ${p.payer_name}`,
  }));
  const plan = policy?.effective_start || policy?.effective_end
    ? `${formatDate(policy.effective_start) || DASH} - ${formatDate(policy.effective_end) || DASH}`
    : '';
  return (
    <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' }, gap: 2 }}>
      <Box sx={sectionSx}>
        <Typography sx={sectionTitleSx}>Patient</Typography>
        <Info label="Name" value={estimate.patient.name} />
        <Info label="Group Number" value={policy?.group_number} />
        <Info label="Plan" value={plan} />
        <Info label="Subscriber ID" value={policy?.member_id} />
        <Info label="Birthdate" value={formatDate(estimate.patient.dob)} />
        <Info label="Relationship" value={policy ? RELATIONSHIP[policy.relationship_to_insured] : ''} />
      </Box>
      <Box sx={sectionSx}>
        <Typography sx={sectionTitleSx}>Insurance</Typography>
        {options.length > 0 && (
          <RHFSelect name="patient_insurance" control={control} placeholder="Select" items={options} ariaLabel="Insurance" />
        )}
        {policy ? (
          <>
            <Info label="Payer" value={policy.payer_name} />
            <Info label="Payer ID" value={policy.payer_id} />
            <Info label="Plan Type" value={policy.insurance_type} />
          </>
        ) : (
          <Typography sx={infoValueSx}>{options.length ? 'Select an insurance.' : 'No insurance on file for this patient.'}</Typography>
        )}
      </Box>
    </Box>
  );
}

/** Diagnosis Code: an active ICD-10 code from the master, searched by code or description; the code is stored. */
function DiagnosisCodeField({ control }: { control: Control<GEstimatorValues> }) {
  const icd = useCodeSearch('ICD');
  return (
    <Controller
      name="diagnosis_code"
      control={control}
      render={({ field, fieldState }) => (
        <CustomAutoComplete
          ariaLabel="Diagnosis Code"
          placeholder="Select"
          noOptionsText="No diagnosis codes match"
          options={icd.options.map((o) => ({ ...o, key: o.chip }))}
          loading={icd.loading}
          onLoadMore={icd.loadMore}
          value={field.value}
          initialOption={field.value ? { key: field.value, value: field.value, chip: field.value } : null}
          onInputChange={icd.setQuery}
          onChange={(key) => field.onChange(key ?? '')}
          hasError={!!fieldState.error}
          errorMessage={fieldState.error?.message}
        />
      )}
    />
  );
}

function ProcedureCodeCell({ control, index, setValue }: {
  control: Control<GEstimatorValues>;
  index: number;
  setValue: UseFormSetValue<GEstimatorValues>;
}) {
  const cpt = useCodeSearch('CPT');
  const placeOfService = useWatch({ control, name: 'place_of_service' });
  const procedures = useWatch({ control, name: 'procedures' });
  return (
    <Controller
      name={`procedures.${index}.procedure`}
      control={control}
      render={({ field, fieldState, formState }) => {
        const line = formState.defaultValues?.procedures?.[index];
        return (
          <CustomAutoComplete
            ariaLabel={`Procedure Code ${index + 1}`}
            placeholder="Select"
            noOptionsText="No procedures match"
            // A code another row already holds leaves this row's list.
            options={cpt.options.filter((o) => o.key === field.value || !procedures?.some((p) => p.procedure === o.key))}
            loading={cpt.loading}
            onLoadMore={cpt.loadMore}
            value={field.value}
            initialOption={line?.procedure ? { key: line.procedure, value: `${line.code} — ${line.description}`, chip: line.code } : null}
            onInputChange={cpt.setQuery}
            onChange={(key) => {
              field.onChange(key);
              const picked = cpt.options.find((o) => o.key === key);
              setValue(`procedures.${index}.code`, picked?.chip ?? '');
              setValue(`procedures.${index}.description`, picked?.description ?? '');
              // The code's own modifiers, as a starting point — staff can clear or change them.
              setValue(`procedures.${index}.modifier`, showModifiers(picked?.modifier));
              // A new code: its price comes fresh from the charge master on save, at the visit's place.
              setValue(`procedures.${index}.place`, placeFor(placeOfService));
              setValue(`procedures.${index}.billed_per_unit`, '');
              setValue(`procedures.${index}.allowed_per_unit`, '');
              setValue(`procedures.${index}.professional_fee`, null);
              setValue(`procedures.${index}.facility_fee`, null);
            }}
            hasError={!!fieldState.error}
            errorMessage={fieldState.error?.message}
          />
        );
      }}
    />
  );
}

/** The line's modifiers as four two-character boxes, kept in the form as `26--LT` (slot by slot). */
function ModifierBoxes({ control, index }: { control: Control<GEstimatorValues>; index: number }) {
  return (
    <Controller
      name={`procedures.${index}.modifier`}
      control={control}
      render={({ field, fieldState }) => {
        const slots = modifierSlots(field.value);
        const change = (slot: number, typed: string) => {
          const next = [...slots];
          next[slot] = typed.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 2);
          field.onChange(next.join('-').replace(/-+$/, ''));
        };
        return (
          <Box>
            <Box sx={modifierBoxesSx}>
              {slots.map((value, slot) => (
                <CustomInput
                  key={slot}
                  name={`${field.name}.${slot}`}
                  placeholder="--"
                  value={value}
                  maxLength={2}
                  hasError={!!fieldState.error}
                  ariaLabel={`Modifier ${slot + 1} of line ${index + 1}`}
                  onChange={(e) => change(slot, e.target.value)}
                  onBlur={field.onBlur}
                />
              ))}
            </Box>
            {fieldState.error?.message && (
              <Typography sx={{ fontSize: 12, color: palette.negative.main, mt: 0.5 }}>{fieldState.error.message}</Typography>
            )}
          </Box>
        );
      }}
    />
  );
}

interface Props {
  estimate: GEstimate;
  control: Control<GEstimatorValues>;
  setValue: UseFormSetValue<GEstimatorValues>;
}

/** Step 1: encounter information, the procedures, and which eligibility to show. */
export default function GEstimatorStepEncounter({ estimate, control, setValue }: Props) {
  const providers = useProviderOptions();
  const lines = useFieldArray({ control, name: 'procedures' });
  const { errors } = useFormState({ control, name: 'procedures' });
  const providerItems = [NONE, ...providers.options];

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <EstimateHeader estimate={estimate} control={control} />

      <Box sx={sectionSx}>
        <Typography sx={sectionTitleSx}>Encounter Information</Typography>
        <Box sx={fieldGridSx}>
          <Field label="Patient Account">
            <RHFInput name="patient_account" control={control} placeholder="Unknown" maxLength={64} />
          </Field>
          <Field label="Scheduled DOS" required>
            <RHFDatePicker name="scheduled_dos" control={control} />
          </Field>
          <Field label="Encounter ID">
            <RHFInput name="encounter_id" control={control} placeholder="Unknown" maxLength={64} />
          </Field>
          <Field label="Diagnosis Code" required>
            <DiagnosisCodeField control={control} />
          </Field>
          <Field label="Previous Balance">
            <RHFInput name="previous_balance" control={control} placeholder="None" maxLength={32} />
          </Field>
          <Field label="Place of Service" required>
            <RHFSelect name="place_of_service" control={control} placeholder="Select" items={PLACE_OF_SERVICE_OPTIONS} />
          </Field>
          <Field label="Main Provider" required>
            <RHFSelect enableDeselect={false} name="main_provider" control={control} placeholder="Select" items={providers.options} searchable />
          </Field>
          {(['other_provider_1', 'other_provider_2', 'other_provider_3'] as const).map((name, i) => (
            <Field key={name} label={`Other Provider ${i + 1}`}>
              <RHFSelect name={name} control={control} placeholder="Select" items={providerItems} searchable />
            </Field>
          ))}
        </Box>
      </Box>

      <Box sx={sectionSx}>
        <Typography sx={sectionTitleSx}>Enter Procedures and Modifiers</Typography>
        <Box sx={{ ...procedureRowSx, display: { xs: 'none', md: 'grid' } }}>
          {['Provider', 'Units', 'Procedure Code', 'Modifier', ''].map((h) => (
            <Typography key={h} sx={infoLabelSx}>{h}</Typography>
          ))}
        </Box>
        {lines.fields.map((line, index) => (
          <Box key={line.id} sx={procedureRowSx}>
            <Controller
              name={`procedures.${index}.provider_role`}
              control={control}
              render={({ field }) => (
                <CustomSelect
                  name={field.name}
                  placeholder="Select"
                  ariaLabel={`Provider ${index + 1}`}
                  value={field.value}
                  items={PROVIDER_ROLE_OPTIONS}
                  onChange={(e) => {
                    field.onChange(e.target.value);
                    // Billed under another provider: priced again from that provider's contract on save.
                    setValue(`procedures.${index}.allowed_per_unit`, '');
                  }}
                />
              )}
            />
            <RHFInput name={`procedures.${index}.units`} control={control} placeholder="1" isNumeric maxLength={3} ariaLabel={`Units ${index + 1}`} />
            <ProcedureCodeCell control={control} index={index} setValue={setValue} />
            <ModifierBoxes control={control} index={index} />
            <Tooltip title="Remove procedure">
              <span>
                <IconButton
                  aria-label={`Remove procedure ${index + 1}`}
                  disabled={lines.fields.length === 1}
                  onClick={() => lines.remove(index)}
                  sx={removeLineSx}
                >
                  <DeleteOutlineIcon sx={{ fontSize: 22 }} />
                </IconButton>
              </span>
            </Tooltip>
          </Box>
        ))}
        {errors.procedures?.root?.message && (
          <Typography sx={{ fontSize: 12, color: palette.negative.main }}>{errors.procedures.root.message}</Typography>
        )}
        <Box sx={{ display: 'flex', gap: 2 }}>
          <Box component="button" type="button" sx={linkButtonSx} onClick={() => lines.append(emptyLine())}>
            + Additional Procedure
          </Box>
          <Box component="button" type="button" sx={linkButtonSx} onClick={() => lines.replace([emptyLine()])}>
            − Clear Procedures
          </Box>
        </Box>
      </Box>

      <Box sx={sectionSx}>
        <Typography sx={sectionTitleSx}>Show Available Insurance Eligibility For</Typography>
        <Controller
          name="network"
          control={control}
          render={({ field }) => (
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, flexWrap: 'wrap' }}>
              <Typography sx={infoLabelSx}>Network</Typography>
              {NETWORK_OPTIONS.map((o) => (
                <CustomRadio key={o.value} name="network" label={o.label} value={o.value} checked={field.value === o.value} onChange={() => field.onChange(o.value)} />
              ))}
            </Box>
          )}
        />
        <Controller
          name="services"
          control={control}
          render={({ field }) => {
            const checkedCount = ELIGIBILITY_SERVICES.filter(({ key }) => field.value[key]).length;
            const all = checkedCount === ELIGIBILITY_SERVICES.length;
            return (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                <Typography sx={infoLabelSx}>Services</Typography>
                <CustomCheckbox
                  label="Select All"
                  checked={all}
                  indeterminate={!all && checkedCount > 0}
                  onChange={() => field.onChange(Object.fromEntries(
                    ELIGIBILITY_SERVICES.map(({ key }) => [key, !all]),
                  ))}
                />
              </Box>
              <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gridTemplateRows: { sm: 'repeat(6, auto)' }, gridAutoFlow: { sm: 'column' }, gap: 0.5 }}>
                {ELIGIBILITY_SERVICES.map(({ key, label }) => (
                  <CustomCheckbox
                    key={key}
                    label={label}
                    checked={Boolean(field.value[key])}
                    onChange={(checked) => field.onChange({ ...field.value, [key]: checked })}
                  />
                ))}
              </Box>
            </Box>
            );
          }}
        />
      </Box>
    </Box>
  );
}
