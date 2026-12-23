import { useEffect } from 'react';
import { Box } from '@mui/material';
import LayersOutlinedIcon from '@mui/icons-material/LayersOutlined';
import { useWatch, type Control, type UseFormSetValue } from 'react-hook-form';
import { RHFInput, RHFSelect } from '../../../../components/common/rhf-wrappers';
import { toSelectItems } from '../../../../lib/select-options';
import {
  ETHNICITY_DETAILS,
  ETHNICITY_OPTIONS,
  GENDER_IDENTITY_OPTIONS,
  LANGUAGE_OPTIONS,
  MARITAL_STATUS_OPTIONS,
  NATIONALITY_OPTIONS,
  PATIENT_TYPE_OPTIONS,
  PRONOUN_OPTIONS,
  RACE_DETAILS,
  RACE_OPTIONS,
  SEX_FOR_CLINICAL_USE_OPTIONS,
  SEXUAL_ORIENTATION_OPTIONS,
  TRIBAL_AFFILIATION_OPTIONS,
} from '../../constants/patient-add-constants';
import type { PatientAddValues } from './patient-add-schema';
import AddSectionCard from './add-section-card';
import FormField from './form-field';
import { formGridSx } from './patient-add-styles';

interface AdditionalDetailsSectionProps {
  control: Control<PatientAddValues>;
  setValue: UseFormSetValue<PatientAddValues>;
}

/**
 * Demographics, asked of everyone and left blank when not answered. Each
 * detail qualifier carries the sub-list of the value beside it (Asian →
 * Asian Indian, Chinese, …) and stays disabled while that value has no
 * sub-list — a race detail on its own means nothing.
 */
export default function AdditionalDetailsSection({ control, setValue }: AdditionalDetailsSectionProps) {
  const nationality = useWatch({ control, name: 'nationality' });
  const race = useWatch({ control, name: 'race' });
  const ethnicity = useWatch({ control, name: 'ethnicity' });
  const raceDetails = useWatch({ control, name: 'raceDetails' });
  const ethnicityDetails = useWatch({ control, name: 'ethnicityDetails' });

  const raceDetailOptions = RACE_DETAILS[race] ?? [];
  const ethnicityDetailOptions = ETHNICITY_DETAILS[ethnicity] ?? [];

  // A change of parent must never leave a detail from the old sub-list behind.
  useEffect(() => {
    if (raceDetails && !(RACE_DETAILS[race] ?? []).includes(raceDetails)) {
      setValue('raceDetails', '');
    }
  }, [race, raceDetails, setValue]);
  useEffect(() => {
    if (ethnicityDetails && !(ETHNICITY_DETAILS[ethnicity] ?? []).includes(ethnicityDetails)) {
      setValue('ethnicityDetails', '');
    }
  }, [ethnicity, ethnicityDetails, setValue]);

  return (
    <AddSectionCard title="Additional Details" icon={<LayersOutlinedIcon />}>
      <Box sx={formGridSx}>
        <FormField label="Type">
          <RHFSelect<PatientAddValues> name="patientType" control={control} placeholder="Select" items={toSelectItems(PATIENT_TYPE_OPTIONS)} />
        </FormField>
        <FormField label="Nationality">
          <RHFSelect<PatientAddValues> name="nationality" control={control} placeholder="Select" items={toSelectItems(NATIONALITY_OPTIONS)} />
        </FormField>
        {nationality === 'Other' && (
          <FormField label="State the nationality" required>
            <RHFInput<PatientAddValues> name="nationalityOther" control={control} placeholder="Enter Nationality" />
          </FormField>
        )}
        <FormField label="Marital Status">
          <RHFSelect<PatientAddValues> name="maritalStatus" control={control} placeholder="Select" items={toSelectItems(MARITAL_STATUS_OPTIONS)} />
        </FormField>

        {/* The RECORD status — active/inactive — which drives directory tabs. */}
        {/* <FormField label="Status">
          <RHFSelect<PatientAddValues> name="patientStatus" control={control} placeholder="Select" items={toSelectItems(PATIENT_STATUS_OPTIONS)} />
        </FormField> */}
        <FormField label="Race">
          <RHFSelect<PatientAddValues> name="race" control={control} placeholder="Select" items={toSelectItems(RACE_OPTIONS)} />
        </FormField>
        <FormField label="Race Details">
          <RHFSelect<PatientAddValues> name="raceDetails" control={control} placeholder="Select" items={toSelectItems(raceDetailOptions)} isDisabled={!raceDetailOptions.length} />
        </FormField>

        <FormField label="Ethnicity">
          <RHFSelect<PatientAddValues> name="ethnicity" control={control} placeholder="Select" items={toSelectItems(ETHNICITY_OPTIONS)} />
        </FormField>
        <FormField label="Ethnicity Details">
          <RHFSelect<PatientAddValues> name="ethnicityDetails" control={control} placeholder="Select" items={toSelectItems(ethnicityDetailOptions)} isDisabled={!ethnicityDetailOptions.length} />
        </FormField>
        <FormField label="Tribal Affiliation">
          <RHFSelect<PatientAddValues> name="tribalAffiliation" control={control} placeholder="Select" items={toSelectItems(TRIBAL_AFFILIATION_OPTIONS)} />
        </FormField>

        <FormField label="Preferred Language">
          <RHFSelect<PatientAddValues> name="language" control={control} placeholder="Select" items={toSelectItems(LANGUAGE_OPTIONS)} />
        </FormField>
        <FormField label="Sexual Orientation">
          <RHFSelect<PatientAddValues> name="sexualOrientation" control={control} placeholder="Select" items={toSelectItems(SEXUAL_ORIENTATION_OPTIONS)} />
        </FormField>
        <FormField label="Gender Identity">
          <RHFSelect<PatientAddValues> name="genderIdentity" control={control} placeholder="Select" items={toSelectItems(GENDER_IDENTITY_OPTIONS)} />
        </FormField>

        <FormField label="Pronouns">
          <RHFSelect<PatientAddValues> name="pronouns" control={control} placeholder="Select" items={toSelectItems(PRONOUN_OPTIONS)} />
        </FormField>
        <FormField label="Sex for Clinical Use">
          <RHFSelect<PatientAddValues> name="sexForClinicalUse" control={control} placeholder="Select" items={toSelectItems(SEX_FOR_CLINICAL_USE_OPTIONS)} />
        </FormField>
        {/* Useful for matching an incoming record; matching does not care when
            the name changed, so no From/To dates. */}
        <FormField label="Previous Name">
          <RHFInput<PatientAddValues> name="previousName" control={control} placeholder="Enter Previous Name" />
        </FormField>
      </Box>
    </AddSectionCard>
  );
}
