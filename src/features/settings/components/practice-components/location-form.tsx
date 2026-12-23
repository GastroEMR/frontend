import { Box, Typography } from '@mui/material';
import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useFieldArray, useForm, useWatch } from 'react-hook-form';
import dayjs from '../../../../lib/dayjs';
import {
  CustomButton,
  CustomCheckbox,
  CustomLabel,
  DatePickerField,
} from '../../../../components/common';
import { RHFInput, RHFSelect, RHFTextArea } from '../../../../components/common/rhf-wrappers';
import { DATE_FORMAT, toIsoDate } from '../../../../lib/formatters';
import { palette } from '../../../../theme/palette';
import { PLACE_OF_SERVICE_OPTIONS } from '../../constants/practice-constants/practice-constants';
import SettingsStateSelect from '../settings-state-select';
import {
  BUSINESS_UNIT_OPTIONS,
  CONTACT_NUMBER_TYPE_OPTIONS,
  DFT_SOURCE_OPTIONS,
  INTERFACE_OPTIONS,
  LOCATION_BILLING_TYPE_OPTIONS,
  LOCATION_DESCRIPTION_MAX_LENGTH,
  LOCATION_NAME_MAX_LENGTH,
  LOCATION_NPI_LENGTH,
  LOCATION_STATUS_OPTIONS,
} from '../../constants/practice-constants/location-constants';
import type { PracticeLocationDraft } from '../../hooks/practice-hooks/practice-use-locations';
import type { PracticeLocation, RecordStatus } from '../../types';
import LocationColorField from './location-color-field';
import LocationRepeaterCard from './location-repeater-card';
import { buildLocationSchema, type LocationFormValues } from './location-form-schema';

export interface LocationFormProps {
  /** The location being edited. Absent means creating a new one. */
  location: PracticeLocation | null;
  /** Every *other* location's name, for the duplicate check. */
  existingNames: string[];
  onSave: (draft: PracticeLocationDraft) => void;
  onCancel: () => void;
}

/** A titled card, so sixty fields read as a dozen subjects. */
function FormCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <Box
      sx={{
        mb: 2,
        borderRadius: '10px',
        border: `1px solid ${palette.neutral['10']}`,
        backgroundColor: palette.background.default,
        overflow: 'hidden',
      }}
    >
      <Box
        sx={{
          px: 2,
          py: 1.25,
          backgroundColor: palette.neutral['05'],
          borderBottom: `1px solid ${palette.divider}`,
        }}
      >
        <Typography sx={{ fontSize: 14, fontWeight: 600, color: palette.text.primary }}>
          {title}
        </Typography>
      </Box>
      <Box sx={{ p: 2 }}>{children}</Box>
    </Box>
  );
}

/** Two fields across, stacking on a phone. */
const TWO_UP = {
  display: 'grid',
  gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))' },
  gap: 2,
};

/**
 * Add and edit form for one practice location.
 *
 * Two columns on a wide screen, and the split is not cosmetic: the left column
 * is what the practice calls this place, the right is what everybody *else*
 * calls it — payers, interfaces, registries. Those are two different jobs, often
 * done by two different people, so they are kept apart rather than interleaved.
 */
export default function LocationForm({
  location,
  existingNames,
  onSave,
  onCancel,
}: LocationFormProps) {

  const {
    control,
    handleSubmit,
    formState: { isDirty },
  } = useForm<LocationFormValues>({
    resolver: zodResolver(buildLocationSchema(existingNames)),
    defaultValues: {
      name: location?.name ?? '',
      businessUnit: location?.businessUnit ?? '',
      color: location?.color ?? '',
      description: location?.description ?? '',
      status: location?.status ?? 'active',
      placeOfService: location?.placeOfService ?? '',
      directAddress: location?.directAddress ?? '',
      isOutsideLab: location?.isOutsideLab ?? false,
      taxRate: location ? String(location.taxRate) : '0',
      contactFirstName: location?.contactFirstName ?? '',
      contactMiddleName: location?.contactMiddleName ?? '',
      contactLastName: location?.contactLastName ?? '',
      address: {
        addressLine1: location?.address.addressLine1 ?? '',
        addressLine2: location?.address.addressLine2 ?? '',
        city: location?.address.city ?? '',
        state: location?.address.state ?? '',
        zip: location?.address.zip ?? '',
      },
      facilityName: location?.facilityName ?? '',
      contactNumbers: location?.contactNumbers.map((row) => ({ ...row })) ?? [],
      billingTypes: location?.billingTypes.map((row) => ({ ...row })) ?? [],
      costCenters: location?.costCenters.map((row) => ({ ...row })) ?? [],
      users: location?.users.map((row) => ({ ...row })) ?? [],
      connectionMappings: location?.connectionMappings.map((row) => ({ ...row })) ?? [],
      dftBillingTypes: location?.dftBillingTypes.map((row) => ({ ...row })) ?? [],
      identifiers: {
        locationNpi: location?.identifiers.locationNpi ?? '',
        cliaNumber: location?.identifiers.cliaNumber ?? '',
        stateId: location?.identifiers.stateId ?? '',
        immunizationRegistryId: location?.identifiers.immunizationRegistryId ?? '',
        immunizationLocationId: location?.identifiers.immunizationLocationId ?? '',
        syndromicSurveillanceId: location?.identifiers.syndromicSurveillanceId ?? '',
        externalErxLocationId: location?.identifiers.externalErxLocationId ?? '',
        location340bId: location?.identifiers.location340bId ?? '',
        cahpsId: location?.identifiers.cahpsId ?? '',
        ccn: location?.identifiers.ccn ?? '',
        ccnName: location?.identifiers.ccnName ?? '',
      },
    },
    // Re-validate as the user fixes a field, so a corrected NPI clears its error
    // without waiting for another submit.
    mode: 'onTouched',
  });

  const contactNumbers = useFieldArray({ control, name: 'contactNumbers' });
  const billingTypes = useFieldArray({ control, name: 'billingTypes' });
  const costCenters = useFieldArray({ control, name: 'costCenters' });
  const users = useFieldArray({ control, name: 'users' });
  const connectionMappings = useFieldArray({ control, name: 'connectionMappings' });
  const dftBillingTypes = useFieldArray({ control, name: 'dftBillingTypes' });

  const description = useWatch({ control, name: 'description' }) ?? '';

  /** Row ids only have to be unique within this form, not across sessions. */
  const rowId = (prefix: string, length: number) => `${prefix}-${length + 1}-${Date.now()}`;

  const requestCancel = () => {
    onCancel();
  };

  const submit = handleSubmit((values) => {
    onSave({
      name: values.name.trim(),
      businessUnit: values.businessUnit,
      color: values.color,
      description: values.description.trim(),
      status: values.status as RecordStatus,
      placeOfService: values.placeOfService,
      directAddress: values.directAddress.trim(),
      isOutsideLab: values.isOutsideLab,
      taxRate: Number(values.taxRate || 0),
      contactFirstName: values.contactFirstName.trim(),
      contactMiddleName: values.contactMiddleName.trim(),
      contactLastName: values.contactLastName.trim(),
      address: values.address,
      // Resolved here rather than trusted: a location hidden from the portal
      // cannot be its default, whatever the checkbox last held.
      facilityName: values.facilityName.trim(),
      // Blank rows are dropped rather than saved as fragments.
      contactNumbers: values.contactNumbers.filter((row) => row.type || row.number),
      billingTypes: values.billingTypes.filter((row) => row.businessUnit || row.billingType),
      costCenters: values.costCenters.filter((row) => row.name),
      users: values.users.filter((row) => row.firstName || row.lastName),
      connectionMappings: values.connectionMappings.filter(
        (row) => row.interfaceName || row.vendorItem,
      ),
      dftBillingTypes: values.dftBillingTypes.filter((row) => row.source || row.billingType),
      identifiers: values.identifiers,
    });
  });

  /** The identifier fields, as label/name pairs — eleven of the same shape. */
  const identifierFields: {
    label: string;
    name: keyof LocationFormValues['identifiers'];
    /** Only the ids with a fixed width set one; the rest are free text. */
    maxLength?: number;
  }[] = [
    { label: 'Location NPI', name: 'locationNpi', maxLength: LOCATION_NPI_LENGTH },
    { label: 'CLIA Number', name: 'cliaNumber' },
    { label: 'State ID', name: 'stateId' },
    { label: 'Immunization Registry ID', name: 'immunizationRegistryId' },
    { label: 'Immunization Location ID', name: 'immunizationLocationId' },
    { label: 'Syndromic Surveillance ID', name: 'syndromicSurveillanceId' },
    { label: 'External eRX Location ID', name: 'externalErxLocationId' },
    { label: '340B Location ID', name: 'location340bId' },
    { label: 'CAHPS ID', name: 'cahpsId' },
    { label: 'CCN', name: 'ccn' },
    { label: 'CCN Name', name: 'ccnName' },
  ];

  return (
    <Box
      component="form"
      onSubmit={submit}
      noValidate
      sx={{ display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0 }}
    >
      <Box sx={{ flex: 1, minHeight: 0, overflowY: 'auto', px: 0.25, pb: 1 }}>
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: { xs: '1fr', lg: 'repeat(2, minmax(0, 1fr))' },
            gap: 2,
            alignItems: 'start',
          }}
        >
          {/* ---------------------------------------- what we call it */}
          <Box>
            <FormCard title="Location Form">
              <Box sx={{ mb: 2 }}>
                <CustomLabel label="Business Unit" isRequired />
                <RHFSelect<LocationFormValues> enableDeselect={false}
                  name="businessUnit"
                  control={control}
                  placeholder="Select"
                  items={BUSINESS_UNIT_OPTIONS}
                  bgWhite
                  fontSize="14px"
                />
              </Box>

              <Box sx={{ mb: 2 }}>
                <CustomLabel label="Name" isRequired />
                <RHFInput<LocationFormValues>
                  name="name"
                  control={control}
                  placeholder="Enter Location Name"
                  maxLength={LOCATION_NAME_MAX_LENGTH}
                  autoComplete="off"
                  bgWhite
                />
              </Box>

              <Box sx={{ mb: 2 }}>
                <CustomLabel label="Color" />
                <Controller
                  name="color"
                  control={control}
                  render={({ field }) => (
                    <LocationColorField value={field.value} onChange={field.onChange} />
                  )}
                />
              </Box>

              <Box sx={{ mb: 2 }}>
                <CustomLabel label="Description" />
                <RHFTextArea<LocationFormValues>
                  name="description"
                  control={control}
                  placeholder="Enter Description"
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
                      description.length > LOCATION_DESCRIPTION_MAX_LENGTH
                        ? palette.negative.main
                        : palette.text.secondary,
                  }}
                >
                  {description.length}/{LOCATION_DESCRIPTION_MAX_LENGTH}
                </Typography>
              </Box>

              <Box sx={{ ...TWO_UP, mb: 2 }}>
                <Box>
                  <CustomLabel label="Status" isRequired />
                  <RHFSelect<LocationFormValues> enableDeselect={false}
                    name="status"
                    control={control}
                    placeholder="Select"
                    items={LOCATION_STATUS_OPTIONS}
                    bgWhite
                    fontSize="14px"
                  />
                </Box>
                <Box>
                  <CustomLabel label="Place of Service" isRequired />
                  <RHFSelect<LocationFormValues> enableDeselect={false}
                    name="placeOfService"
                    control={control}
                    placeholder="Select"
                    items={PLACE_OF_SERVICE_OPTIONS}
                    bgWhite
                    fontSize="14px"
                  />
                </Box>
              </Box>

              <Box sx={{ mb: 2 }}>
                <CustomLabel label="Direct Address" />
                <RHFInput<LocationFormValues>
                  name="directAddress"
                  control={control}
                  placeholder="clinic@direct.example"
                  autoComplete="off"
                  bgWhite
                />
                {/* The design labels this only "Direct Address", which reads
                    as a street. It is a secure-messaging address, and saying
                    so is cheaper than the support call. */}
                <Typography sx={{ mt: 0.5, fontSize: 12, color: palette.text.secondary }}>
                  Direct secure messaging address, not a street address.
                </Typography>
              </Box>

              <Box sx={{ mb: 2 }}>
                <Controller
                  name="isOutsideLab"
                  control={control}
                  render={({ field }) => (
                    <CustomCheckbox
                      checked={field.value}
                      onChange={field.onChange}
                      label="Outside Lab"
                      supportingText="Specimens are sent out rather than run here."
                    />
                  )}
                />
              </Box>

              <Box sx={{ maxWidth: { xs: '100%', sm: 220 } }}>
                <CustomLabel label="Tax Rate" />
                <RHFInput<LocationFormValues>
                  name="taxRate"
                  control={control}
                  placeholder="0.00"
                  isDecimal
                  bgWhite
                />
                <Typography sx={{ mt: 0.5, fontSize: 12, color: palette.text.secondary }}>
                  Percent
                </Typography>
              </Box>
            </FormCard>

            <FormCard title="Contact Person">
              <Box
                sx={{
                  display: 'grid',
                  gridTemplateColumns: { xs: '1fr', sm: 'repeat(3, minmax(0, 1fr))' },
                  gap: 2,
                }}
              >
                <Box>
                  <CustomLabel label="First Name" />
                  <RHFInput<LocationFormValues>
                    name="contactFirstName"
                    control={control}
                    placeholder="First"
                    mask="name"
                    bgWhite
                  />
                </Box>
                <Box>
                  <CustomLabel label="Middle" />
                  <RHFInput<LocationFormValues>
                    name="contactMiddleName"
                    control={control}
                    placeholder="Middle"
                    mask="name"
                    bgWhite
                  />
                </Box>
                <Box>
                  <CustomLabel label="Last Name" />
                  <RHFInput<LocationFormValues>
                    name="contactLastName"
                    control={control}
                    placeholder="Last"
                    mask="name"
                    bgWhite
                  />
                </Box>
              </Box>
            </FormCard>

            <FormCard title="Located at">
              <Box sx={{ mb: 2 }}>
                <CustomLabel label="Address Line 1" isRequired />
                <RHFInput<LocationFormValues>
                  name="address.addressLine1"
                  control={control}
                  placeholder="Street Address"
                  bgWhite
                />
              </Box>
              <Box sx={{ mb: 2 }}>
                <CustomLabel label="Address Line 2" />
                <RHFInput<LocationFormValues>
                  name="address.addressLine2"
                  control={control}
                  placeholder="Suite, building, etc."
                  bgWhite
                />
              </Box>
              <Box
                sx={{
                  display: 'grid',
                  gridTemplateColumns: { xs: '1fr', sm: 'repeat(3, minmax(0, 1fr))' },
                  gap: 2,
                }}
              >
                <Box>
                  <CustomLabel label="City" isRequired />
                  <RHFInput<LocationFormValues>
                    name="address.city"
                    control={control}
                    placeholder="Enter City"
                    bgWhite
                  />
                </Box>
                <Box>
                  <CustomLabel label="State" isRequired />
                  <SettingsStateSelect<LocationFormValues> name="address.state" control={control} required />
                </Box>
                <Box>
                  <CustomLabel label="ZIP" isRequired />
                  <RHFInput<LocationFormValues>
                    name="address.zip"
                    control={control}
                    placeholder="Enter ZIP"
                    // Formats to `12345` or `12345-6789`, which is exactly
                    // what the schema accepts — so the mask cannot produce a
                    // value its own validation then rejects.
                    zipCode
                    bgWhite
                  />
                </Box>
              </Box>
            </FormCard>

          </Box>

          {/* ------------------------------ what everyone else calls it */}
          <Box>
            <Box sx={{ mb: 2 }}>
              <LocationRepeaterCard
                title="Contact Numbers"
                columns={['Type', 'Contact Number']}
                onAdd={() =>
                  contactNumbers.append({
                    id: rowId('contact', contactNumbers.fields.length),
                    type: '',
                    number: '',
                  })
                }
                onRemove={contactNumbers.remove}
                rows={contactNumbers.fields.map((row, index) => ({
                  id: row.id,
                  fields: [
                    <RHFSelect<LocationFormValues>
                      name={`contactNumbers.${index}.type`}
                      control={control}
                      placeholder="Select"
                      items={CONTACT_NUMBER_TYPE_OPTIONS}
                      bgWhite
                      fontSize="14px"
                    />,
                    <RHFInput<LocationFormValues>
                      name={`contactNumbers.${index}.number`}
                      control={control}
                      placeholder="(701) 555-0100"
                      // Stores clean digits, displays `(701) 555-0100` — the
                      // same mask the user drawer's Phone uses, so a number
                      // typed here and one typed there are stored alike.
                      phone
                      bgWhite
                    />,
                  ],
                }))}
              />
            </Box>

            <FormCard title="Facility Name (for Billing)">
              <RHFInput<LocationFormValues>
                name="facilityName"
                control={control}
                placeholder="Enter Facility Name"
                bgWhite
              />
              <Typography sx={{ mt: 0.5, fontSize: 12, color: palette.text.secondary }}>
                The name that goes on a claim. Leave blank to use the location name.
              </Typography>
            </FormCard>

            <Box sx={{ mb: 2 }}>
              <LocationRepeaterCard
                title="Billing type per business unit"
                columns={['Business Unit', 'Billing Type']}
                onAdd={() =>
                  billingTypes.append({
                    id: rowId('billing', billingTypes.fields.length),
                    businessUnit: '',
                    billingType: '',
                  })
                }
                onRemove={billingTypes.remove}
                rows={billingTypes.fields.map((row, index) => ({
                  id: row.id,
                  fields: [
                    <RHFSelect<LocationFormValues>
                      name={`billingTypes.${index}.businessUnit`}
                      control={control}
                      placeholder="Select"
                      items={BUSINESS_UNIT_OPTIONS}
                      bgWhite
                      fontSize="14px"
                    />,
                    <RHFSelect<LocationFormValues>
                      name={`billingTypes.${index}.billingType`}
                      control={control}
                      placeholder="Select"
                      items={LOCATION_BILLING_TYPE_OPTIONS}
                      bgWhite
                      fontSize="14px"
                    />,
                  ],
                }))}
              />
            </Box>

            <Box sx={{ mb: 2 }}>
              <LocationRepeaterCard
                title="Cost Centers"
                columns={['Name', 'Effective Date', 'Expiration Date']}
                onAdd={() =>
                  costCenters.append({
                    id: rowId('cost', costCenters.fields.length),
                    name: '',
                    effectiveDate: '',
                    expirationDate: '',
                  })
                }
                onRemove={costCenters.remove}
                rows={costCenters.fields.map((row, index) => ({
                  id: row.id,
                  fields: [
                    <RHFInput<LocationFormValues>
                      name={`costCenters.${index}.name`}
                      control={control}
                      placeholder="Cost centre"
                      bgWhite
                    />,
                    <Controller
                      name={`costCenters.${index}.effectiveDate`}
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
                      name={`costCenters.${index}.expirationDate`}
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

            <FormCard title="Location ID's">
              <Box sx={TWO_UP}>
                {identifierFields.map((field) => (
                  <Box key={field.name}>
                    <CustomLabel label={field.label} />
                    <RHFInput<LocationFormValues>
                      name={`identifiers.${field.name}`}
                      control={control}
                      placeholder=""
                      autoComplete="off"
                      maxLength={field.maxLength}
                      bgWhite
                    />
                  </Box>
                ))}
              </Box>
            </FormCard>

            <Box sx={{ mb: 2 }}>
              <LocationRepeaterCard
                title="Users"
                columns={['First Name', 'Middle Name', 'Last Name']}
                onAdd={() =>
                  users.append({
                    id: rowId('user', users.fields.length),
                    firstName: '',
                    middleName: '',
                    lastName: '',
                  })
                }
                onRemove={users.remove}
                rows={users.fields.map((row, index) => ({
                  id: row.id,
                  fields: [
                    <RHFInput<LocationFormValues>
                      name={`users.${index}.firstName`}
                      control={control}
                      placeholder="First"
                      bgWhite
                    />,
                    <RHFInput<LocationFormValues>
                      name={`users.${index}.middleName`}
                      control={control}
                      placeholder="Middle"
                      bgWhite
                    />,
                    <RHFInput<LocationFormValues>
                      name={`users.${index}.lastName`}
                      control={control}
                      placeholder="Last"
                      bgWhite
                    />,
                  ],
                }))}
              />
            </Box>

            <Box sx={{ mb: 2 }}>
              <LocationRepeaterCard
                title="Connection Mappings"
                columns={['Interface', 'Vendor Item']}
                onAdd={() =>
                  connectionMappings.append({
                    id: rowId('mapping', connectionMappings.fields.length),
                    interfaceName: '',
                    vendorItem: '',
                  })
                }
                onRemove={connectionMappings.remove}
                rows={connectionMappings.fields.map((row, index) => ({
                  id: row.id,
                  fields: [
                    <RHFSelect<LocationFormValues>
                      name={`connectionMappings.${index}.interfaceName`}
                      control={control}
                      placeholder="Select"
                      items={INTERFACE_OPTIONS}
                      bgWhite
                      fontSize="14px"
                    />,
                    <RHFInput<LocationFormValues>
                      name={`connectionMappings.${index}.vendorItem`}
                      control={control}
                      placeholder="How the vendor refers to it"
                      bgWhite
                    />,
                  ],
                }))}
              />
            </Box>

            <LocationRepeaterCard
              title="DFT Billing Type"
              columns={['Source', 'Billing Type']}
              onAdd={() =>
                dftBillingTypes.append({
                  id: rowId('dft', dftBillingTypes.fields.length),
                  source: '',
                  billingType: '',
                })
              }
              onRemove={dftBillingTypes.remove}
              rows={dftBillingTypes.fields.map((row, index) => ({
                id: row.id,
                fields: [
                  <RHFSelect<LocationFormValues>
                    name={`dftBillingTypes.${index}.source`}
                    control={control}
                    placeholder="Select"
                    items={DFT_SOURCE_OPTIONS}
                    bgWhite
                    fontSize="14px"
                  />,
                  <RHFSelect<LocationFormValues>
                    name={`dftBillingTypes.${index}.billingType`}
                    control={control}
                    placeholder="Select"
                    items={LOCATION_BILLING_TYPE_OPTIONS}
                    bgWhite
                    fontSize="14px"
                  />,
                ],
              }))}
            />
          </Box>
        </Box>
      </Box>

      {/* Pinned, because this form is longer than any screen. */}
      <Box
        sx={{
          display: 'flex',
          justifyContent: 'flex-end',
          gap: 1.5,
          pt: 2,
          flexShrink: 0,
          borderTop: `1px solid ${palette.divider}`,
          backgroundColor: palette.neutral['05'],
        }}
      >
        <CustomButton variant="outline" onClick={requestCancel}>
          Cancel
        </CustomButton>
        <CustomButton type="submit" disabled={!isDirty}>
          Save
        </CustomButton>
      </Box>
    </Box>

  );
}
