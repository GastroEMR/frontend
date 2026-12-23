import type { ReactNode } from 'react';
import { Box, Typography } from '@mui/material';
import PersonOutlineOutlinedIcon from '@mui/icons-material/PersonOutlineOutlined';
import { useWatch, type Control } from 'react-hook-form';
import dayjs from '../../../../lib/dayjs';
import { SkippableField } from '../../../../components/common';
import { RHFDatePicker, RHFInput, RHFSelect } from '../../../../components/common/rhf-wrappers';
import { toSelectItems } from '../../../../lib/select-options';
import {
  BIRTH_SEX_OPTIONS,
  CONTACT_PREFERENCE_OPTIONS,
  COUNTRY_OPTIONS,
  PREFERRED_LAB_OPTIONS,
  PREFIX_OPTIONS,
  SUFFIX_OPTIONS,
  US_STATE_OPTIONS,
} from '../../constants/patient-add-constants';
import { isMinor, type PatientAddValues } from './patient-add-schema';
import AddSectionCard from './add-section-card';
import FormField from './form-field';
import { ageSx, dobCellSx, fieldHintSx, formGridSx } from './patient-add-styles';

interface PatientBasicsSectionProps {
  control: Control<PatientAddValues>;
  /** The lead-conversion strip, when this record started as a website lead. */
  headSlot?: ReactNode;
}

/**
 * Who the patient is and how to reach them. Address order is the system's one
 * sequence — Country first because it decides the State list, then the five
 * lines as they appear on an envelope.
 */
export default function PatientBasicsSection({ control, headSlot }: PatientBasicsSectionProps) {
  const dob = useWatch({ control, name: 'dob' });
  const age = dob && dayjs(dob).isValid() ? `${dayjs().diff(dayjs(dob), 'year')} yr` : '—';
  // The same test that reveals the Guarantor section further down, from the
  // same function — the two must never disagree about who counts as a minor.
  const isMinorPatient = isMinor(dob);

  return (
    <AddSectionCard title="Patient Basic Details" icon={<PersonOutlineOutlinedIcon />} headSlot={headSlot}>
      <Box sx={formGridSx}>
        <FormField label="Prefix">
          <RHFSelect<PatientAddValues> name="prefix" control={control} placeholder="Select" items={toSelectItems(PREFIX_OPTIONS)} />
        </FormField>
        <FormField label="First Name" required>
          <RHFInput<PatientAddValues> name="firstName" control={control} placeholder="Enter First Name" />
        </FormField>
        <FormField label="Middle Name">
          <RHFInput<PatientAddValues> name="middleName" control={control} placeholder="Enter Middle Name" />
        </FormField>

        <FormField label="Last Name" required>
          <RHFInput<PatientAddValues> name="lastName" control={control} placeholder="Enter Last Name" />
        </FormField>
        <FormField label="Suffix">
          <RHFSelect<PatientAddValues> name="suffix" control={control} placeholder="Select" items={toSelectItems(SUFFIX_OPTIONS)} />
        </FormField>
        <FormField label="Preferred Name">
          <RHFInput<PatientAddValues> name="preferredName" control={control} placeholder="Enter Preferred Name" />
        </FormField>

        <Box sx={dobCellSx}>
          <FormField label="Date of Birth" required>
            <RHFDatePicker<PatientAddValues> name="dob" control={control} disableFuture />
          </FormField>
          <Typography sx={ageSx}>{age}</Typography>
        </Box>
        <FormField label="Sex at Birth" required>
          <RHFSelect<PatientAddValues> enableDeselect={false} name="birthSex" control={control} placeholder="Select" items={toSelectItems(BIRTH_SEX_OPTIONS)} />
        </FormField>
        {/* One field, not three boxes — the dashes are formatting. */}
        <FormField label="Social Security Number">
          <RHFInput<PatientAddValues> name="ssn" control={control} placeholder="000-00-0000" ssn />
        </FormField>

        <FormField label="Country" required>
          <RHFSelect<PatientAddValues> enableDeselect={false} name="country" control={control} placeholder="Select" items={toSelectItems(COUNTRY_OPTIONS)} />
        </FormField>
        <FormField label="Address Line 1" required>
          <RHFInput<PatientAddValues> name="addressLine1" control={control} placeholder="Street Address" />
        </FormField>
        <FormField label="Address Line 2">
          <RHFInput<PatientAddValues> name="addressLine2" control={control} placeholder="Apt, Suite, Unit (Optional)" />
        </FormField>
        <FormField label="City" required>
          <RHFInput<PatientAddValues> name="city" control={control} placeholder="Enter City" />
        </FormField>
        <FormField label="State" required>
          <RHFSelect<PatientAddValues> enableDeselect={false} name="state" control={control} placeholder="Select" searchable items={toSelectItems(US_STATE_OPTIONS)} />
        </FormField>
        <FormField label="ZIP" required>
          <RHFInput<PatientAddValues> name="zip" control={control} placeholder="00000" zipCode />
        </FormField>

        <SkippableField<PatientAddValues>
          control={control} label="Mobile Phone" name="mobilePhone" noteName="mobileNote"
          required placeholder="(000) 000-0000" phone
        />
        <FormField label="Home Phone">
          <RHFInput<PatientAddValues> name="homePhone" control={control} placeholder="(000) 000-0000" phone />
        </FormField>
        <FormField label="Work Phone">
          <RHFInput<PatientAddValues> name="workPhone" control={control} placeholder="(000) 000-0000" phone />
        </FormField>

        {/*
          Required for an adult, optional for a minor — a twelve-year-old
          usually has no address, and the Guarantor section below takes over as
          the contact of record. The mark follows the DOB rather than staying
          on, so the form does not ask for something it will then accept
          without.
        */}
        <SkippableField<PatientAddValues>
          control={control} label="E-mail" name="email" noteName="emailNote"
          required={!isMinorPatient} placeholder="name@example.com" isEmail
          hint={isMinorPatient && (
            <Typography sx={fieldHintSx}>
              Not required under 18 — the guarantor’s e-mail is used.
            </Typography>
          )}
        />
        <FormField label="Contact Preference">
          <RHFSelect<PatientAddValues> name="contactPreference" control={control} placeholder="Select" items={toSelectItems(CONTACT_PREFERENCE_OPTIONS)} />
        </FormField>
        <FormField label="Preferred Electronic Clinical Lab">
          <RHFSelect<PatientAddValues> name="preferredLab" control={control} placeholder="Select" items={toSelectItems(PREFERRED_LAB_OPTIONS)} />
        </FormField>
      </Box>
    </AddSectionCard>
  );
}
