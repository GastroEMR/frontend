import dayjs from '../../../lib/dayjs';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Box, Tooltip, Typography } from '@mui/material';
import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm, useWatch, type Control } from 'react-hook-form';
import {
  CustomAutoComplete,
  CustomSelect,
  CustomButton,
  CustomCheckbox,
  CustomInput,
  CustomLabel,
  MaterialSymbol,
  SkippableField,
} from '../../../components/common';
import { RHFDatePicker, RHFInput, RHFSelect } from '../../../components/common/rhf-wrappers';
import { describeApiError } from '../../../lib/api-error';
import { formatDate } from '../../../lib/formatters';
import { allPayerTypes, OTHER_PAYER, OTHER_PAYER_OPTION, payerOptionsWithId } from '../../../lib/payer-options';
import { toSelectItems, type SelectOption } from '../../../lib/select-options';
import { US_STATE_OPTIONS } from '../../../lib/us-states';
import {
  BIRTH_SEX_OPTIONS,
  COUNTRY_OPTIONS,
  GUARANTOR_RELATIONSHIP_OPTIONS,
  PREFIX_OPTIONS,
  COVERAGE_ORDER_OPTIONS,
  RELATIONSHIP_TO_INSURED_OPTIONS,
  SUBSCRIBER_SEX_OPTIONS,
} from '../../patients/constants/patient-add-constants';
import { usePayerSearch } from '../../../hooks/use-payer-search';
import { useSettingsMasterPayersList } from '../../../sdk/settings-master-payers';
import { OCR_EXTRACTS, OCR_STEPS, PATIENT_DIRECTORY } from '../data/referrals-mock-data';
import type { PatientDetail } from '../../../sdk/schemas';
import type { OcrExtract, Referral } from '../types';
import { CreatePatientPreviewDialog, OverridePatientDialog } from './referral-convert-dialogs';
import { TonePill } from './referral-badges';
// `buttonSm` comes back with the Update button.
import { buttonMd, dateFieldSx, buttonSmIconOnly } from './referral-control-styles';
import { InsuranceUpdateDialog } from './referral-insurance-update-dialog';
import { palette } from '../../../theme/palette';
import { vcountSx } from './referral-document-pane-styles';
import { ClassifyDialog, MatchDialog, NewPatientDialog } from './referral-process-dialogs';
import {
  buildProcessDefaults,
  processFormSchema,
  resolvePayer,
  type PayerMatch,
  type ProcessFormValues,
} from './referral-process-form-schema';
import { msg } from '../../../lib/field-schemas';
import {
  ageChipSx,
  matchNoteSx,
  confidenceSx,
  fieldCellSx,
  fieldHintSx,
  fieldLabelRowSx,
  dobRowSx,
  gridSx,
  groupSx,
  groupHeadRowSx,
  groupTitleSx,
  patDocBarSx,
  patDocSx,
  patDocTextSx,
  patFieldsSx,
  doneNoteSx,
  patFootSx,
  patFormSx,
  processBodySx,
  processHeadSx,
  processSx,
  processTabsSx,
  processTitleSx,
  scanCardSx,
  scanRingSx,
  scanScrimSx,
  scanStepSx,
  scanTitleSx,
  sectionBodySx,
  sectionSx,
  sectionTitleSx,
} from './referral-process-view-styles';

/** Whole years between a date of birth and today (the app's clock), or null if unreadable. */
function ageFrom(value: string): number | null {
  const born = dayjs(value.slice(0, 10));
  if (!born.isValid()) return null;
  const years = dayjs().diff(born, 'year');
  return years >= 0 && years < 130 ? years : null;
}

/** How the fax's payer was found in the payer list — nothing to say when it was not. */
function carrierHint(name: string, payerId: string, match: PayerMatch): string | undefined {
  if (match === 'payerId') return `Matched to the payer list by the fax's Insurance ID ${payerId}.`;
  if (match === 'name') return payerId
    ? `The fax's Insurance ID ${payerId} is not in the payer list; matched by the name “${name}”. Check it is the right payer.`
    : `Matched to the payer list by the name “${name}”; the fax gives no Insurance ID. Check it is the right payer.`;
  return undefined;
}

const NOT_ON_FAX = 'Not found on the fax.';

/** One extracted field: label, input, and — when the OCR doubted itself — why. */
function ExtractedField({
  name,
  label,
  required,
  confidence,
  control,
  phone,
  zipCode,
  items,
  searchable,
  hint,
  notOnFax,
  placeholder,
  children,
}: {
  name: keyof ProcessFormValues;
  label: string;
  required?: boolean;
  /** The OCR's confidence for this field, when it extracted one. */
  confidence?: number;
  control: Control<ProcessFormValues>;
  /** Masks, as on every other phone / ZIP box — the OCR's text is re-keyed here. */
  phone?: boolean;
  zipCode?: boolean;
  /** A dropdown over these, the same lists the Add Patient form uses. */
  items?: SelectOption[];
  searchable?: boolean;
  /** A sentence under the input: what the fax said when it could not be filled in. */
  hint?: string;
  /** The fax had none: says so under the box until the desk fills it in. */
  notOnFax?: boolean;
  /** As on Add Patient; default "Select …" for a dropdown, "Enter …" for a box. */
  placeholder?: string;
  /** A control of the caller's own in place of the box (the insurer search). */
  children?: ReactNode;
}) {
  const low = confidence !== undefined && confidence < 0.75;
  const current = useWatch({ control, name });
  const note = hint ?? (notOnFax && !String(current ?? '').trim() ? NOT_ON_FAX : undefined);
  return (
    <Box sx={fieldCellSx(low)}>
      <Box sx={fieldLabelRowSx}>
        <CustomLabel label={label} isRequired={required} />
        {low ? <Typography sx={confidenceSx}>Low confidence · {Math.round(confidence * 100)}%</Typography> : null}
      </Box>
      {children ?? (items ? (
        <RHFSelect<ProcessFormValues> enableDeselect={!required}
          name={name}
          control={control}
          placeholder="Select"
          items={items}
          searchable={searchable}
        />
      ) : (
        <RHFInput<ProcessFormValues>
          name={name}
          control={control}
          placeholder={placeholder ?? (phone ? '(000) 000-0000' : zipCode ? '00000' : `Enter ${label}`)}
          phone={phone}
          zipCode={zipCode}
        />
      ))}
      {note ? <Typography sx={fieldHintSx}>{note}</Typography> : null}
    </Box>
  );
}

/** Mobile Phone / Email: an extracted field the desk may skip with a note when the patient has none. */
function SkippableExtractedField({ confidence, ...field }: {
  name: 'phone' | 'email';
  noteName: 'mobileNote' | 'emailNote';
  label: string;
  required: boolean;
  confidence?: number;
  control: Control<ProcessFormValues>;
  placeholder: string;
  phone?: boolean;
  isEmail?: boolean;
}) {
  const low = confidence !== undefined && confidence < 0.75;
  return (
    <SkippableField<ProcessFormValues>
      {...field}
      sx={fieldCellSx(low)}
      labelExtra={low ? <Typography sx={confidenceSx}>Low confidence · {Math.round(confidence * 100)}%</Typography> : null}
    />
  );
}

/** A date box in the same cell as the other fields, with what the fax lacked under it. */
function DateField({ name, label, control, notOnFax, disableFuture }: {
  name: keyof ProcessFormValues;
  label: string;
  control: Control<ProcessFormValues>;
  notOnFax?: boolean;
  disableFuture?: boolean;
}) {
  const current = useWatch({ control, name });
  return (
    <Box sx={fieldCellSx()}>
      <CustomLabel label={label} />
      <Box sx={dateFieldSx(40)}>
        <RHFDatePicker<ProcessFormValues> name={name} control={control} disableFuture={disableFuture} />
      </Box>
      {notOnFax && !current ? <Typography sx={fieldHintSx}>{NOT_ON_FAX}</Typography> : null}
    </Box>
  );
}

/** The patient's own detail, read-only — a "Self" subscriber is not typed twice (as on Add Patient). */
function Echo({ label, value }: { label: string; value: string }) {
  return (
    <Box sx={fieldCellSx()}>
      <CustomLabel label={label} />
      <CustomInput name={label} placeholder="" value={value || '—'} onChange={() => {}} disableField />
    </Box>
  );
}

interface ReferralProcessViewProps {
  referral: Referral;
  /* A live fax overrides the mock's sources; each defaults to the mock data. */
  /** What the OCR read. Default: the mock extract for `referral.id`. */
  extract?: OcrExtract;
  /** A live OCR request is running: the scrim stays up until it answers, then
   *  closes at once. Absent (the mock): the scrim plays every step. */
  reading?: boolean;
  /** The right-hand document panel. Default: the mock pages as text. */
  docPanel?: ReactNode;
  /** Live conversion, keyed on the referral's email. Continue looks it up:
   *  a chart with that email → its details and an override confirm
   *  (`onMerge`); none, or no email → a preview, then `onCreatePatient`. */
  findByEmail?: (email: string) => Promise<PatientDetail | null>;
  /** Create Patient's own checks, run at Continue without saving: the chart it would duplicate, or
   *  null. Any other refusal (an email already taken, a missing field) rejects with the API error. */
  findDuplicate?: (values: ProcessFormValues) => Promise<PatientDetail | null>;
  /** `useReferralInsurance`: the desk chose the referral's policy over the chart's — it becomes Primary. */
  onMerge?: (chart: PatientDetail, values: ProcessFormValues, useReferralInsurance: boolean) => Promise<void>;
  onCreatePatient?: (values: ProcessFormValues) => Promise<void>;
  /** Shown under the header — a live fax's one tab per patient. */
  tabs?: ReactNode;
  /** Already read (another tab of the same fax): no scan scrim. */
  scanned?: boolean;
  /** This patient is already done (converted or rejected): why, shown by a disabled Continue. */
  doneNote?: string;
  onClose: () => void;
  onStatus: (id: string, status: string) => void;
  /** Filed to the chart: close the flow and toast `message` from the page. */
  onFinish: (message: string) => void;
  onWarn: (message: string) => void;
}

/**
 * Process Document — full screen, not a drawer: one patient, one form, read
 * against the document it was extracted from. The visible OCR pass is why the
 * form is already filled in when it appears.
 */
export default function ReferralProcessView({
  referral,
  extract = OCR_EXTRACTS[referral.id],
  reading,
  docPanel,
  findByEmail,
  findDuplicate,
  onMerge,
  onCreatePatient,
  tabs,
  scanned = false,
  doneNote,
  onClose,
  onStatus,
  onFinish,
  onWarn,
}: ReferralProcessViewProps) {
  const match = extract?.match ?? 'none';
  const fieldConfidence = (name: string) => extract?.fields[name]?.confidence;

  const [scanning, setScanning] = useState(!scanned);
  const [scanStep, setScanStep] = useState(0);
  const [dialog, setDialog] = useState<'match' | 'newPatient' | 'classify' | 'override' | 'preview' | null>(null);
  // The chart the referral's email belongs to, when there is one.
  const [chart, setChart] = useState<PatientDetail | null>(null);
  const [matchedBy, setMatchedBy] = useState<'email' | 'identity'>('email');
  const [looking, setLooking] = useState(false);
  const [saving, setSaving] = useState(false);
  const converts = Boolean(findByEmail && onMerge && onCreatePatient);
  const [lede, setLede] = useState('');
  const [page, setPage] = useState(0);

  const pages = referral.pages ?? referral.attachments ?? [];
  const index = Math.min(page, Math.max(0, pages.length - 1));
  const doc = pages[index] ?? { title: '', text: '' };

  // The payer master searched for what the fax read — its Payer ID, and its name — so the prefill
  // can take the master's row for it (`resolvePayer`: the ID first, "Blue Shield" → "Blue Shield of California").
  const insurerRead = extract?.fields.insurer?.value ?? '';
  const payerIdRead = extract?.fields.payerId?.value ?? '';
  const byId = useSettingsMasterPayersList({ status: 1, page_size: 20, search: payerIdRead }, { query: { enabled: Boolean(payerIdRead) } });
  const byName = useSettingsMasterPayersList({ status: 1, page_size: 50, search: insurerRead }, { query: { enabled: Boolean(insurerRead) } });
  const lookingUpPayer = byId.isFetching || byName.isFetching;
  const payers = useMemo(
    () => [...(byId.data?.data.results ?? []), ...(byName.data?.data.results ?? [])],
    [byId.data, byName.data],
  );
  const payerMatch = resolvePayer(insurerRead, payerIdRead, payers).match;
  const insurerHint = lookingUpPayer ? undefined : carrierHint(insurerRead, payerIdRead, payerMatch);
  const [insurerSearch, setInsurerSearch] = useState('');
  // Update insurance: the fax's reading beside the desk's correction; the note then says what was changed.
  const [updating, setUpdating] = useState(false);
  const [updatedNote, setUpdatedNote] = useState<string | null>(null);
  // With the Update button (hidden for now): it shows whenever the fax had any insurance.
  // const faxHasInsurance = Boolean(insurerRead || payerIdRead || extract?.fields.memberId?.value);
  const faxInsurance = {
    insurer: insurerRead,
    payerId: payerIdRead,
    memberId: extract?.fields.memberId?.value ?? '',
    groupNumber: extract?.fields.groupNumber?.value ?? '',
  };
  const { control, handleSubmit, reset, getValues, setValue } = useForm<ProcessFormValues>({
    resolver: zodResolver(processFormSchema),
    defaultValues: buildProcessDefaults(extract, payers),
  });
  // A live read lands after mount: fill the form with what it found.
  useEffect(() => {
    // Refills when the read or the payer master arrives; what the user already
    // changed stays (`keepDirtyValues`).
    if (extract) reset(buildProcessDefaults(extract, payers), { keepDirtyValues: true });
  }, [extract, payers, reset]);
  const [firstName, lastName, dob, gender, phone, insurer, insurerName, insurerPayerId, sameAddress, relationshipToInsured, memberId, groupNumber, payerType, subscriberSameAddress] = useWatch({
    control,
    name: [
      'firstName', 'lastName', 'dob', 'gender', 'phone', 'insurer', 'insurerName', 'insurerPayerId', 'guarantorSameAddress', 'relationshipToInsured',
      'memberId', 'groupNumber', 'payerType', 'subscriberSameAddress',
    ],
  });
  // The carrier search is within the Payer Type, as on Add Patient.
  const insurers = usePayerSearch(insurerSearch, payerType);
  const subscriberIsOther = Boolean(relationshipToInsured) && relationshipToInsured !== 'Self';
  // Any coverage at all makes the policy's own fields required (`refineCoverage`); none is self-pay.
  const insured = Boolean(insurer || memberId.trim() || groupNumber.trim());
  // The fax had insurance but not this: said under the box, so the desk knows to ask for it.
  const notOnFax = (field: string) => Boolean(insurerRead) && !extract?.fields[field]?.value;
  const age = ageFrom(dob);
  const minor = age !== null && age < 18;
  const fullName = `${firstName} ${lastName}`.trim();
  // "Other": a payer the master does not have, typed below (Payer ID / Payer Name), as on Add Patient.
  const insurerOptions = [...payerOptionsWithId(insurers.payers), OTHER_PAYER_OPTION];
  // The prefilled pick stays shown by name before any search lists it.
  if (insurer && insurer !== OTHER_PAYER && !insurerOptions.some((option) => option.key === insurer)) {
    insurerOptions.unshift({ key: insurer, value: insurerPayerId ? `${insurerName} · ${insurerPayerId}` : insurerName });
  }

  // The OCR pass, run visibly: a wait that names what it is doing is the
  // difference between "reading the fax" and "frozen". A live read holds on
  // the last step until the server answers.
  const lastStep = scanStep >= OCR_STEPS.length - 1;
  useEffect(() => {
    if (!scanning || lastStep) return;
    const tick = window.setTimeout(() => setScanStep((step) => step + 1), 700);
    return () => window.clearTimeout(tick);
  }, [scanning, lastStep, scanStep]);
  const live = reading !== undefined;
  useEffect(() => {
    if (!scanning || reading || (!live && !lastStep)) return;
    const done = window.setTimeout(() => {
      setScanning(false);
      onStatus(referral.id, 'Needs Review');
    }, live ? 300 : 700);
    return () => window.clearTimeout(done);
  }, [scanning, lastStep, reading, live, referral.id, onStatus]);

  // The mock's directory lookup; a live fax decides by email instead (see converts).
  const candidates = PATIENT_DIRECTORY.filter((p) => lastName && p.name.toLowerCase().includes(lastName.toLowerCase())).slice(0, 3);

  const continueFrom = handleSubmit((values) => {
    if (doneNote) return;
    if (!converts || !findByEmail) {
      setDialog(match === 'exact' ? 'match' : 'newPatient');
      return;
    }
    const email = values.email.trim();
    setLooking(true);
    // The email's chart first; then everything Create Patient would refuse, so a
    // patient who already exists is said here, not after Create Patient.
    (email ? findByEmail(email) : Promise.resolve(null))
      .then(async (found) => {
        const twin = found ? null : ((await findDuplicate?.(values)) ?? null);
        setChart(found ?? twin);
        setMatchedBy(found ? 'email' : 'identity');
        setDialog(found || twin ? 'override' : 'preview');
      })
      .catch((error: unknown) => onWarn(describeApiError(error, 'Could not check the patient directory. Try again.')))
      .finally(() => setLooking(false));
  });
  const save = (action: () => Promise<void>) => {
    setSaving(true);
    action().finally(() => {
      setSaving(false);
      setDialog(null);
    });
  };

  const openClassify = (nextLede: string) => {
    setLede(nextLede);
    setDialog('classify');
  };

  const finish = (labels: string[]) => {
    onFinish(
      `${lede} ${labels.length} document type${labels.length === 1 ? '' : 's'} filed to the chart — ${labels.join(', ')}.`,
    );
  };

  return (
    <Box sx={processSx}>
      <Box sx={processHeadSx}>
        <CustomButton variant="text" size="sm" sx={buttonSmIconOnly} aria-label="Back" onClick={onClose}>
          <MaterialSymbol name="chevron_left" size={20} />
        </CustomButton>
        <Typography component="h2" sx={processTitleSx}>
          Process referral — {referral.patient.name}
        </Typography>
        <Box sx={{ flex: 1 }} />
        {!scanning && !converts ? (
          <TonePill
            tone={match === 'exact' ? 'info' : 'warning'}
            label={match === 'exact' ? 'Directory match' : 'No match'}
          />
        ) : null}
      </Box>

      {!scanning && tabs ? <Box sx={processTabsSx}>{tabs}</Box> : null}

      {scanning ? (
        <Box sx={scanScrimSx}>
          <Box sx={scanCardSx} role="status" aria-live="polite">
            <Box aria-hidden sx={scanRingSx} />
            <Typography sx={scanTitleSx}>
              Scanning fax document and extracting patient information
            </Typography>
            <Typography sx={scanStepSx}>{OCR_STEPS[scanStep]}</Typography>
          </Box>
        </Box>
      ) : (
        <Box sx={processBodySx}>
          <Box component="form" sx={patFormSx} onSubmit={continueFrom}>
            <Box sx={patFieldsSx}>
              <Box component="section" sx={sectionSx}>
                <Typography component="h4" sx={sectionTitleSx}>
                  Basic Details
                </Typography>
                <Box sx={sectionBodySx}>
                  <Box className="ref-group" sx={groupSx}>
                    <Typography component="h5" sx={groupTitleSx}>
                      Identity
                    </Typography>
                    <Box sx={gridSx(3)}>
                      <ExtractedField name="prefix" label="Prefix" control={control} items={toSelectItems(PREFIX_OPTIONS)} />
                      <ExtractedField
                        name="firstName"
                        label="First Name"
                        required
                        confidence={fieldConfidence('firstName')}
                        control={control}
                      />
                      <ExtractedField
                        name="lastName"
                        label="Last Name"
                        required
                        confidence={fieldConfidence('lastName')}
                        control={control}
                      />
                      <ExtractedField
                        name="middleName"
                        label="Middle Name"
                        confidence={fieldConfidence('middleName')}
                        control={control}
                      />
                      <ExtractedField name="preferredName" label="Preferred Name" control={control} />
                    </Box>
                  </Box>

                  <Box className="ref-group" sx={groupSx}>
                    <Typography component="h5" sx={groupTitleSx}>
                      Demographics
                    </Typography>
                    <Box sx={gridSx(3)}>
                      <Box sx={fieldCellSx()}>
                        <Box>
                          <CustomLabel label="Date of Birth" isRequired />
                        </Box>
                        <Box className="field-row" sx={dobRowSx}>
                          <Box sx={dateFieldSx(40)}>
                            <RHFDatePicker<ProcessFormValues>
                              name="dob"
                              control={control}
                              showClearIcon={false}
                            />
                          </Box>
                          <Box sx={ageChipSx}>{age === null ? '—' : `${age} yr`}</Box>
                        </Box>
                      </Box>
                      <ExtractedField
                        name="gender"
                        label="Sex at Birth"
                        required
                        confidence={fieldConfidence('gender')}
                        control={control}
                        items={toSelectItems(BIRTH_SEX_OPTIONS)}
                      />
                    </Box>
                  </Box>

                  <Box className="ref-group" sx={groupSx}>
                    <Typography component="h5" sx={groupTitleSx}>
                      Contact
                    </Typography>
                    <Box sx={gridSx(3)}>
                      <SkippableExtractedField
                        name="phone"
                        noteName="mobileNote"
                        label="Mobile Phone"
                        required
                        confidence={fieldConfidence('phone')}
                        control={control}
                        placeholder="(000) 000-0000"
                        phone
                      />
                      <SkippableExtractedField
                        name="email"
                        noteName="emailNote"
                        label="Email"
                        placeholder="name@example.com"
                        required={age !== null && age >= 18}
                        confidence={fieldConfidence('email')}
                        control={control}
                        isEmail
                      />
                    </Box>
                  </Box>

                  <Box className="ref-group" sx={groupSx}>
                    <Typography component="h5" sx={groupTitleSx}>
                      Address
                    </Typography>
                    <Box sx={gridSx(3)}>
                      <ExtractedField
                        name="address1"
                        label="Address Line 1"
                        placeholder="Street Address"
                        required
                        confidence={fieldConfidence('address1')}
                        control={control}
                      />
                      <ExtractedField name="address2" label="Address Line 2" control={control} placeholder="Apt, Suite, Unit (Optional)" />
                    </Box>
                    <Box sx={gridSx(4)}>
                      <ExtractedField name="country" label="Country" control={control} items={toSelectItems(COUNTRY_OPTIONS)} />
                      <ExtractedField
                        name="state"
                        label="State"
                        required
                        confidence={fieldConfidence('state')}
                        control={control}
                        items={toSelectItems(US_STATE_OPTIONS)}
                        searchable
                      />
                      <ExtractedField
                        name="city"
                        label="City"
                        required
                        confidence={fieldConfidence('city')}
                        control={control}
                      />
                      <ExtractedField
                        name="zip"
                        label="ZIP Code"
                        required
                        confidence={fieldConfidence('zip')}
                        control={control}
                        zipCode
                      />
                    </Box>

                  {minor ? (
                    <Box className="ref-group" sx={groupSx}>
                      <Typography component="h5" sx={groupTitleSx}>
                        Guarantor — patient is under 18
                      </Typography>
                      <Box sx={gridSx(3)}>
                        <ExtractedField
                          name="guarantorRelationship"
                          label="Patient Relationship"
                          required
                          confidence={fieldConfidence('guarantorRelationship')}
                          control={control}
                          items={toSelectItems(GUARANTOR_RELATIONSHIP_OPTIONS)}
                        />
                        <ExtractedField
                          name="guarantorFirst"
                          label="First Name"
                          required
                          confidence={fieldConfidence('guarantorFirst')}
                          control={control}
                        />
                        <ExtractedField
                          name="guarantorLast"
                          label="Last Name"
                          required
                          confidence={fieldConfidence('guarantorLast')}
                          control={control}
                        />
                        <ExtractedField
                          name="guarantorPhone"
                          label="Cell Phone"
                          required
                          confidence={fieldConfidence('guarantorPhone')}
                          control={control}
                          phone
                        />
                        <ExtractedField
                          name="guarantorEmail"
                          label="Email"
                          placeholder="name@example.com"
                          required
                          confidence={fieldConfidence('guarantorEmail')}
                          control={control}
                        />
                      </Box>
                      <Controller
                        name="guarantorSameAddress"
                        control={control}
                        render={({ field }) => (
                          <CustomCheckbox
                            label="Address same as patient"
                            checked={field.value}
                            onChange={(checked) => field.onChange(checked)}
                          />
                        )}
                      />
                      {sameAddress ? null : (
                        <Box sx={gridSx(4)}>
                          <ExtractedField name="guarantorAddress1" label="Address Line 1" required control={control} placeholder="Street Address" />
                          <ExtractedField name="guarantorCity" label="City" required control={control} />
                          <ExtractedField
                            name="guarantorState"
                            label="State"
                            required
                            control={control}
                            items={toSelectItems(US_STATE_OPTIONS)}
                            searchable
                          />
                          <ExtractedField name="guarantorZip" label="ZIP Code" required control={control} zipCode />
                        </Box>
                      )}
                    </Box>
                  ) : null}
                  </Box>
                </Box>
              </Box>

              <Box component="section" sx={sectionSx}>
                <Typography component="h4" sx={sectionTitleSx}>
                  Medical Details
                </Typography>
                <Box sx={sectionBodySx}>
                  <Box className="ref-group" sx={groupSx}>
                    <Typography component="h5" sx={groupTitleSx}>
                      Referral
                    </Typography>
                    <ExtractedField
                      name="reason"
                      label="Reason for Referral"
                      confidence={fieldConfidence('reason')}
                      control={control}
                    />
                    <ExtractedField
                      name="diagnosis"
                      label="Diagnosis Codes"
                      confidence={fieldConfidence('diagnosis')}
                      control={control}
                    />
                  </Box>

                </Box>
              </Box>

              <Box component="section" sx={sectionSx}>
                <Typography component="h4" sx={sectionTitleSx}>
                  Insurance Details
                </Typography>
                <Box sx={sectionBodySx}>
                  <Box className="ref-group" sx={groupSx}>
                    {/* Update: the fax's reading beside the desk's correction, whenever the fax had any insurance. */}
                    <Box sx={groupHeadRowSx}>
                      <Typography component="h5" sx={groupTitleSx}>
                        Policy
                      </Typography>
                      {/* Update button hidden for now; the dialog below still works when it comes back.
                      {faxHasInsurance ? (
                        <CustomButton variant="outline" size="sm" sx={buttonSm} onClick={() => setUpdating(true)}>
                          Update
                        </CustomButton>
                      ) : null}
                      */}
                    </Box>
                    {/* Said only when the fax's payer was found in the payer list (or the desk updated it). */}
                    {updatedNote || insurerHint ? (
                      <Box sx={matchNoteSx(updatedNote ? 'payerId' : payerMatch)} role="status">
                        <MaterialSymbol name="check_circle" size={16} />
                        <Typography component="span" sx={{ fontSize: 12 }}>{updatedNote ?? insurerHint}</Typography>
                      </Box>
                    ) : null}
                    <Box sx={gridSx(3)}>
                      {/* The payer first — its type narrows the search, its ID confirms the pick. */}
                      <ExtractedField name="payerType" label="Payer Type" control={control}>
                        <Controller
                          name="payerType"
                          control={control}
                          render={({ field }) => (
                            <CustomSelect
                              name={field.name}
                              placeholder="Select"
                              items={toSelectItems(allPayerTypes(field.value))}
                              value={field.value}
                              onChange={(event) => {
                                field.onChange(event.target.value);
                                // As on Add Patient: a type change must not leave a payer of the old type behind.
                                if (insurer !== OTHER_PAYER) {
                                  setValue('insurer', '');
                                  setValue('insurerName', '');
                                  setValue('insurerPayerId', '');
                                }
                                setInsurerSearch('');
                              }}
                            />
                          )}
                        />
                      </ExtractedField>
                      <ExtractedField
                        name="insurer"
                        label="Insurance Name"
                        required={insured}
                        confidence={fieldConfidence('insurer')}
                        control={control}
                      >
                        <Controller
                          name="insurer"
                          control={control}
                          render={({ field }) => (
                            // The picked payer's Insurance ID on hover — the box shows its name.
                            <Tooltip title={insurer && insurer !== OTHER_PAYER && insurerPayerId ? `Insurance ID: ${insurerPayerId}` : ''} placement="top-start">
                            <Box>
                            <CustomAutoComplete
                              key={payerType}
                              options={insurerOptions}
                              value={field.value}
                              onChange={(key) => {
                                const payer = insurers.payers.find((row) => row.uuid === key);
                                field.onChange(key);
                                setValue('insurerName', payer?.name ?? '');
                                setValue('insurerPayerId', payer?.payer_id ?? '');
                              }}
                              onInputChange={setInsurerSearch}
                              loading={insurers.loading}
                              placeholder="Select"
                              noOptionsText="No insurers match"
                              ariaLabel="Insurance Name"
                            />
                            </Box>
                            </Tooltip>
                          )}
                        />
                      </ExtractedField>
                      {/* "Other": the card's Payer ID typed; a listed payer brings its own. */}
                      {insurer === OTHER_PAYER ? (
                        <ExtractedField name="otherPayerId" label="Payer ID" required control={control} notOnFax={notOnFax('payerId')} />
                      ) : (
                        <Echo label="Payer ID" value={insurerPayerId} />
                      )}
                      {insurer === OTHER_PAYER ? (
                        <ExtractedField name="otherPayerName" label="Other Insurance Name" required control={control} />
                      ) : null}
                      <ExtractedField
                        name="memberId"
                        label="Member ID"
                        required={insured}
                        confidence={fieldConfidence('memberId')}
                        control={control}
                        notOnFax={notOnFax('memberId')}
                      />
                      <ExtractedField
                        name="groupNumber"
                        label="Group Number"
                        confidence={fieldConfidence('groupNumber')}
                        control={control}
                        notOnFax={notOnFax('groupNumber')}
                      />
                      <ExtractedField
                        name="coverageOrder"
                        label="Coverage Order"
                        control={control}
                        items={toSelectItems(COVERAGE_ORDER_OPTIONS)}
                      />
                      <DateField name="effectiveStart" label="Effective Start Date" control={control} notOnFax={notOnFax('effectiveStart')} />
                      <DateField name="effectiveEnd" label="Effective End Date" control={control} />
                      <ExtractedField
                        name="relationshipToInsured"
                        label="Patient Relationship To Insured"
                        required={insured}
                        confidence={fieldConfidence('relationshipToInsured')}
                        control={control}
                        items={toSelectItems(RELATIONSHIP_TO_INSURED_OPTIONS)}
                      />
                      {relationshipToInsured === 'Other' ? (
                        <ExtractedField name="relationshipOther" label="Relationship" required control={control} />
                      ) : null}
                    </Box>
                  </Box>

                  <Box className="ref-group" sx={groupSx}>
                    <Typography component="h5" sx={groupTitleSx}>
                      Subscriber
                    </Typography>
                    <Box sx={gridSx(4)}>
                      {subscriberIsOther ? (
                        <>
                          <ExtractedField
                            name="subscriberFirst"
                            label="Subscriber First Name"
                            required
                            confidence={fieldConfidence('subscriberFirst')}
                            control={control}
                            notOnFax={notOnFax('subscriberFirst')}
                          />
                          <ExtractedField
                            name="subscriberLast"
                            label="Subscriber Last Name"
                            required
                            confidence={fieldConfidence('subscriberLast')}
                            control={control}
                            notOnFax={notOnFax('subscriberLast')}
                          />
                          <DateField name="subscriberDob" label="Subscriber Date of Birth" control={control} disableFuture notOnFax={notOnFax('subscriberDob')} />
                          <ExtractedField
                            name="subscriberSex"
                            label="Subscriber Sex"
                            control={control}
                            items={toSelectItems(SUBSCRIBER_SEX_OPTIONS)}
                          />
                        </>
                      ) : (
                        <>
                          {/* "Self": the patient's own details, read-only, as on Add Patient. */}
                          <Echo label="Subscriber First Name" value={firstName} />
                          <Echo label="Subscriber Last Name" value={lastName} />
                          <Echo label="Subscriber Date of Birth" value={dob ? formatDate(dob) : ''} />
                          <Echo label="Subscriber Sex" value={gender} />
                        </>
                      )}
                    </Box>
                    {subscriberIsOther ? (
                      <>
                        <Controller
                          name="subscriberSameAddress"
                          control={control}
                          render={({ field }) => (
                            <CustomCheckbox
                              label="Address same as patient"
                              checked={field.value}
                              onChange={(checked) => field.onChange(checked)}
                            />
                          )}
                        />
                        {subscriberSameAddress ? null : (
                          <Box sx={gridSx(4)}>
                            <ExtractedField name="subscriberAddress1" label="Address Line 1" required control={control} placeholder="Street Address" />
                            <ExtractedField name="subscriberAddress2" label="Address Line 2" control={control} placeholder="Apt, Suite, Unit (Optional)" />
                            <ExtractedField name="subscriberCity" label="City" required control={control} />
                            <ExtractedField
                              name="subscriberState"
                              label="State"
                              required
                              control={control}
                              items={toSelectItems(US_STATE_OPTIONS)}
                              searchable
                            />
                            <ExtractedField name="subscriberZip" label="ZIP Code" required control={control} zipCode />
                          </Box>
                        )}
                      </>
                    ) : null}
                  </Box>
                </Box>
              </Box>
            </Box>

            <Box sx={patFootSx}>
              {doneNote ? (
                <Typography sx={doneNoteSx}>
                  <MaterialSymbol name="check_circle" size={16} color={palette.positive['70']} />
                  {doneNote}
                </Typography>
              ) : null}
              <CustomButton variant="outline" size="md" sx={buttonMd} onClick={onClose}>
                Cancel
              </CustomButton>
              <CustomButton
                variant="primary"
                size="md"
                sx={buttonMd}
                type="submit"
                loading={looking}
                disabled={Boolean(doneNote)}
              >
                Continue
              </CustomButton>
            </Box>
          </Box>

          {docPanel ? (
            <Box sx={patDocSx}>{docPanel}</Box>
          ) : (
          <Box sx={patDocSx}>
            <Box sx={patDocBarSx}>
              <CustomButton
                variant="text"
                size="sm"
                sx={buttonSmIconOnly}
                aria-label="Previous document"
                disabled={index === 0}
                onClick={() => setPage(Math.max(0, index - 1))}
              >
                <MaterialSymbol name="chevron_left" size={18} />
              </CustomButton>
              <Box component="span" sx={vcountSx}>
                Document {index + 1} of {pages.length}
              </Box>
              <CustomButton
                variant="text"
                size="sm"
                sx={buttonSmIconOnly}
                aria-label="Next document"
                disabled={index >= pages.length - 1}
                onClick={() => setPage(Math.min(pages.length - 1, index + 1))}
              >
                <MaterialSymbol name="chevron_right" size={18} />
              </CustomButton>
              <Box sx={{ flex: 1 }} />
              <Box component="span" sx={vcountSx}>
                {doc.title}
              </Box>
            </Box>
            <Box component="pre" sx={patDocTextSx}>
              {doc.text}
            </Box>
          </Box>
          )}
        </Box>
      )}

      {updating ? (
        <InsuranceUpdateDialog
          fax={faxInsurance}
          initial={{
            ...getValues(),
            insurerPayerType: '',
          }}
          onCancel={() => setUpdating(false)}
          onApply={(next, changes) => {
            const set = { shouldDirty: true, shouldValidate: true } as const;
            setValue('insurer', next.insurer, set);
            setValue('insurerName', next.insurerName, set);
            setValue('insurerPayerId', next.insurerPayerId, set);
            setValue('otherPayerId', next.otherPayerId, set);
            setValue('otherPayerName', next.otherPayerName, set);
            setValue('memberId', next.memberId, set);
            setValue('groupNumber', next.groupNumber, set);
            // A newly picked listed payer brings its type, so the Insurance Name search stays on it.
            if (next.insurerPayerType) setValue('payerType', next.insurerPayerType, set);
            const payer = next.insurer === OTHER_PAYER
              ? `Other — ${next.otherPayerName} (Insurance ID ${next.otherPayerId})`
              : `${next.insurerName}${next.insurerPayerId ? ` (Insurance ID ${next.insurerPayerId})` : ''}`;
            setUpdatedNote(
              changes
                ? `Updated by you: ${payer}, Member ID ${next.memberId}. ${changes} field${changes === 1 ? '' : 's'} differ from the fax${insurerRead ? `, which said “${insurerRead}”` : ''}.`
                : `Checked by you: ${payer} — the same as the fax.`,
            );
            setUpdating(false);
          }}
        />
      ) : null}

      {dialog === 'match' ? (
        <MatchDialog
          candidates={candidates}
          firstName={firstName}
          lastName={lastName}
          dob={dob}
          onCancel={() => setDialog(null)}
          onCreateNew={() => setDialog('newPatient')}
          onUse={(mrn) => {
            openClassify(`Merged into MRN ${mrn}.`);
          }}
        />
      ) : null}

      {dialog === 'newPatient' ? (
        <NewPatientDialog
          name={fullName}
          dob={dob ? dob.split('T')[0] : ''}
          phone={phone}
          onCancel={() => setDialog(null)}
          onContinue={() => openClassify(`New profile created for ${fullName}.`)}
        />
      ) : null}

      {dialog === 'override' && chart && onMerge ? (
        <OverridePatientDialog
          chart={chart}
          values={getValues()}
          matchedBy={matchedBy}
          busy={saving}
          onCancel={() => setDialog(null)}
          onConfirm={(useReferralInsurance) => save(() => onMerge(chart, getValues(), useReferralInsurance))}
        />
      ) : null}

      {dialog === 'preview' && onCreatePatient ? (
        <CreatePatientPreviewDialog
          values={getValues()}
          busy={saving}
          onBack={() => setDialog(null)}
          onCreate={() => save(() => onCreatePatient(getValues()))}
        />
      ) : null}

      {dialog === 'classify' ? (
        <ClassifyDialog
          detected={new Set(extract?.documents ?? [])}
          onBack={() => setDialog(null)}
          onAdd={finish}
          onEmpty={() => onWarn(msg.selectOne)}
        />
      ) : null}
    </Box>
  );
}
