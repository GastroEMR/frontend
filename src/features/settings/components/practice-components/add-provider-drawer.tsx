import { useState } from 'react';
import { Box, Typography } from '@mui/material';
import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useFieldArray, useForm, useWatch } from 'react-hook-form';
import type { Path } from 'react-hook-form';
import dayjs from '../../../../lib/dayjs';
import {
  AvatarUpload,
  CustomCheckbox,
  CustomDrawer,
  CustomLabel,
  CustomMultiSelect,
  DatePickerField,
  SignatureUpload,
} from '../../../../components/common';
import { RHFInput, RHFSelect, RHFTextArea } from '../../../../components/common/rhf-wrappers';
import { readPendingImage } from '../../../../lib/pending-image';
import { getSettingsPracticeUsersAvatarRetrieveUrl, getSettingsPracticeUsersSignatureRetrieveUrl } from '../../../../sdk/settings-practice-users';
import { DATE_FORMAT, toIsoDate } from '../../../../lib/formatters';
import { palette } from '../../../../theme/palette';
import {
  ADDRESS_LABEL_OPTIONS,
  EMAIL_LABEL_OPTIONS,
  GENDER_OPTIONS,
  IDENTIFICATION_TYPE_OPTIONS,
  NAME_PREFIX_OPTIONS,
  NAME_SUFFIX_OPTIONS,
  PHONE_LABEL_OPTIONS,
  PROVIDER_NOTES_MAX_LENGTH,
  PROVIDER_TITLE_OPTIONS,
} from '../../constants/practice-constants/user-constants';
import { SPECIALTY_OPTIONS } from '../../constants/practice-constants/practice-constants';
import SettingsStateSelect from '../settings-state-select';
import { useActiveLocationOptions } from '../../hooks/practice-hooks/practice-use-location-options';
import { usePracticeRoleOptions } from '../../hooks/practice-hooks/practice-use-role-options';
import { getSession } from '../../../auth/auth-storage';
import OwnRoleHint from './own-role-hint';
import type { PracticeUser } from '../../types';
import SettingsFormSection from '../settings-form-section';
import { DrawerFormFooter } from '../../../../components/common';
import SettingsRepeaterCard from '../settings-repeater-card';
import { applyServerFieldErrors } from '../../../../lib/form-errors';
import { describeApiError } from '../../../../lib/api-error';
import { usePrefillOnOpen } from '../../hooks/practice-hooks/practice-use-prefill';
import KioskAccessSection from './kiosk-access-section';
import { buildAddProviderSchema, type AddProviderFormValues } from './user-form-schemas';

export interface AddProviderDrawerProps {
  open: boolean;
  onClose: () => void;
  /**
   * The provider being edited. Absent means creating a new one.
   *
   * One component for both — the fields are identical, and a second near-copy
   * would be the first thing to drift when one gains a field.
   */
  editing?: PracticeUser | null;
  /**
   * Persists the provider. The drawer stays open until this resolves, so a
   * rejection can be shown against the form that caused it rather than
   * disappearing with it.
   */
  onSave: (values: AddProviderFormValues) => Promise<void>;
  /** Off on My Profile: kiosk access is granted by an admin, never by yourself. */
  showKioskAccess?: boolean;
}

/*
  The practice's specialty list, the same one the practice profile offers —
  not the long clinical-role vocabulary. Specialty answers "which service line",
  which is a handful of options; the role list is thirty-odd jobs and picking a
  specialty out of it means scrolling past "Anesthesia Technician".
*/

/**
 * Three fields to a row, in every section that holds plain fields.
 *
 * One constant rather than the same object twice: the two cards looked
 * deliberate when they disagreed (five names across, three details) and just
 * read as two different forms stacked on each other.
 */
const FIELD_GRID_COLUMNS = {
  xs: '1fr',
  sm: 'repeat(2, minmax(0, 1fr))',
  md: 'repeat(3, minmax(0, 1fr))',
} as const;

const BLANK_ADDRESS = {
  id: 'address-1', label: 'Home', addressLine1: '', addressLine2: '', city: '', state: '', zip: '',
};
/** The address columns that are plain boxes; State and ZIP follow, typed. */
const ADDRESS_COLUMNS = [
  ['addressLine1', 'Address line 1'],
  ['addressLine2', 'Address line 2'],
  ['city', 'City'],
] as const;

const EMPTY_VALUES: AddProviderFormValues = {
  prefix: 'Dr.',
  firstName: '',
  middleName: '',
  lastName: '',
  suffix: 'MD',
  title: '',
  dateOfBirth: '',
  gender: '',
  specialty: '',
  status: 'active',
  accessRole: '',
  notes: '',
  isCertified: false,
  kioskAccess: false,
  kioskPin: '',
  kioskPinSet: false,
  avatarUrl: '',
  signatureUrl: '',
  // Each list opens with one blank row: an empty card with only a "+" makes the
  // user find the control before they can start, and every provider has at
  // least one of each of these.
  addresses: [BLANK_ADDRESS],
  contactNumbers: [{ id: 'phone-1', label: 'Mobile', value: '' }],
  emails: [{ id: 'email-1', label: 'Work', value: '' }],
  locations: [],
  identifications: [{ id: 'identification-1', label: 'NPI', value: '' }],
  licenses: [
    { id: 'license-1', taxonomyNumber: '', licenseNumber: '', startDate: '', endDate: '' },
  ],
};

/**
 * How long each kind of identifier is, where the length is fixed.
 *
 * `npi` and `dea` have their own columns server-side and are capped there; an
 * eleventh character typed into an NPI is a 400 on save, so the field simply
 * stops accepting one. Everything else falls back to the `code` mask's own cap.
 */
const IDENTIFICATION_MAX_LENGTH: Record<string, number> = { NPI: 10, DEA: 9 };

/**
 * The API's field names, as paths into this form.
 *
 * Mostly snake_case to camelCase, but three are not a rename at all: `npi` and
 * `dea` are *rows* in the Identifications list here, and `email` is the first
 * email row with anything in it — which is what the account is created under.
 * Without this the server's "no more than 10 characters" for an NPI would have
 * no box to sit under.
 */
const DIRECT_FIELDS: Record<string, Path<AddProviderFormValues>> = {
  first_name: 'firstName',
  middle_name: 'middleName',
  last_name: 'lastName',
  prefix: 'prefix',
  suffix: 'suffix',
  title: 'title',
  date_of_birth: 'dateOfBirth',
  gender: 'gender',
  specialty: 'specialty',
  status: 'status',
  access_role: 'accessRole',
  notes: 'notes',
  avatar_url: 'avatarUrl',
  signature_url: 'signatureUrl',
  locations: 'locations',
  kiosk_pin: 'kioskPin',
};

const formPathFor = (
  apiField: string,
  values: AddProviderFormValues,
): Path<AddProviderFormValues> | null => {
  if (DIRECT_FIELDS[apiField]) return DIRECT_FIELDS[apiField];

  const identificationLabel = { npi: 'NPI', dea: 'DEA' }[apiField];
  if (identificationLabel) {
    const index = values.identifications.findIndex((row) => row.label === identificationLabel);
    return index >= 0 ? (`identifications.${index}.value` as Path<AddProviderFormValues>) : null;
  }

  if (apiField === 'email') {
    const index = values.emails.findIndex((row) => row.value.trim());
    return index >= 0 ? (`emails.${index}.value` as Path<AddProviderFormValues>) : null;
  }

  return null;
};

/** Lists open with one blank row rather than an empty card holding only a "+". */
const orOneBlank = <T,>(rows: T[], blank: T): T[] => (rows.length > 0 ? rows : [blank]);

/** The record, as the form holds it. */
const valuesFrom = (user: PracticeUser): AddProviderFormValues => {
  const detail = user.provider;
  if (!detail) return EMPTY_VALUES;

  return {
    ...EMPTY_VALUES,
    prefix: detail.prefix,
    middleName: detail.middleName,
    suffix: detail.suffix,
    title: detail.title,
    dateOfBirth: detail.dateOfBirth,
    gender: detail.gender,
    specialty: detail.specialty,
    notes: detail.notes,
    isCertified: detail.isCertified,
    avatarUrl: user.avatarUrl ?? '',
    signatureUrl: detail.signatureUrl,
    firstName: user.firstName,
    lastName: user.lastName,
    status: user.status,
    accessRole: user.accessRole ?? '',
    kioskAccess: user.kioskAccess,
    // The server never gives access without a PIN, so access means one is on file.
    kioskPinSet: user.kioskAccess,
    locations: user.locations,
    addresses: orOneBlank(detail.addresses, EMPTY_VALUES.addresses[0]),
    contactNumbers: orOneBlank(detail.contactNumbers, EMPTY_VALUES.contactNumbers[0]),
    emails: orOneBlank(detail.emails, EMPTY_VALUES.emails[0]),
    identifications: orOneBlank(detail.identifications, EMPTY_VALUES.identifications[0]),
    licenses: orOneBlank(detail.licenses, EMPTY_VALUES.licenses[0]),
  };
};

/**
 * Onboarding form for one provider, in a wide right-hand drawer.
 *
 * One stack of full-width cards, read top to bottom: who the person is, then
 * the detail about them, then each list of things they can have several of.
 * The card owns the drawer's width and the fields divide it, three to a row in
 * every section — see `FIELD_GRID_COLUMNS`. The repeating lists set their own
 * count from the columns they carry, because those are fixed by the record:
 * an address is a type and a value, a licence is four things.
 *
 * It was two columns side by side, which meant every field was laid out in half
 * a drawer: a name box the width of an address, and a licence row folded
 * two-by-two so one licence stood as tall as the whole Identifications list.
 *
 * Asks only what is known on someone's first day. Credentialing, payer
 * enrolment, supervision and scope are not here — see `AddProviderFormValues`.
 */
export default function AddProviderDrawer({
  open,
  onClose,
  editing = null,
  onSave,
  showKioskAccess = true,
}: AddProviderDrawerProps) {
  const [isSaving, setIsSaving] = useState(false);
  /* The server owns email and NPI uniqueness, so its rejection is shown here
   * rather than guessed at by the form — the list is paginated and this client
   * has never seen every other provider. */
  const [submitError, setSubmitError] = useState<string | null>(null);

  /* The sites this person can be assigned to, from the API. Built here rather
   * than at module load, which is what kept this list on the mock array. */
  const { options: locationOptions } = useActiveLocationOptions();
  /* Clinical roles only — see `usePracticeRoleOptions`. */
  const { options: roleOptions } = usePracticeRoleOptions('clinical');
  /* Nobody changes their own role — the API refuses it too (KAN-2074). */
  const isSelf = Boolean(editing) && editing?.id === getSession()?.uuid;

  const {
    control,
    handleSubmit,
    reset,
    setError,
    formState: { isDirty },
  } = useForm<AddProviderFormValues>({
    resolver: zodResolver(buildAddProviderSchema()),
    defaultValues: EMPTY_VALUES,
    mode: 'onTouched',
  });

  usePrefillOnOpen(open, editing, isDirty, reset, valuesFrom, EMPTY_VALUES, () =>
    setSubmitError(null),
  );

  const addresses = useFieldArray({ control, name: 'addresses' });
  const contactNumbers = useFieldArray({ control, name: 'contactNumbers' });
  const emails = useFieldArray({ control, name: 'emails' });
  const identifications = useFieldArray({ control, name: 'identifications' });
  const licenses = useFieldArray({ control, name: 'licenses' });

  const notes = useWatch({ control, name: 'notes' }) ?? '';
  /* Each identification row caps its length by the type chosen beside it,
   * so the label has to be read as it changes rather than once. */
  const identificationRows = useWatch({ control, name: 'identifications' }) ?? [];

  /** Row ids only have to be unique within this form, not across sessions. */
  const rowId = (prefix: string, length: number) => `${prefix}-${length + 1}-${Date.now()}`;

  const requestClose = () => {
    setSubmitError(null);
    onClose();
  };

  const submit = handleSubmit(async (values) => {
    setSubmitError(null);
    setIsSaving(true);
    try {
      /* Both are `blob:` previews until now. Read into the payload so the
       * provider and their pictures are saved in one request — the API stores
       * the bytes and writes back the bucket URLs. */
      const [avatarUrl, signatureUrl] = await Promise.all([
        readPendingImage(values.avatarUrl, { maxEdge: 512 }),
        readPendingImage(values.signatureUrl, { maxEdge: 512 }),
      ]);

      await onSave({ ...values, avatarUrl, signatureUrl });
      onClose();
    } catch (error) {
      /* Field rejections go under their own boxes. The footer only speaks for
         what could not be placed there — a `detail`, or a field this form has
         no input for. Left open either way: closing would throw away a long
         form and give no clue what went wrong. */
      const allPlaced = applyServerFieldErrors(error, setError, (field) =>
        formPathFor(field, values),
      );
      setSubmitError(
        allPlaced
          ? null
          : describeApiError(error, 'This provider could not be saved. Please try again.'),
      );
    } finally {
      setIsSaving(false);
    }
  });

  return (
    <CustomDrawer
      open={open}
      title={editing ? 'Edit Provider Profile' : 'Add Provider'}
      onClose={requestClose}
      /*
        60rem — the width the widest row actually needs, not the width the
        two-column layout used to need.
        
        It was 76rem from when this was two columns of cards side by side.
        One stack later, that left every three-up row of fields nearly 400px
        per box for a first name, and covered most of a laptop screen with a
        drawer. 60rem still gives the Licenses row — four fields and a delete,
        the widest thing here — about 210px each, which a date picker fits in.
      */
      drawerWidth={{ xs: '100vw', sm: '94vw', md: '60rem' }}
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
        <Box sx={{ flex: 1, minHeight: 0, overflowY: 'auto', px: 0.25, mx: -0.25 }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5, pb: 1 }}>
              <SettingsFormSection title="Staff member">
                {/* The photo sits beside the names, not above them: it is one
                    small control, and a whole row for it left a band of empty
                    drawer to its right and pushed five name fields down.
                    Beside them it also sits next to the two fields its
                    fallback initials are drawn from. */}
                <Box
                  sx={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    alignItems: 'flex-start',
                    gap: 2,
                  }}
                >
                  <Box sx={{ flexShrink: 0 }}>
                    <Controller
                      name="avatarUrl"
                      control={control}
                      render={({ field }) => (
                        <AvatarUpload
                          value={field.value}
                          onChange={field.onChange}
                          path={editing ? getSettingsPracticeUsersAvatarRetrieveUrl(editing.id) : undefined}
                        />
                      )}
                    />
                  </Box>

                  <Box
                    sx={{
                      flex: '1 1 320px',
                      minWidth: 0,
                      display: 'grid',
                      gridTemplateColumns: FIELD_GRID_COLUMNS,
                      gap: 2,
                    }}
                  >
                  <Box>
                    <CustomLabel label="Prefix" />
                    <RHFSelect<AddProviderFormValues>
                      name="prefix"
                      control={control}
                      placeholder="Select"
                      items={NAME_PREFIX_OPTIONS}
                      bgWhite
                      fontSize="14px"
                    />
                  </Box>
                  <Box>
                    <CustomLabel label="First name" isRequired />
                    <RHFInput<AddProviderFormValues>
                      name="firstName"
                      control={control}
                      placeholder="First name"
                      autoComplete="off"
                      mask="name"
                      bgWhite
                    />
                  </Box>
                  <Box>
                    <CustomLabel label="Middle name" />
                    <RHFInput<AddProviderFormValues>
                      name="middleName"
                      control={control}
                      placeholder="Middle name"
                      autoComplete="off"
                      mask="name"
                      bgWhite
                    />
                  </Box>
                  <Box>
                    <CustomLabel label="Last name" isRequired />
                    <RHFInput<AddProviderFormValues>
                      name="lastName"
                      control={control}
                      placeholder="Last name"
                      autoComplete="off"
                      mask="name"
                      bgWhite
                    />
                  </Box>
                  <Box>
                    <CustomLabel label="Suffix" />
                    <RHFSelect<AddProviderFormValues>
                      name="suffix"
                      control={control}
                      placeholder="Select"
                      items={NAME_SUFFIX_OPTIONS}
                      bgWhite
                      fontSize="14px"
                    />
                    </Box>
                  </Box>
                </Box>
              </SettingsFormSection>

              <SettingsFormSection title="Additional info">
                <Box sx={{ display: 'grid', gridTemplateColumns: FIELD_GRID_COLUMNS, gap: 2 }}>
                  <Box>
                    <CustomLabel label="Title" />
                    {/* A select, not free text: a title is a post the practice
                        defines, and typed freely it becomes four spellings of
                        the same job. */}
                    <RHFSelect<AddProviderFormValues>
                      name="title"
                      control={control}
                      placeholder="Select"
                      items={PROVIDER_TITLE_OPTIONS}
                      bgWhite
                      fontSize="14px"
                    />
                  </Box>
                  <Box>
                    <CustomLabel label="Date of birth" />
                    <Controller
                      name="dateOfBirth"
                      control={control}
                      render={({ field, fieldState }) => (
                        <DatePickerField
                          name={field.name}
                          value={field.value ? dayjs(field.value) : null}
                          format={DATE_FORMAT}
                          fontSize="14px"
                          showClearIcon={false}
                          // Nobody was born tomorrow; the picker simply will
                          // not offer it.
                          disableFuture
                          onChange={(next) =>
                            field.onChange(toIsoDate(next))
                          }
                          hasError={!!fieldState.error}
                          errorMessage={fieldState.error?.message}
                          bgWhite
                        />
                      )}
                    />
                  </Box>
                  <Box>
                    <CustomLabel label="Gender" />
                    <RHFSelect<AddProviderFormValues>
                      name="gender"
                      control={control}
                      placeholder="Select"
                      items={GENDER_OPTIONS}
                      bgWhite
                      fontSize="14px"
                    />
                  </Box>
                  <Box>
                    <CustomLabel label="Specialty" />
                    <RHFSelect<AddProviderFormValues>
                      name="specialty"
                      control={control}
                      placeholder="Select"
                      items={SPECIALTY_OPTIONS}
                      searchable
                      searchPlaceholder="Search specialties..."
                      bgWhite
                      fontSize="14px"
                    />
                  </Box>
                  {/* <Box>
                    <CustomLabel label="Status" isRequired />
                    <RHFSelect<AddProviderFormValues> enableDeselect={false}
                      name="status"
                      control={control}
                      placeholder="Select"
                      items={STATUS_OPTIONS}
                      bgWhite
                      fontSize="14px"
                    />
                  </Box> */}
                  <Box>
                    <CustomLabel label="Role" isRequired />
                    {/* What the account may do, as opposed to the specialty
                        above, which is what they practise. */}
                    <RHFSelect<AddProviderFormValues> enableDeselect={false}
                      name="accessRole"
                      control={control}
                      placeholder="Select"
                      items={roleOptions}
                      isDisabled={isSelf}
                      bgWhite
                      fontSize="14px"
                    />
                    {isSelf && <OwnRoleHint />}
                  </Box>
                </Box>
                {/* NPI and DEA are not fields of their own any more — both are
                    rows in Identifications, which is where every other number
                    a provider is registered under already lives. */}

                <Box sx={{ mt: 2 }}>
                  <CustomLabel label="Notes" />
                  <RHFTextArea<AddProviderFormValues>
                    name="notes"
                    control={control}
                    placeholder="Anything the practice should know"
                    minRow={3}
                    maxRow={6}
                    disableResize
                  />
                  {/* A live count rather than a hard stop: `CustomTextArea`
                      takes no `maxLength`, and the limit is better shown while
                      typing than discovered on submit. */}
                  <Typography
                    sx={{
                      mt: 0.5,
                      fontSize: 12,
                      textAlign: 'right',
                      color:
                        notes.length > PROVIDER_NOTES_MAX_LENGTH
                          ? palette.negative.main
                          : palette.text.secondary,
                    }}
                  >
                    {notes.length}/{PROVIDER_NOTES_MAX_LENGTH}
                  </Typography>
                </Box>

                <Box sx={{ mt: 2 }}>
                  <Controller
                    name="isCertified"
                    control={control}
                    render={({ field }) => (
                      <CustomCheckbox
                        checked={field.value}
                        onChange={field.onChange}
                        label="Certified healthcare professional"
                      />
                    )}
                  />
                </Box>

                <Box sx={{ mt: 2 }}>
                  <CustomLabel label="Signature" />
                  {/* Was a drawn placeholder that collected nothing — a
                      labelled control that does not work is worse than no
                      control, because it looks done. */}
                  <Controller
                    name="signatureUrl"
                    control={control}
                    render={({ field }) => (
                      <SignatureUpload
                        value={field.value}
                        onChange={field.onChange}
                        path={editing ? getSettingsPracticeUsersSignatureRetrieveUrl(editing.id) : undefined}
                      />
                    )}
                  />
                </Box>
              </SettingsFormSection>

                {/* --------------------------------------------- the lists */}
                  <SettingsRepeaterCard
                    title="Addresses"
                    columns={['Type', 'Address line 1', 'Address line 2', 'City', 'State', 'ZIP']}
                    // Type ships pre-chosen, so the paired value is required
                    // from the moment the drawer opens.
                    requiredColumns={['Address line 1', 'City', 'State', 'ZIP']}
                    /* Six parts across a 60rem drawer is ~130px a box; three to
                       a line gives each one room for what it holds. */
                    fieldsPerRow={3}
                    onAdd={() =>
                      addresses.append({
                        ...BLANK_ADDRESS,
                        id: rowId('address', addresses.fields.length),
                        label: '',
                      })
                    }
                    onRemove={addresses.remove}
                    rows={addresses.fields.map((row, index) => ({
                      id: row.id,
                      fields: [
                        <RHFSelect<AddProviderFormValues>
                          name={`addresses.${index}.label`}
                          control={control}
                          placeholder="Select"
                          items={ADDRESS_LABEL_OPTIONS}
                          bgWhite
                          fontSize="14px"
                        />,
                        ...ADDRESS_COLUMNS.map(([key, placeholder]) => (
                          <RHFInput<AddProviderFormValues>
                            key={key}
                            name={`addresses.${index}.${key}`}
                            control={control}
                            placeholder={placeholder}
                            bgWhite
                          />
                        )),
                        <SettingsStateSelect<AddProviderFormValues>
                          name={`addresses.${index}.state`}
                          control={control}
                        />,
                        <RHFInput<AddProviderFormValues>
                          name={`addresses.${index}.zip`}
                          control={control}
                          placeholder="ZIP"
                          zipCode
                          bgWhite
                        />,
                      ],
                    }))}
                  />

                <SettingsRepeaterCard
                  title="Contact numbers"
                  columns={['Type', 'Contact number']}
                  requiredColumns={['Contact number']}
                  onAdd={() =>
                    contactNumbers.append({
                      id: rowId('phone', contactNumbers.fields.length),
                      label: '',
                      value: '',
                    })
                  }
                  onRemove={contactNumbers.remove}
                  rows={contactNumbers.fields.map((row, index) => ({
                    id: row.id,
                    fields: [
                      <RHFSelect<AddProviderFormValues>
                        name={`contactNumbers.${index}.label`}
                        control={control}
                        placeholder="Select"
                        items={PHONE_LABEL_OPTIONS}
                        bgWhite
                        fontSize="14px"
                      />,
                      <RHFInput<AddProviderFormValues>
                        name={`contactNumbers.${index}.value`}
                        control={control}
                        placeholder="(555) 555-5555"
                        /* Stores clean digits, displays `(555) 555-5555` — the
                           same mask the staff drawer's phone field uses, so a
                           number is stored one way whichever form typed it. */
                        phone
                        bgWhite
                      />,
                    ],
                  }))}
                />

                <SettingsRepeaterCard
                  title="Emails"
                  columns={['Type', 'Email']}
                  // The first email is the login address the invite is sent to.
                  requiredColumns={['Email']}
                  onAdd={() =>
                    emails.append({
                      id: rowId('email', emails.fields.length),
                      label: '',
                      value: '',
                    })
                  }
                  onRemove={emails.remove}
                  rows={emails.fields.map((row, index) => ({
                    id: row.id,
                    fields: [
                      <RHFSelect<AddProviderFormValues>
                        name={`emails.${index}.label`}
                        control={control}
                        placeholder="Select"
                        items={EMAIL_LABEL_OPTIONS}
                        bgWhite
                        fontSize="14px"
                      />,
                      <RHFInput<AddProviderFormValues>
                        name={`emails.${index}.value`}
                        control={control}
                        placeholder="name@example.com"
                        autoComplete="off"
                        isEmail
                        mask="email"
                        maxLength={254}
                        bgWhite
                      />,
                    ],
                  }))}
                />

              <SettingsFormSection title="Locations">
                {/*
                  One multi-select rather than a row per site. A provider works
                  at three or four of fifty-odd locations, and picking them
                  from one list is a single gesture where a repeater is
                  add-row, choose, add-row, choose.
                */}
                <Controller
                  name="locations"
                  control={control}
                  render={({ field }) => (
                    <CustomMultiSelect
                      placeholder="Select"
                      options={locationOptions}
                      value={field.value}
                      onChange={field.onChange}
                      enableSearch
                      bgWhite
                      fontSize="14px"
                    />
                  )}
                />
              </SettingsFormSection>

              {showKioskAccess && <KioskAccessSection control={control} accountId={editing?.id} />}

              <SettingsRepeaterCard
                title="Identifications"
                columns={['Type', 'Identification']}
                requiredColumns={['Identification']}
                onAdd={() =>
                  identifications.append({
                    id: rowId('identification', identifications.fields.length),
                    label: '',
                    value: '',
                  })
                }
                onRemove={identifications.remove}
                rows={identifications.fields.map((row, index) => {
                  const isNpi = identificationRows[index]?.label === 'NPI';
                  return {
                  id: row.id,
                  fields: [
                    <RHFSelect<AddProviderFormValues>
                      name={`identifications.${index}.label`}
                      control={control}
                      placeholder="Select"
                      items={IDENTIFICATION_TYPE_OPTIONS}
                      bgWhite
                      fontSize="14px"
                    />,
                    <RHFInput<AddProviderFormValues>
                      name={`identifications.${index}.value`}
                      control={control}
                      placeholder="Identification"
                      autoComplete="off"
                      /* An NPI is digits only; a DEA number, a state licence —
                         issued elsewhere and printed upper-case. */
                      isNumeric={isNpi}
                      mask={isNpi ? undefined : 'code'}
                      maxLength={IDENTIFICATION_MAX_LENGTH[identificationRows[index]?.label ?? '']}
                      bgWhite
                    />,
                  ],
                  };
                })}
              />

              {/* Last, and now full width like the rest — its four boxes get
                  a whole line instead of folding two-by-two. */}
                <SettingsRepeaterCard
                  title="Licenses"
                  columns={['Taxonomy number', 'License number', 'Start date', 'End date']}
                  onAdd={() =>
                    licenses.append({
                      id: rowId('license', licenses.fields.length),
                      taxonomyNumber: '',
                      licenseNumber: '',
                      startDate: '',
                      endDate: '',
                    })
                  }
                  onRemove={licenses.remove}
                  rows={licenses.fields.map((row, index) => ({
                    id: row.id,
                    fields: [
                      <RHFInput<AddProviderFormValues>
                        name={`licenses.${index}.taxonomyNumber`}
                        control={control}
                        placeholder="Taxonomy number"
                        autoComplete="off"
                        mask="code"
                        bgWhite
                      />,
                      <RHFInput<AddProviderFormValues>
                        name={`licenses.${index}.licenseNumber`}
                        control={control}
                        placeholder="License number"
                        autoComplete="off"
                        mask="code"
                        bgWhite
                      />,
                      <Controller
                        name={`licenses.${index}.startDate`}
                        control={control}
                        render={({ field, fieldState }) => (
                          <DatePickerField
                            name={field.name}
                            value={field.value ? dayjs(field.value) : null}
                            format={DATE_FORMAT}
                            fontSize="14px"
                            showClearIcon={false}
                            onChange={(next) =>
                              field.onChange(toIsoDate(next))
                            }
                            hasError={!!fieldState.error}
                            errorMessage={fieldState.error?.message}
                            bgWhite
                          />
                        )}
                      />,
                      <Controller
                        name={`licenses.${index}.endDate`}
                        control={control}
                        render={({ field, fieldState }) => (
                          <DatePickerField
                            name={field.name}
                            value={field.value ? dayjs(field.value) : null}
                            format={DATE_FORMAT}
                            fontSize="14px"
                            showClearIcon={false}
                            onChange={(next) =>
                              field.onChange(toIsoDate(next))
                            }
                            hasError={!!fieldState.error}
                            errorMessage={fieldState.error?.message}
                            bgWhite
                          />
                        )}
                      />,
                    ],
                  }))}
                />
          </Box>
        </Box>

        <DrawerFormFooter
          error={submitError}
          isSaving={isSaving}
          saveLabel={editing ? 'Save changes' : 'Save & invite'}
          onCancel={requestClose}
        />
      </Box>
    </CustomDrawer>

  );
}
