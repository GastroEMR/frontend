import { Fragment, useEffect, useState } from 'react';
import { Box, IconButton, Typography } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import ContentCopyOutlinedIcon from '@mui/icons-material/ContentCopyOutlined';
import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useFieldArray, useForm, useWatch } from 'react-hook-form';
import {
  CustomButton,
  CustomCheckbox,
  CustomDrawer,
  CustomLabel,
  MaterialSymbol,
  SignatureUpload,
  TimePickerField,
} from '../../../../components/common';
import { RHFInput, RHFSelect, RHFTextArea } from '../../../../components/common/rhf-wrappers';
import { readPendingImage } from '../../../../lib/pending-image';
import { getSettingsPracticeProfilesLogoRetrieveUrl } from '../../../../sdk/settings-practice-profiles';
import { palette } from '../../../../theme/palette';
import { WEEKDAYS } from '../../constants/appointment-constants/availability-constants';
import {
  ID_QUALIFIER_OPTIONS,
  PLACE_OF_SERVICE_OPTIONS,
  PRACTICE_INFO_MAX_LENGTH,
  PRACTICE_NAME_MAX_LENGTH,
  SPECIALTY_OPTIONS,
  TAX_ID_TYPE_OPTIONS,
  TIME_ZONE_OPTIONS,
} from '../../constants/practice-constants/practice-constants';
import SettingsFormSection from '../settings-form-section';
import SettingsStateSelect from '../settings-state-select';
import { getApiErrorMessage } from '../../../../api/error-message';
import type { PracticeProfileDraft } from '../../hooks/practice-hooks/practice-use-profiles';
import { DrawerFormFooter } from '../../../../components/common';
import type { PracticeProfile, Weekday } from '../../types';
import {
  buildEditPracticeProfileSchema,
  type EditPracticeProfileFormValues,
} from './edit-practice-profile-schema';

export interface EditPracticeProfileDrawerProps {
  open: boolean;
  onClose: () => void;
  profile: PracticeProfile;
  /**
   * Saves the draft. Rejects if the API refuses it, which is what keeps the
   * drawer open with the reason on screen rather than closing on a failure.
   */
  onSave: (draft: PracticeProfileDraft) => Promise<void>;
}

/** The responsive grid every field row in this form sits on. */
const FIELD_GRID = {
  display: 'grid',
  gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))', lg: 'repeat(3, minmax(0, 1fr))' },
  gap: 2,
};

/** The free-text billing identifiers, in the order the profile view lists them. */
const BILLING_FIELDS = [
  { name: 'billingType', label: 'Billing Type', placeholder: 'Facility or Professional', maxLength: 32 },
  { name: 'claimForm', label: 'Claim Form', placeholder: 'e.g. UB-04 (837I)', maxLength: 64 },
  { name: 'feeSchedule', label: 'Fee Schedule', placeholder: 'Fee schedule', maxLength: 120 },
  { name: 'taxonomyCode', label: 'Taxonomy Code', placeholder: 'e.g. 207RG0100X', maxLength: 120 },
  { name: 'taxId', label: 'Tax ID', placeholder: '00-0000000', maxLength: 32 },
  { name: 'cmsCertificationNumber', label: 'CMS Certification Number', placeholder: 'Ambulatory surgery centres only', maxLength: 32 },
  { name: 'cliaNumber', label: 'CLIA Number', placeholder: 'Entities running a lab only', maxLength: 32 },
] as const;

/** Address fields are their own three-across group inside a bordered block. */
function AddressFields({
  control,
  prefix,
  disabled,
  required = false,
}: {
  control: ReturnType<typeof useForm<EditPracticeProfileFormValues>>['control'];
  prefix: 'physicalAddress' | 'billingAddress';
  disabled?: boolean;
  /** Stars the four parts a complete address needs. */
  required?: boolean;
}) {
  return (
    <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(3, 1fr)' }, gap: 2 }}>
      <Box sx={{ gridColumn: { sm: 'span 2' } }}>
        <CustomLabel label="Address Line 1" isRequired={required} />
        <RHFInput<EditPracticeProfileFormValues>
          name={`${prefix}.addressLine1`}
          control={control}
          placeholder="Street Address"
          disableField={disabled}
          bgWhite
        />
      </Box>
      <Box>
        <CustomLabel label="Address Line 2" />
        <RHFInput<EditPracticeProfileFormValues>
          name={`${prefix}.addressLine2`}
          control={control}
          placeholder="Suite, building, etc."
          disableField={disabled}
          bgWhite
        />
      </Box>
      <Box>
        <CustomLabel label="City" isRequired={required} />
        <RHFInput<EditPracticeProfileFormValues>
          name={`${prefix}.city`}
          control={control}
          placeholder="City"
          disableField={disabled}
          bgWhite
        />
      </Box>
      <Box>
        <CustomLabel label="State" isRequired={required} />
        <SettingsStateSelect<EditPracticeProfileFormValues>
          name={`${prefix}.state`}
          control={control}
          isDisabled={disabled}
          required={required}
        />
      </Box>
      <Box>
        <CustomLabel label="ZIP" isRequired={required} />
        <RHFInput<EditPracticeProfileFormValues>
          name={`${prefix}.zip`}
          control={control}
          placeholder="00000"
          // Masked, not merely length-capped: `maxLength` alone let letters in
          // and never wrote the `12345-6789` dash the other address forms store.
          zipCode
          disableField={disabled}
          bgWhite
        />
      </Box>
    </Box>
  );
}

/** One profile -> the form's own shape. */
const valuesFrom = (profile: PracticeProfile): EditPracticeProfileFormValues => ({
  logoUrl: profile.logoUrl ?? '',
  name: profile.name,
  specialty: profile.specialty,
  contactNumber: profile.contactNumber,
  contactPerson: profile.contactPerson,
  placeOfService: profile.placeOfService,
  email: profile.email,
  website: profile.website,
  timeZone: profile.timeZone,
  groupNpi: profile.groupNpi,
  faxNumber: profile.faxNumber,
  ehrSystem: profile.ehrSystem,
  information: profile.information,
  billingType: profile.billingType,
  claimForm: profile.claimForm,
  feeSchedule: profile.feeSchedule,
  taxonomyCode: profile.taxonomyCode,
  taxId: profile.taxId,
  taxIdType: profile.taxIdType,
  cmsCertificationNumber: profile.cmsCertificationNumber,
  cliaNumber: profile.cliaNumber,
  acceptsAssignment: profile.acceptsAssignment,
  idQualifiers: profile.idQualifiers.map((entry) => ({ ...entry })),
  physicalAddress: { addressLine2: '', ...profile.physicalAddress },
  billingSameAsPhysical: profile.billingSameAsPhysical,
  billingAddress: { addressLine2: '', ...profile.billingAddress },
  officeHours: profile.officeHours.map((entry) => ({ ...entry })),
});

/**
 * Edit form for one practice profile, in a right-hand drawer.
 *
 * Sectioned rather than run as one flat grid: this is thirty-odd fields covering
 * four unrelated subjects, and a wall of inputs gives the reader no way to find
 * the one they opened the drawer to change.
 *
 * Mounted with the profile's id as its `key`, so switching entities remounts the
 * form with fresh defaults — `CustomDrawer` keeps its children mounted, and
 * resetting from an effect would render the other profile's values once first.
 */
export default function EditPracticeProfileDrawer({
  open,
  onClose,
  profile,
  onSave,
}: EditPracticeProfileDrawerProps) {
  const [saveError, setSaveError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const {
    control,
    handleSubmit,
    getValues,
    setValue,
    reset,
    formState: { isDirty },
  } = useForm<EditPracticeProfileFormValues>({
    resolver: zodResolver(buildEditPracticeProfileSchema()),
    defaultValues: valuesFrom(profile),
    // Re-validate as the user fixes a field, so a corrected NPI clears its error
    // without waiting for another submit.
    mode: 'onTouched',
  });

  const qualifiers = useFieldArray({ control, name: 'idQualifiers' });
  const officeHours = useWatch({ control, name: 'officeHours' });
  const billingSameAsPhysical = useWatch({ control, name: 'billingSameAsPhysical' });
  const information = useWatch({ control, name: 'information' }) ?? '';

  /*
   * "Same as physical" copies the address across and locks the fields, rather
   * than only setting a flag. A checkbox that leaves a stale billing address
   * visible underneath is the kind of thing that gets a claim posted to the
   * wrong place — what is on screen should be what will be saved.
   */
  const handleSameAsPhysical = (checked: boolean) => {
    setValue('billingSameAsPhysical', checked, { shouldDirty: true });
    if (checked) {
      setValue('billingAddress', getValues('physicalAddress'), {
        shouldDirty: true,
        shouldValidate: true,
      });
    }
  };

  /** Copies the first open day's hours onto every other open day. */
  const copyFirstOpenDay = () => {
    const hours = getValues('officeHours');
    const source = hours.find((entry) => entry.isOpen);
    if (!source) return;

    hours.forEach((entry, index) => {
      // Only days already switched on: filling in a closed day would look like
      // the copy had opened it.
      if (!entry.isOpen || entry.day === source.day) return;
      setValue(`officeHours.${index}.openTime`, source.openTime, { shouldDirty: true });
      setValue(`officeHours.${index}.closeTime`, source.closeTime, { shouldDirty: true });
    });
  };

  /* Back to the record whenever the drawer is shut: it stays mounted between
   * opens under the same `key`, so a cancelled draft would otherwise still be
   * in the boxes next time — and after a save, the refetched profile arrives
   * while it is closed, so this is also what puts the saved values in. Only
   * while shut, or a background refetch would wipe an edit in progress. */
  useEffect(() => {
    if (!open) reset(valuesFrom(profile));
  }, [open, profile, reset]);

  const requestClose = () => {
    setSaveError(null);
    onClose();
  };

  const submit = handleSubmit(async (values) => {
    setSaveError(null);
    setIsSaving(true);

    try {
      await onSave({
        name: values.name,
        specialty: values.specialty,
        groupNpi: values.groupNpi,
        website: values.website,
        contactNumber: values.contactNumber,
        faxNumber: values.faxNumber,
        email: values.email,
        contactPerson: values.contactPerson,
        timeZone: values.timeZone,
        ehrSystem: values.ehrSystem,
        information: values.information,
        appointmentTypeCount: profile.appointmentTypeCount,
        // A `blob:` preview until now — read into the payload, so the profile
        // and its logo are saved in one request.
        logoUrl: await readPendingImage(values.logoUrl, { maxEdge: 512 }),
        physicalAddress: values.physicalAddress,
        // Resolved on the way out, so the stored record is never a flag pointing
        // at an address that no longer matches it.
        billingAddress: values.billingSameAsPhysical
          ? values.physicalAddress
          : values.billingAddress,
        billingSameAsPhysical: values.billingSameAsPhysical,
        // Half-filled rows are dropped rather than saved as fragments.
        idQualifiers: values.idQualifiers.filter((entry) => entry.qualifier && entry.number),
        officeHours: values.officeHours.map((entry) => ({
          day: entry.day as Weekday,
          isOpen: entry.isOpen,
          openTime: entry.openTime,
          closeTime: entry.closeTime,
        })),
        billingType: values.billingType,
        claimForm: values.claimForm,
        placeOfService: values.placeOfService,
        feeSchedule: values.feeSchedule,
        taxonomyCode: values.taxonomyCode,
        taxId: values.taxId,
        taxIdType: values.taxIdType,
        cmsCertificationNumber: values.cmsCertificationNumber,
        cliaNumber: values.cliaNumber,
        acceptsAssignment: values.acceptsAssignment,
      });
    } catch (error) {
      // Stay open with the reason on screen. Closing on a rejection loses both
      // the message and everything the user typed.
      setSaveError(getApiErrorMessage(error, 'Could not save the practice profile.'));
      return;
    } finally {
      setIsSaving(false);
    }

    onClose();
  });

  return (
    <CustomDrawer
      open={open}
      title="Edit Practice Profile"
      onClose={requestClose}
      // Wider than the record drawers elsewhere: this form is three fields
      // across at full width, and squeezing it to 480 would stack every row.
      drawerWidth={{ xs: '100vw', sm: '92vw', md: '860px', lg: '960px' }}
    >
      <Box
        component="form"
        onSubmit={submit}
        noValidate
        sx={{
          display: 'flex',
          flexDirection: 'column',
          height: '100%',
          minHeight: 0,
          overflow: 'hidden',
        }}
      >
        {/* Scroller outside, stack inside — one box doing both makes the cards
            flex items, which shrink instead of scrolling. */}
        <Box sx={{ flex: 1, minHeight: 0, overflowY: 'auto', px: 0.25, mx: -0.25 }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5, pb: 1 }}>
          <SettingsFormSection title="Practice">
            {/* Above the name, as the user drawer leads with its picture. The
                same landscape picker the print configuration uses for the
                logo: a logo is not a portrait, and a circle would crop it. */}
            <Box sx={{ mb: 2 }}>
              <CustomLabel label="Practice Logo" />
              <Controller
                name="logoUrl"
                control={control}
                render={({ field }) => (
                  <SignatureUpload
                    value={field.value}
                    onChange={field.onChange}
                    path={getSettingsPracticeProfilesLogoRetrieveUrl(profile.id)}
                    emptyLabel="Upload the practice logo"
                    imageAlt="Practice logo"
                    canDraw={false}
                  />
                )}
              />
            </Box>

            <Box sx={FIELD_GRID}>
              <Box>
                <CustomLabel label="Practice Name" isRequired />
                <RHFInput<EditPracticeProfileFormValues>
                  name="name"
                  control={control}
                  placeholder="Practice name"
                  maxLength={PRACTICE_NAME_MAX_LENGTH}
                  autoComplete="off"
                  bgWhite
                />
              </Box>
              <Box>
                <CustomLabel label="Specialty Type" isRequired />
                <RHFSelect<EditPracticeProfileFormValues> enableDeselect={false}
                  name="specialty"
                  control={control}
                  placeholder="Select"
                  items={SPECIALTY_OPTIONS}
                  bgWhite
                  fontSize="14px"
                />
              </Box>
              <Box>
                <CustomLabel label="Place of Service" isRequired />
                <RHFSelect<EditPracticeProfileFormValues> enableDeselect={false}
                  name="placeOfService"
                  control={control}
                  placeholder="Select"
                  items={PLACE_OF_SERVICE_OPTIONS}
                  bgWhite
                  fontSize="14px"
                />
              </Box>
            </Box>
          </SettingsFormSection>

          <SettingsFormSection title="Contact">
            <Box sx={FIELD_GRID}>
              <Box>
                <CustomLabel label="Contact Number" />
                <RHFInput<EditPracticeProfileFormValues>
                  name="contactNumber"
                  control={control}
                  placeholder="(701) 555-0144"
                  phone
                  bgWhite
                />
              </Box>
              <Box>
                <CustomLabel label="Fax Number" />
                <RHFInput<EditPracticeProfileFormValues>
                  name="faxNumber"
                  control={control}
                  placeholder="(701) 555-0145"
                  phone
                  bgWhite
                />
              </Box>
              <Box>
                <CustomLabel label="Contact Person" />
                <RHFInput<EditPracticeProfileFormValues>
                  name="contactPerson"
                  control={control}
                  placeholder="Who to ask for"
                  bgWhite
                />
              </Box>
              <Box>
                <CustomLabel label="Email Id" />
                <RHFInput<EditPracticeProfileFormValues>
                  name="email"
                  control={control}
                  placeholder="reception@practice.example"
                  autoComplete="off"
                  mask="email"
                  bgWhite
                />
              </Box>
              <Box>
                <CustomLabel label="Website" />
                <RHFInput<EditPracticeProfileFormValues>
                  name="website"
                  control={control}
                  placeholder="www.practice.example"
                  autoComplete="off"
                  bgWhite
                />
              </Box>
              {/* Time Zone is hidden for now; its saved value is still submitted. */}
              <Box sx={{ display: 'none' }}>
                <CustomLabel label="Time Zone" />
                <RHFSelect<EditPracticeProfileFormValues> enableDeselect={false}
                  name="timeZone"
                  control={control}
                  placeholder="Select"
                  items={TIME_ZONE_OPTIONS}
                  bgWhite
                  fontSize="14px"
                />
              </Box>
              <Box>
                <CustomLabel label="EHR System" />
                <RHFInput<EditPracticeProfileFormValues>
                  name="ehrSystem"
                  control={control}
                  placeholder="EHR system"
                  maxLength={100}
                  bgWhite
                />
              </Box>
            </Box>
          </SettingsFormSection>

          <SettingsFormSection
            title="Identifiers"
            action={
              <CustomButton
                variant="text"
                size="sm"
                icon={<AddIcon sx={{ fontSize: 16 }} />}
                onClick={() =>
                  qualifiers.append({ id: `qualifier-${qualifiers.fields.length + 1}`, qualifier: '', number: '' })
                }
              >
                Add identifier
              </CustomButton>
            }
          >
            <Box sx={{ ...FIELD_GRID, mb: 2 }}>
              <Box>
                <CustomLabel label="Group NPI" />
                <RHFInput<EditPracticeProfileFormValues>
                  name="groupNpi"
                  control={control}
                  placeholder="10 digits"
                  // Digits only at the field, so it cannot take input the
                  // schema is only going to reject.
                  isNumeric
                  maxLength={10}
                  bgWhite
                />
              </Box>
            </Box>

            <Typography sx={{ mb: 1, fontSize: 13, fontWeight: 500, color: palette.text.primary }}>
              Other identifiers
            </Typography>

            {qualifiers.fields.length === 0 ? (
              <Typography sx={{ fontSize: 13, color: palette.text.secondary, mb: 1 }}>
                None. Add one if a payer knows this practice by a second number.
              </Typography>
            ) : (
              qualifiers.fields.map((row, index) => (
                <Box
                  key={row.id}
                  sx={{
                    display: 'grid',
                    gridTemplateColumns: { xs: '1fr', sm: 'minmax(0, 1fr) minmax(0, 1fr) 44px' },
                    gap: 1.5,
                    alignItems: 'start',
                    mb: 1.5,
                  }}
                >
                  <RHFSelect<EditPracticeProfileFormValues>
                    name={`idQualifiers.${index}.qualifier`}
                    control={control}
                    placeholder="Select"
                    items={ID_QUALIFIER_OPTIONS}
                    bgWhite
                    fontSize="14px"
                  />
                  <RHFInput<EditPracticeProfileFormValues>
                    name={`idQualifiers.${index}.number`}
                    control={control}
                    placeholder="Enter number"
                    bgWhite
                  />
                  <IconButton
                    onClick={() => qualifiers.remove(index)}
                    aria-label="Remove this identifier"
                    sx={{ color: palette.negative.main, height: 44 }}
                  >
                    <MaterialSymbol name="delete" size={20} />
                  </IconButton>
                </Box>
              ))
            )}
          </SettingsFormSection>

          <SettingsFormSection title="Address">
            <Box
              sx={{
                p: 2,
                mb: 2,
                borderRadius: '10px',
                border: `1px solid ${palette.neutral['10']}`,
              }}
            >
              <Typography sx={{ mb: 1.5, fontSize: 13, fontWeight: 600 }}>
                Physical Address
              </Typography>
              <AddressFields control={control} prefix="physicalAddress" required />
            </Box>

            <Box sx={{ p: 2, borderRadius: '10px', border: `1px solid ${palette.neutral['10']}` }}>
              <Box
                sx={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  gap: 2,
                  mb: 1.5,
                }}
              >
                <Typography sx={{ fontSize: 13, fontWeight: 600 }}>Billing Address</Typography>
                <CustomCheckbox
                  checked={billingSameAsPhysical}
                  onChange={handleSameAsPhysical}
                  label="Same as physical address"
                />
              </Box>

              {/* Copied and locked rather than merely flagged, so what is on
                  screen is what will be saved. */}
              <AddressFields
                control={control}
                prefix="billingAddress"
                disabled={billingSameAsPhysical}
                required
              />
            </Box>
          </SettingsFormSection>

          <SettingsFormSection
            title="Practice Office Hours"
            action={
              <CustomButton
                variant="text"
                size="sm"
                icon={<ContentCopyOutlinedIcon sx={{ fontSize: 15 }} />}
                onClick={copyFirstOpenDay}
                aria-label="Copy first open day to the rest"
              >
                {/* Short on a phone, where the full sentence squeezed the section title into three lines. */}
                <Box component="span" sx={{ display: { xs: 'none', sm: 'inline' } }}>Copy first open day to the rest</Box>
                <Box component="span" sx={{ display: { xs: 'inline', sm: 'none' } }}>Copy to rest</Box>
              </CustomButton>
            }
          >

            {WEEKDAYS.map((weekday, index) => {
              const entry = officeHours?.[index];
              const isOpen = entry?.isOpen ?? false;

              return (
                <Box
                  key={weekday.id}
                  sx={{
                    display: 'grid',
                    gridTemplateColumns: { xs: '1fr', sm: '150px minmax(0, 1fr) minmax(0, 1fr)' },
                    gap: 1.5,
                    alignItems: 'center',
                    py: 0.75,
                  }}
                >
                  <Controller
                    name={`officeHours.${index}.isOpen`}
                    control={control}
                    render={({ field }) => (
                      <CustomCheckbox
                        checked={field.value}
                        onChange={field.onChange}
                        label={weekday.label}
                      />
                    )}
                  />

                  {/* Disabled rather than hidden when closed: the times are
                      kept, so a day switched back on returns to what it was. */}
                  <Controller
                    name={`officeHours.${index}.openTime`}
                    control={control}
                    render={({ field, fieldState }) => (
                      <TimePickerField
                        value={field.value}
                        onChange={field.onChange}
                        disabled={!isOpen}
                        fontSize="14px"
                        showClearIcon={false}
                        hasError={!!fieldState.error}
                        errorMessage={fieldState.error?.message}
                      />
                    )}
                  />
                  <Controller
                    name={`officeHours.${index}.closeTime`}
                    control={control}
                    render={({ field, fieldState }) => (
                      <TimePickerField
                        value={field.value}
                        onChange={field.onChange}
                        disabled={!isOpen}
                        fontSize="14px"
                        showClearIcon={false}
                        hasError={!!fieldState.error}
                        errorMessage={fieldState.error?.message}
                      />
                    )}
                  />
                </Box>
              );
            })}
          </SettingsFormSection>

          {/* Place of Service stays in the Practice card: it is the one of
              these with a choice list, and it sits beside the specialty. */}
          <SettingsFormSection title="Billing">
            <Box sx={FIELD_GRID}>
              {BILLING_FIELDS.map(({ name, label, placeholder, maxLength }) => (
                <Fragment key={name}>
                  <Box>
                    <CustomLabel label={label} />
                    <RHFInput<EditPracticeProfileFormValues>
                      name={name}
                      control={control}
                      placeholder={placeholder}
                      maxLength={maxLength}
                      bgWhite
                    />
                  </Box>
                  {/* Beside the number it qualifies: the claim sends both. */}
                  {name === 'taxId' && (
                    <Box>
                      <CustomLabel label="Tax ID Type" isRequired />
                      <RHFSelect<EditPracticeProfileFormValues> enableDeselect={false}
                        name="taxIdType"
                        control={control}
                        placeholder="Select"
                        items={TAX_ID_TYPE_OPTIONS}
                        bgWhite
                        fontSize="14px"
                      />
                    </Box>
                  )}
                </Fragment>
              ))}
              <Box sx={{ alignSelf: 'end', pb: 1.25 }}>
                <Controller
                  name="acceptsAssignment"
                  control={control}
                  render={({ field }) => (
                    <CustomCheckbox
                      checked={field.value}
                      onChange={field.onChange}
                      label="Accepts Assignment"
                    />
                  )}
                />
              </Box>
            </Box>
          </SettingsFormSection>

          <SettingsFormSection title="About">
            <CustomLabel label="Practice Information" />
            <RHFTextArea<EditPracticeProfileFormValues>
              name="information"
              control={control}
              placeholder="What this practice does, in a sentence or two..."
              minRow={4}
              maxRow={10}
              disableResize
            />
            {/* A live count rather than a hard stop: `CustomTextArea` takes no
                `maxLength`, and the limit is better shown while typing than
                discovered on submit. Matches the ICD-10 drawer. */}
            <Typography
              sx={{
                mt: 0.75,
                fontSize: 12,
                textAlign: 'right',
                color:
                  information.length > PRACTICE_INFO_MAX_LENGTH
                    ? palette.negative.main
                    : palette.text.secondary,
              }}
            >
              {information.length}/{PRACTICE_INFO_MAX_LENGTH}
            </Typography>
          </SettingsFormSection>
          </Box>
        </Box>

        <DrawerFormFooter
          error={saveError}
          isSaving={isSaving}
          saveLabel="Save changes"
          saveDisabled={!isDirty}
          onCancel={requestClose}
        />
      </Box>
    </CustomDrawer>

  );
}
