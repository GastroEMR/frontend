import { Fragment } from 'react';
import { Box, Typography } from '@mui/material';
import { Controller, useWatch, type Control, type UseFormSetValue } from 'react-hook-form';
import { CustomButton, CustomInput, CustomRadio, CustomSelect } from '../../../../components/common';
import { RHFInput, RHFTextArea } from '../../../../components/common/rhf-wrappers';
import { formatDate, formatMoney } from '../../../../lib/formatters';
import type { GEstimate } from '../../../../sdk/schemas';
import { palette } from '../../../../theme/palette';
import {
  COVERAGE_OPTIONS,
  ESTIMATE_ISSUE_TEXT,
  NETWORK_OPTIONS,
  PERCENT_OF_ALLOWED_OPTIONS,
  RATE_STATUS_LABEL,
  RELATIONSHIP,
  SHOW_ALLOWED_AMOUNTS,
  SHOW_ELIGIBILITY_AMOUNTS,
} from '../../constants/g-estimator';
import { EligibilityStatusLine, groupBenefits, type BenefitRow } from '../../../patients';
import {
  allowedFor,
  billedFor,
  estimateBreakdown,
  type GEstimatorValues,
  type ProcedureLineValues,
} from './g-estimator-schema';
import {
  dueBannerSx,
  codeCellSx,
  dueFigureSx,
  dueSx,
  estimateNoticeSx,
  infoLabelSx,
  linkButtonSx,
  matchSx,
  modifierCellSx,
  modifierPillSx,
  modifierPillsSx,
  ratesTableSx,
  rateInputCellSx,
  sectionSx,
  sectionTitleSx,
  shareGridSx,
  summaryGridSx,
  unpickedRowSx,
} from './g-estimator-styles';
import { Field, Info } from './g-estimator-step-encounter';

const PLACES = [
  { value: 'non_facility', label: 'Non-Facility' },
  { value: 'facility', label: 'Facility' },
] as const;

type Place = (typeof PLACES)[number]['value'];
type ShareField = 'copay' | 'coinsurance_percent' | 'deductible' | 'oop_remaining';
const COVERAGE = [
  ['apply_deductible', 'Deductible'],
  ['apply_coinsurance', 'Coinsurance'],
  ['apply_copay', 'Copay'],
] as const;

const usd = (value: number | string | null | undefined) => formatMoney(Number(value ?? 0), { symbol: true });

const breakdownSx = { fontSize: 11, color: palette.text.secondary, mt: 0.5 } as const;

/** What the place's billed is made of: "Professional $300.00 + Facility $250.00". */
function feeBreakdown(place: Place, line: ProcedureLineValues): string {
  if (line.professional_fee === null) return 'No fee on file';
  const professional = `Professional ${usd(line.professional_fee)}`;
  if (place !== 'facility') return professional;
  return line.facility_fee === null ? `${professional} (no facility fee)` : `${professional} + Facility ${usd(line.facility_fee)}`;
}

/**
 * The payer's rows for one figure, each pickable: picking a row puts its amount in the box the estimate is worked
 * out from (`field`), which staff can still type over.
 */
function EligibilityTable({ title, rows, field, label, unit, control, setValue }: {
  title: string;
  rows: BenefitRow[];
  field: ShareField;
  label: string;
  unit: '$' | '%';
  control: Control<GEstimatorValues>;
  setValue: UseFormSetValue<GEstimatorValues>;
}) {
  const current = useWatch({ control, name: field });
  return (
    <Box sx={sectionSx}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 2, flexWrap: 'wrap' }}>
        <Typography sx={sectionTitleSx}>{title}</Typography>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, width: 210 }}>
          <Typography sx={infoLabelSx}>{label} ({unit})</Typography>
          <RHFInput name={field} control={control} placeholder="N/A" isDecimal ariaLabel={label} />
        </Box>
      </Box>
      <Box sx={{ overflowX: 'auto' }}>
        <Box component="table" sx={ratesTableSx}>
          <thead><tr><th aria-label="Use" /><th>Services</th><th>Network</th><th>Level</th><th>Amount</th><th>Information</th></tr></thead>
          <tbody>
            {rows.length === 0 ? (
              <tr><td colSpan={6} style={{ textAlign: 'center' }}>No eligibility data returned.</td></tr>
            ) : rows.map((row) => (
              <tr key={row.key}>
                <td style={{ width: 40 }}>
                  {row.amount !== null && (
                    <CustomRadio
                      name={`${field}-row`}
                      value={row.key}
                      checked={current !== '' && Number(current) === Number(row.amount)}
                      onChange={() => setValue(field, row.amount ?? '', { shouldDirty: true })}
                      aria-label={`Use ${row.value} for ${label}`}
                    />
                  )}
                </td>
                <td>{row.service}</td>
                <td>{row.network || '—'}</td>
                <td>{row.level || '—'}</td>
                <td>{row.value}</td>
                <td>{[row.period, row.notes].filter(Boolean).join(' · ') || '—'}</td>
              </tr>
            ))}
          </tbody>
        </Box>
      </Box>
    </Box>
  );
}

/** PATIENT · ENCOUNTER · INSURANCE, as the calculation step opens. */
function EstimateSummary({ estimate }: { estimate: GEstimate }) {
  const policy = estimate.insurance;
  const provider = estimate.main_provider_detail;
  const plan = policy && (policy.effective_start || policy.effective_end)
    ? `${formatDate(policy.effective_start) || '—'} - ${formatDate(policy.effective_end) || '—'}`
    : '';
  return (
    <Box sx={summaryGridSx}>
      <Box sx={sectionSx}>
        <Typography sx={sectionTitleSx}>Patient</Typography>
        <Info label="Name" value={estimate.patient.name} />
        <Info label="Birthdate" value={formatDate(estimate.patient.dob)} />
        <Info label="Subscriber ID" value={policy?.member_id} />
        <Info label="Group Number" value={policy?.group_number} />
        <Info label="Plan" value={plan} />
        <Info label="Relationship" value={policy ? RELATIONSHIP[policy.relationship_to_insured] : ''} />
      </Box>
      <Box sx={sectionSx}>
        <Typography sx={sectionTitleSx}>Encounter</Typography>
        <Info label="Scheduled DOS" value={formatDate(estimate.scheduled_dos)} />
        <Info label="Place of Service" value={estimate.place_of_service} />
        <Info label="Provider" value={provider?.name} />
        <Info label="NPI" value={provider?.npi} />
        <Info label="Diagnosis" value={estimate.diagnosis_code} />
      </Box>
      <Box sx={sectionSx}>
        <Typography sx={sectionTitleSx}>Insurance</Typography>
        <Info label="Payer" value={policy?.payer_name} />
        <Info label="Payer ID" value={policy?.payer_id} />
        <Info label="Plan Type" value={policy?.insurance_type} />
        <Info label="Coverage" value={policy?.coverage_order} />
        {estimate.eligibility ? (
          <EligibilityStatusLine check={estimate.eligibility} />
        ) : (
          <Typography sx={infoLabelSx}>Eligibility not fetched yet.</Typography>
        )}
      </Box>
    </Box>
  );
}

interface Props {
  estimate: GEstimate;
  control: Control<GEstimatorValues>;
  setValue: UseFormSetValue<GEstimatorValues>;
  onFetchEligibility: () => void;
  /** A save or fetch is running — the button waits for it. */
  busy: boolean;
}

/**
 * Step 2 (Calculation): each procedure's rate per place of service with the payer's allowed for it, how the line
 * bears the deductible, coinsurance and copay, the payer's figures picked from eligibility, and the patient's share.
 */
export default function GEstimatorStepRates({ estimate, control, setValue, onFetchEligibility, busy }: Props) {
  const [procedures, copay, coinsurancePercent, deductible, oopRemaining, network] = useWatch({
    control, name: ['procedures', 'copay', 'coinsurance_percent', 'deductible', 'oop_remaining', 'network'],
  });
  const breakdown = estimateBreakdown({
    procedures, copay, coinsurance_percent: coinsurancePercent, deductible, oop_remaining: oopRemaining,
  });
  // The side the payer is read for: Out of Network its out rows, In its in rows; All shows both.
  const benefits = groupBenefits(estimate.eligibility?.benefits ?? [], {
    network: network === 'in' || network === 'out' ? network : undefined,
  });
  const insType = estimate.insurance?.insurance_type || '—';
  // An estimate, never an adjudication: say what it is missing (the server's `totals.issues`, kept live here).
  const issues = [
    procedures.some((line) => line.allowed_per_unit.trim() === '') && 'rate_missing',
    !estimate.eligibility?.benefits?.length && 'benefits_missing',
    estimate.eligibility && estimate.eligibility.status !== 'active' && 'coverage_not_active',
  ].filter((issue): issue is string => Boolean(issue));

  // A place picked: its billed from the charge master and its allowed from the payer's contract (kept as typed when
  // the contract has no row for it).
  const pickPlace = (index: number, place: Place) => {
    const line = procedures[index];
    setValue(`procedures.${index}.place`, place, { shouldDirty: true });
    setValue(`procedures.${index}.billed_per_unit`, billedFor(place, line) ?? '', { shouldDirty: true });
    const allowed = allowedFor(place, line);
    if (allowed !== null) setValue(`procedures.${index}.allowed_per_unit`, allowed, { shouldDirty: true });
  };

  const due = (
    <Box sx={dueBannerSx}>
      <Typography sx={dueSx}>Current Estimate Due: {usd(breakdown.patientDue)}</Typography>
      {SHOW_ALLOWED_AMOUNTS && (
        <Box sx={{ display: 'flex', gap: 3 }}>
          <Box sx={dueFigureSx}><Typography sx={infoLabelSx}>Expected Allowed</Typography><strong>{usd(breakdown.allowed)}</strong></Box>
          <Box sx={dueFigureSx}><Typography sx={infoLabelSx}>Insurance Pays</Typography><strong>{usd(breakdown.insurancePayment)}</strong></Box>
        </Box>
      )}
    </Box>
  );

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <EstimateSummary estimate={estimate} />
      <Box role="note" sx={estimateNoticeSx(issues.length > 0)}>
        <Typography sx={{ fontSize: 13, fontWeight: 600 }}>
          {issues.length ? 'Estimate incomplete' : 'Estimate'} — not a claim adjudication. The payer decides the final amounts.
        </Typography>
        {issues.map((issue) => <Typography key={issue} sx={{ fontSize: 12 }}>• {ESTIMATE_ISSUE_TEXT[issue]}</Typography>)}
      </Box>
      {SHOW_ELIGIBILITY_AMOUNTS && due}

      <Box sx={sectionSx}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 2, flexWrap: 'wrap' }}>
          <Typography sx={sectionTitleSx}>Estimated Rates for Selected Procedures</Typography>
          <Box sx={{ display: 'flex', gap: 1.5, alignItems: 'baseline' }}>
            <Typography sx={infoLabelSx}>Select rates by place of service:</Typography>
            {PLACES.map((place) => (
              <Box key={place.value} component="button" type="button" sx={linkButtonSx}
                onClick={() => procedures.forEach((_, index) => pickPlace(index, place.value))}>
                {place.label}
              </Box>
            ))}
          </Box>
        </Box>
        <Typography sx={infoLabelSx}>
          Billed comes from the procedure&apos;s fee on {formatDate(estimate.scheduled_dos)}; allowed from the payer&apos;s fee
          schedule for the place picked — type over either. Each line applies or waives the patient&apos;s deductible,
          coinsurance and copay (the copay is charged once per visit).
        </Typography>
        <Box sx={{ overflowX: 'auto' }}>
          <Box component="table" sx={ratesTableSx}>
            <thead>
              <tr>
                <th rowSpan={2}>Units</th><th rowSpan={2}>Code</th><th rowSpan={2}>Modifier</th>
                <th rowSpan={2}>Place of Service</th><th rowSpan={2}>Billed Per Unit ($) *</th>
                {SHOW_ALLOWED_AMOUNTS && <th rowSpan={2}>Allowed Per Unit ($)</th>}
                <th rowSpan={2}>Ins Type</th><th rowSpan={2}>Match Type</th>
                {SHOW_ELIGIBILITY_AMOUNTS && (
                  <>
                    <th rowSpan={2}>% of Allowed</th>
                    <th colSpan={3} style={{ textAlign: 'center' }}>Coverage Options</th>
                    <th rowSpan={2}>Patient</th>
                  </>
                )}
              </tr>
              {SHOW_ELIGIBILITY_AMOUNTS && <tr><th>Deduct</th><th>Coins</th><th>Copay</th></tr>}
            </thead>
            <tbody>
              {procedures.map((line, index) => (
                <Fragment key={`${line.procedure}-${index}`}>
                  {PLACES.map((place, p) => {
                    const selected = line.place === place.value;
                    const billed = billedFor(place.value, line);
                    const allowed = allowedFor(place.value, line);
                    return (
                      <Box component="tr" key={place.value} sx={selected ? undefined : unpickedRowSx}>
                        {p === 0 && (
                          <>
                            <td rowSpan={2}>{line.units}</td>
                            <Box component="td" rowSpan={2} sx={codeCellSx}><strong>{line.code}</strong></Box>
                            <Box component="td" rowSpan={2} sx={modifierCellSx}>
                              {line.modifier ? (
                                <Box sx={modifierPillsSx}>
                                  {line.modifier.split(/[-,]/).filter(Boolean).map((m, i) => <Box key={`${m}-${i}`} component="span" sx={modifierPillSx}>{m}</Box>)}
                                </Box>
                              ) : '—'}
                            </Box>
                          </>
                        )}
                        <td>
                          <CustomRadio
                            name={`place-${index}`}
                            label={place.label}
                            data-testid={`place-${index}-${place.value}`}
                            value={place.value}
                            checked={selected}
                            onChange={() => pickPlace(index, place.value)}
                          />
                        </td>
                        {/* Both places get a box so the rows line up; only the picked place's is editable. */}
                        <Box component="td" sx={rateInputCellSx}>
                          {selected ? (
                            <RHFInput name={`procedures.${index}.billed_per_unit`} control={control} placeholder="0.00" isDecimal ariaLabel={`Billed Per Unit ${line.code}`} />
                          ) : (
                            <CustomInput name={`billed-${index}-${place.value}`} placeholder="—" value={billed ?? ''} onChange={() => {}} disableField ariaLabel={`${place.label} Billed Per Unit ${line.code}`} />
                          )}
                          <Typography sx={breakdownSx}>{feeBreakdown(place.value, line)}</Typography>
                        </Box>
                        {SHOW_ALLOWED_AMOUNTS && (
                          <Box component="td" sx={rateInputCellSx}>
                            {selected ? (
                              <RHFInput name={`procedures.${index}.allowed_per_unit`} control={control} placeholder="0.00" isDecimal ariaLabel={`Allowed Per Unit ${line.code}`} />
                            ) : (
                              <CustomInput name={`allowed-${index}-${place.value}`} placeholder="—" value={allowed ?? ''} onChange={() => {}} disableField ariaLabel={`${place.label} Allowed Per Unit ${line.code}`} />
                            )}
                          </Box>
                        )}
                        <td>{insType}</td>
                        <td>
                          <Typography sx={matchSx(line.rate_status === 'found')}>
                            {RATE_STATUS_LABEL[line.rate_status] ?? RATE_STATUS_LABEL.not_found}
                          </Typography>
                          {line.rate_status !== 'found' && line.allowed_per_unit.trim() !== '' && p === 0 && (
                            <Typography sx={breakdownSx}>Allowed entered by staff</Typography>
                          )}
                        </td>
                        {SHOW_ELIGIBILITY_AMOUNTS && p === 0 && (
                          <>
                            <td rowSpan={2} style={{ width: 100 }}>
                              <Controller
                                name={`procedures.${index}.percent_of_allowed`}
                                control={control}
                                render={({ field }) => (
                                  <CustomSelect name={field.name} placeholder="Select" ariaLabel={`% of Allowed ${line.code}`}
                                    value={field.value} items={PERCENT_OF_ALLOWED_OPTIONS} enableDeselect={false}
                                    onChange={(e) => field.onChange(e.target.value)} />
                                )}
                              />
                            </td>
                            {COVERAGE.map(([name, label]) => (
                              <td key={name} rowSpan={2} style={{ width: 105 }}>
                                <Controller
                                  name={`procedures.${index}.${name}`}
                                  control={control}
                                  render={({ field }) => (
                                    <CustomSelect name={field.name} placeholder="Select" ariaLabel={`${label} ${line.code}`}
                                      value={field.value ? 'apply' : 'waive'} items={COVERAGE_OPTIONS} enableDeselect={false}
                                      onChange={(e) => field.onChange(e.target.value === 'apply')} />
                                  )}
                                />
                              </td>
                            ))}
                            <td rowSpan={2} style={{ whiteSpace: 'nowrap', textAlign: 'right' }}>
                              <strong>{usd(breakdown.lines[index]?.patient)}</strong>
                            </td>
                          </>
                        )}
                      </Box>
                    );
                  })}
                </Fragment>
              ))}
            </tbody>
            {SHOW_ALLOWED_AMOUNTS && (
              <tfoot>
                <tr><td colSpan={14}><strong>Total Expected Allowed: {usd(breakdown.allowed)}</strong></td></tr>
              </tfoot>
            )}
          </Box>
        </Box>
      </Box>

      {SHOW_ELIGIBILITY_AMOUNTS && (
        <>
          <Box sx={sectionSx}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 2, flexWrap: 'wrap' }}>
              <Typography sx={sectionTitleSx}>Patient Responsibility</Typography>
              <CustomButton variant="outline" size="sm" disabled={!estimate.uuid} loading={busy} onClick={onFetchEligibility}>
                Fetch from eligibility
              </CustomButton>
            </Box>
            <Typography sx={infoLabelSx}>
              Pick each figure from the payer&apos;s rows below, or type it. Leave Out-of-Pocket blank when the plan has no cap.
            </Typography>
            <Box sx={shareGridSx}>
              <Field label="Deductible Remaining ($)"><RHFInput name="deductible" control={control} placeholder="0.00" isDecimal /></Field>
              <Field label="Coinsurance (%)"><RHFInput name="coinsurance_percent" control={control} placeholder="0" isDecimal /></Field>
              <Field label="Copay ($)"><RHFInput name="copay" control={control} placeholder="0.00" isDecimal /></Field>
              <Field label="Out-of-Pocket Remaining ($)"><RHFInput name="oop_remaining" control={control} placeholder="No cap" isDecimal /></Field>
            </Box>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, flexWrap: 'wrap' }}>
              <Typography sx={infoLabelSx}>Network</Typography>
              <Controller
                name="network"
                control={control}
                render={({ field }) => (
                  <Box sx={{ display: 'flex', gap: 2 }}>
                    {NETWORK_OPTIONS.map((option) => (
                      <CustomRadio key={option.value} name="network-filter" label={option.label} value={option.value}
                        checked={field.value === option.value} onChange={() => field.onChange(option.value)} />
                    ))}
                  </Box>
                )}
              />
            </Box>
          </Box>

          <EligibilityTable title="Deductible From Eligibility" rows={benefits.deductible} field="deductible" label="Deductible" unit="$" control={control} setValue={setValue} />
          <EligibilityTable title="Coinsurance From Eligibility" rows={benefits.coinsurance} field="coinsurance_percent" label="Coinsurance" unit="%" control={control} setValue={setValue} />
          <EligibilityTable title="Copay From Eligibility" rows={benefits.copay} field="copay" label="Copay" unit="$" control={control} setValue={setValue} />
          <EligibilityTable title="Out-of-Pocket Maximum (Stop Loss) From Eligibility" rows={benefits.oop} field="oop_remaining" label="Out-of-Pocket" unit="$" control={control} setValue={setValue} />

          <Box sx={sectionSx}>
            <Typography sx={sectionTitleSx}>Estimate by Procedure</Typography>
            <Box sx={{ overflowX: 'auto' }}>
              <Box component="table" sx={ratesTableSx}>
                <thead>
                  <tr>
                    <th>CPT</th><th>Units</th><th>Place of Service</th><th>Billed</th><th>Allowed</th>
                    <th>Deductible</th><th>Coinsurance</th><th>Copay</th><th>Patient</th><th>Insurance</th>
                  </tr>
                </thead>
                <tbody>
                  {procedures.map((line, index) => {
                    const share = breakdown.lines[index];
                    const noRate = line.allowed_per_unit.trim() === '';
                    return (
                      <tr key={`${line.procedure}-${index}`}>
                        <td><strong>{line.code}</strong></td>
                        <td>{line.units}</td>
                        <td>{PLACES.find((place) => place.value === line.place)?.label}</td>
                        <td>{usd((Number(line.units) || 0) * (Number(line.billed_per_unit) || 0))}</td>
                        <td>{noRate ? <Typography component="span" sx={matchSx(false)}>Unavailable</Typography> : usd(share?.allowed)}</td>
                        <td>{usd(share?.deductible)}</td>
                        <td>{usd(share?.coinsurance)}</td>
                        <td>{usd(share?.copay)}</td>
                        <td><strong>{usd(share?.patient)}</strong></td>
                        <td>{noRate ? '—' : usd(share?.insurance)}</td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr>
                    <td colSpan={3}><strong>Totals</strong></td>
                    <td><strong>{usd(procedures.reduce((sum, line) => sum + (Number(line.units) || 0) * (Number(line.billed_per_unit) || 0), 0))}</strong></td>
                    <td><strong>{usd(breakdown.allowed)}</strong></td>
                    <td>{usd(breakdown.deductible)}</td>
                    <td>{usd(breakdown.coinsurance)}</td>
                    <td>{usd(breakdown.copay)}</td>
                    <td><strong>{usd(breakdown.patientDue)}</strong></td>
                    <td><strong>{usd(breakdown.insurancePayment)}</strong></td>
                  </tr>
                </tfoot>
              </Box>
            </Box>
            {oopRemaining.trim() !== '' && (
              <Typography sx={infoLabelSx}>The patient&apos;s share is capped at the {usd(oopRemaining)} out-of-pocket remaining.</Typography>
            )}
          </Box>
          {due}
        </>
      )}

      <Field label="Optional Note for Patient">
        <RHFTextArea name="patient_note" control={control} placeholder="Add a note for the patient" minRow={3} />
      </Field>
    </Box>
  );
}
