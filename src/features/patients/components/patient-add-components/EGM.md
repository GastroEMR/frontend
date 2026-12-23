# Patient Add Components

## Overview

Section cards, dialogs, zod schemas and form-value/API-payload mappers for the patient registration form. The schemas and mappers are also reused by the chart's Edit Info and Insurance drawers ([patient-form-mappers.ts:header comment], [patient-add-schema.ts:patientProfileSchema], [patient-add-schema.ts:patientPolicySchema]). Section components receive react-hook-form `control` (and sometimes `setValue`); list sections (providers, pharmacies, support persons) take `rows`/`onChange` owned by the page ([providers-section.tsx:ProvidersSectionProps], [pharmacies-section.tsx:PharmaciesSectionProps], [support-persons-section.tsx:SupportPersonsSectionProps]).

## Interface

| symbol | purpose | [file:symbol] |
|---|---|---|
| AddSectionCard | Titled collapsible card; starts open; content stays mounted when collapsed | [add-section-card.tsx:AddSectionCard] |
| SectionTone | 'brand' / 'warning' / 'info' head-icon tint | [add-section-card.tsx:SectionTone] |
| FormField | Label (CustomLabel) over a field | [form-field.tsx:FormField] |
| PatientToneChip / PatientChipTone | Maps patient tone names onto SettingsToneChip | [patient-tone-chip.tsx:PatientToneChip], [patient-tone-chip.tsx:PatientChipTone] |
| PatientBasicsSection | Name, DOB (age readout), SSN, address, phones, email, preferences | [patient-basics-section.tsx:PatientBasicsSection] |
| AdditionalDetailsSection | Demographics; race/ethnicity detail selects dependent on parent | [additional-details-section.tsx:AdditionalDetailsSection] |
| InformationSharingSection | Consent and restriction fields | [information-sharing-section.tsx:InformationSharingSection] |
| GuarantorSection | Guarantor fields (rendered by caller for minors) | [guarantor-section.tsx:GuarantorSection] |
| InsuranceSection | hasInsurance Yes/No radio plus a policy array | [insurance-section.tsx:InsuranceSection] |
| PolicyFields | One policy's grid: payer search, subscriber, card images | [policy-fields.tsx:PolicyFields] |
| ProvidersSection / ProviderDialog | Provider list; picker from practice users (active providers, page_size 200) | [providers-section.tsx:ProvidersSection], [provider-dialog.tsx:ProviderDialog] |
| PharmaciesSection / PharmacyPickerDialog | Pharmacy list; picker over active master pharmacies with client-side filters | [pharmacies-section.tsx:PharmaciesSection], [pharmacy-picker-dialog.tsx:PharmacyPickerDialog] |
| SupportPersonsSection / SupportPersonDialog | Support person list with add/edit/remove; dialog form | [support-persons-section.tsx:SupportPersonsSection], [support-person-dialog.tsx:SupportPersonDialog] |
| PatientCreatedDialog | Success dialog showing name and MRN | [patient-created-dialog.tsx:PatientCreatedDialog] |
| patientAddSchema | Full registration rules | [patient-add-schema.ts:patientAddSchema] |
| patientProfileSchema | Profile + guarantor rules only | [patient-add-schema.ts:patientProfileSchema] |
| patientPolicySchema | Policy rules only | [patient-add-schema.ts:patientPolicySchema] |
| PatientAddValues / PolicyValues | Inferred form types | [patient-add-schema.ts:PatientAddValues], [patient-add-schema.ts:PolicyValues] |
| isMinor / ADULT_AGE | Under-18 test from a DOB string (18) | [patient-add-schema.ts:isMinor], [patient-add-schema.ts:ADULT_AGE] |
| emptyPolicy / emptyPatientAddValues | Blank defaults | [patient-add-schema.ts:emptyPolicy], [patient-add-schema.ts:emptyPatientAddValues] |
| supportPersonSchema / SupportPersonValues | Support person validation | [support-person-schema.ts:supportPersonSchema] |
| phoneDigits / refusedSupportPhones | Digits-only compare; numbers the API refused per row | [support-person-schema.ts:phoneDigits], [support-person-schema.ts:refusedSupportPhones] |
| providerSchema / ProviderFormValues | Requires a provider selection | [provider-schema.ts:providerSchema] |
| buildPayload / buildDraftPayload | Form values + rows to PatientCreate (final / draft) | [patient-form-mappers.ts:buildPayload], [patient-form-mappers.ts:buildDraftPayload] |
| toProfilePayload / toRelationsPayload / toGuarantorPayload / toApiGuarantor / toApiPolicy | Form-to-API pieces | [patient-form-mappers.ts:toProfilePayload], [patient-form-mappers.ts:toRelationsPayload], [patient-form-mappers.ts:toGuarantorPayload], [patient-form-mappers.ts:toApiGuarantor], [patient-form-mappers.ts:toApiPolicy] |
| draftToFormValues / fromApiPolicy / relationsToRows | API-to-form reversals | [patient-form-mappers.ts:draftToFormValues], [patient-form-mappers.ts:fromApiPolicy], [patient-form-mappers.ts:relationsToRows] |
| withCardImages | Replaces blob: card previews with bytes before payload build | [patient-form-mappers.ts:withCardImages] |
| SectionRows | { pharmacies, providers, supportPersons } | [patient-form-mappers.ts:SectionRows] |
| style objects (formGridSx, wideSx, groupHeadSx, fieldHintSx, created*Sx, ...) | Shared sx | [patient-add-styles.ts:formGridSx], [patient-add-styles.ts:fieldHintSx] |

## Invariants

- Email is required only for a non-minor without an email note; mobile phone is required unless a mobile note exists [patient-add-schema.ts:refineProfile].
- A minor requires guarantor relationship, first/last name, address line 1, city, zip and email [patient-add-schema.ts:refineGuarantor]; guarantor DOB must not be a minor [patient-add-schema.ts:patientFields].
- Policies are validated only while hasInsurance is 'Yes'; non-Self relationships require subscriber names, and unticked sameAddress requires a full address; effective end cannot precede start [patient-add-schema.ts:refinePolicies].
- Guarantor is sent only for a minor [patient-form-mappers.ts:toGuarantorPayload]; "No" insurance sends an empty `insurances` array [patient-form-mappers.ts:buildPayload].
- A "Self" policy sends blank subscriber fields and same-address true [patient-form-mappers.ts:toApiPolicy].
- Draft payload omits blank dob, birth_sex, mobile_phone and an all-empty address, and sets is_draft true [patient-form-mappers.ts:buildDraftPayload].
- A support person phone (digits compared) cannot repeat on a chart [support-person-dialog.tsx:SupportPersonDialog]. Neither permission defaults to checked [support-person-schema.ts:supportPersonSchema].
- A provider/pharmacy already on the record is excluded from its picker [provider-dialog.tsx:ProviderDialog], [pharmacy-picker-dialog.tsx:PharmacyPickerDialog].
- Race/ethnicity details are cleared when no longer in the parent's sub-list [additional-details-section.tsx:AdditionalDetailsSection].
- The patient basics section and guarantor/age logic share `isMinor` [patient-basics-section.tsx:PatientBasicsSection].
- PolicyFields changing payer type clears the payer unless it is the OTHER_PAYER entry [policy-fields.tsx:PolicyFields].
- Pharmacy picker stays open after Select [pharmacies-section.tsx:PharmaciesSection].

## Side Effects

- Network reads: practice users list [provider-dialog.tsx:ProviderDialog], master pharmacies list [pharmacy-picker-dialog.tsx:PharmacyPickerDialog], payer search [policy-fields.tsx:PolicyFields].
- `withCardImages` reads pending image blobs [patient-form-mappers.ts:withCardImages].
- AdditionalDetailsSection calls `setValue` in effects [additional-details-section.tsx:AdditionalDetailsSection].

## Verification

`npm test` from frontend/. Colocated tests: patient-form-mappers.test.ts, patient-add-schema.test.ts, support-person-schema.test.ts (not read in detail for this doc).
