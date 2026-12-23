import { Box, Typography } from '@mui/material';
import AttachMoneyIcon from '@mui/icons-material/AttachMoney';
import type { Dayjs } from '../../../../lib/dayjs';
import { useWatch, type Control } from 'react-hook-form';
import { RHFDatePicker, RHFInput, RHFSelect, RHFTextArea } from '../../../../components/common/rhf-wrappers';
import { palette } from '../../../../theme/palette';
import { toSelectItems } from '../../../../lib/select-options';
import {
  COUNTRY_OPTIONS,
  GUARANTOR_GENDER_OPTIONS,
  GUARANTOR_RELATIONSHIP_OPTIONS,
  SUFFIX_OPTIONS,
  US_STATE_OPTIONS,
} from '../../constants/patient-add-constants';
import { msg } from '../../../../lib/field-schemas';
import { ADULT_AGE, isMinor, type PatientAddValues } from './patient-add-schema';
import AddSectionCard from './add-section-card';
import FormField from './form-field';
import { fieldHintSx, formGridSx, wideSx } from './patient-add-styles';

interface GuarantorSectionProps {
  control: Control<PatientAddValues>;
}

/**
 * Only rendered while the date of birth makes the patient a minor — an adult
 * is their own guarantor and the record says so without being asked.
 *
 * The guarantor's address is typed in full, never copied from the patient's: a
 * billing address is the one on file for the person paying, and it is not
 * always the address the child sleeps at.
 */
/** The guarantor answers for the bill, so must be an adult (the schema repeats this on Save). */
const guarantorAgeCheck = (dob: Dayjs) =>
  isMinor(dob.format('YYYY-MM-DD')) ? msg.minAge('Guarantor', ADULT_AGE) : null;

export default function GuarantorSection({ control }: GuarantorSectionProps) {
  /** With no address on the patient, this guarantor IS how the chart is reached. */
  const patientEmail = useWatch({ control, name: 'email' });
  const isContactOfRecord = !patientEmail?.trim();

  return (
    <AddSectionCard
      title="Guarantor"
      icon={<AttachMoneyIcon />}
      tone="info"
      headSlot={
        <Typography
          sx={{
            fontSize: 11,
            fontWeight: 600,
            letterSpacing: '0.08em',
            color: palette.text.secondary,
          }}
        >
          Patient is under 18
        </Typography>
      }
    >
      <Box sx={formGridSx}>
        <FormField label="Patient Relationship" required>
          <RHFSelect<PatientAddValues> enableDeselect={false} name="guarantorRelationship" control={control} placeholder="Select" items={toSelectItems(GUARANTOR_RELATIONSHIP_OPTIONS)} />
        </FormField>
        <FormField label="First Name" required>
          <RHFInput<PatientAddValues> name="guarantorFirst" control={control} placeholder="Enter First Name" />
        </FormField>
        <FormField label="Middle Name">
          <RHFInput<PatientAddValues> name="guarantorMiddle" control={control} placeholder="Enter Middle Name" />
        </FormField>

        <FormField label="Last Name" required>
          <RHFInput<PatientAddValues> name="guarantorLast" control={control} placeholder="Enter Last Name" />
        </FormField>
        <FormField label="Suffix">
          <RHFSelect<PatientAddValues> name="guarantorSuffix" control={control} placeholder="Select" items={toSelectItems(SUFFIX_OPTIONS)} />
        </FormField>
        <FormField label="Date of Birth">
          <RHFDatePicker<PatientAddValues> name="guarantorDob" control={control} disableFuture validateOnBlur={guarantorAgeCheck} />
        </FormField>

        <FormField label="Gender">
          <RHFSelect<PatientAddValues> name="guarantorGender" control={control} placeholder="Select" items={toSelectItems(GUARANTOR_GENDER_OPTIONS)} />
        </FormField>
        <FormField label="Social Security Number">
          <RHFInput<PatientAddValues> name="guarantorSsn" control={control} placeholder="000-00-0000" ssn />
        </FormField>
        <FormField label="Cell Phone">
          <RHFInput<PatientAddValues> name="guarantorCell" control={control} placeholder="(000) 000-0000" phone />
        </FormField>

        <FormField label="Home Phone">
          <RHFInput<PatientAddValues> name="guarantorHome" control={control} placeholder="(000) 000-0000" phone />
        </FormField>
        <FormField label="Work Phone">
          <RHFInput<PatientAddValues> name="guarantorWork" control={control} placeholder="(000) 000-0000" phone />
        </FormField>
        {/* A billing address can differ from a clinical one, so the
            guarantor's contact details are asked for rather than assumed.

            The e-mail is always required for a minor. When the patient has
            none of their own it is also the only way to reach this chart: the
            portal invite goes here, and so does everything after it. */}
        <FormField label="E-mail" required>
          <RHFInput<PatientAddValues> name="guarantorEmail" control={control} placeholder="name@example.com" isEmail />
          {isContactOfRecord && (
            <Typography sx={fieldHintSx}>
              This patient has no e-mail — the portal invite is sent here.
            </Typography>
          )}
        </FormField>

        {/* Same five, same order as the patient's block above. */}
        <FormField label="Country">
          <RHFSelect<PatientAddValues> name="guarantorCountry" control={control} placeholder="Select" items={toSelectItems(COUNTRY_OPTIONS)} />
        </FormField>
        <FormField label="Address Line 1" required>
          <RHFInput<PatientAddValues> name="guarantorAddress1" control={control} placeholder="Street Address" />
        </FormField>
        <FormField label="Address Line 2">
          <RHFInput<PatientAddValues> name="guarantorAddress2" control={control} placeholder="Apt, Suite, Unit (Optional)" />
        </FormField>

        <FormField label="City" required>
          <RHFInput<PatientAddValues> name="guarantorCity" control={control} placeholder="Enter City" />
        </FormField>
        <FormField label="State">
          <RHFSelect<PatientAddValues> name="guarantorState" control={control} placeholder="Select" searchable items={toSelectItems(US_STATE_OPTIONS)} />
        </FormField>
        <FormField label="ZIP" required>
          <RHFInput<PatientAddValues> name="guarantorZip" control={control} placeholder="00000" zipCode />
        </FormField>

        <Box sx={wideSx}>
          <FormField label="Comments">
            <RHFTextArea<PatientAddValues> name="guarantorComments" control={control} placeholder="Anything the billing desk should know" minRow={2} />
          </FormField>
        </Box>
      </Box>
    </AddSectionCard>
  );
}
