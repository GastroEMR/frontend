import { Box } from '@mui/material';
import VerifiedUserOutlinedIcon from '@mui/icons-material/VerifiedUserOutlined';
import { Controller, type Control } from 'react-hook-form';
import { CustomCheckbox } from '../../../../components/common';
import { RHFInput, RHFSelect } from '../../../../components/common/rhf-wrappers';
import { toSelectItems } from '../../../../lib/select-options';
import {
  CAHPS_OPTIONS,
  MEDICATION_HISTORY_IMPORT_OPTIONS,
  PROTECT_DATA_OPTIONS,
} from '../../constants/patient-add-constants';
import type { PatientAddValues } from './patient-add-schema';
import AddSectionCard from './add-section-card';
import FormField from './form-field';
import { formGridSx, stackChecksSx } from './patient-add-styles';

interface InformationSharingSectionProps {
  control: Control<PatientAddValues>;
}

/** A checkbox bound into the form — no RHF wrapper exists for checkboxes. */
function CheckField({
  control,
  name,
  label,
}: {
  control: Control<PatientAddValues>;
  name: 'privacyPolicy' | 'declineReminders' | 'excludeClinicalReports';
  label: string;
}) {
  return (
    <Controller
      name={name}
      control={control}
      render={({ field }) => (
        <CustomCheckbox checked={field.value} onChange={() => field.onChange(!field.value)} label={label} />
      )}
    />
  );
}

/**
 * Consent and restrictions. Field names and order are the legacy system's,
 * verbatim — these labels are what staff, policy documents and auditors quote,
 * not descriptions we are free to improve.
 */
export default function InformationSharingSection({ control }: InformationSharingSectionProps) {
  return (
    <AddSectionCard title="Information Sharing" icon={<VerifiedUserOutlinedIcon />} tone="warning">
      <Box sx={formGridSx}>
        <Box sx={stackChecksSx}>
          <CheckField control={control} name="privacyPolicy" label="Privacy Policy" />
        </Box>

        <FormField label="Protect Data">
          <RHFSelect<PatientAddValues> name="protectData" control={control} placeholder="Select" items={toSelectItems(PROTECT_DATA_OPTIONS)} />
        </FormField>
        {/* A consent, not a capability: history is fetched only where allowed. */}
        <FormField label="Medication History Import">
          <RHFSelect<PatientAddValues> name="medicationHistoryImport" control={control} placeholder="Select" items={toSelectItems(MEDICATION_HISTORY_IMPORT_OPTIONS)} />
        </FormField>
        <FormField label="CAHPS State Restriction">
          <RHFSelect<PatientAddValues> name="cahps" control={control} placeholder="Select" items={toSelectItems(CAHPS_OPTIONS)} />
        </FormField>
        {/* OAS CAHPS leaves both out of the survey vendor's file. */}
        <FormField label="Resides in Nursing Home">
          <RHFSelect<PatientAddValues> name="residesInNursingHome" control={control} placeholder="Select" items={toSelectItems(CAHPS_OPTIONS)} />
        </FormField>
        <FormField label="Incarcerated">
          <RHFSelect<PatientAddValues> name="incarcerated" control={control} placeholder="Select" items={toSelectItems(CAHPS_OPTIONS)} />
        </FormField>

        <FormField label="Patient Data Restrictions">
          <RHFInput<PatientAddValues> name="patientDataRestrictions" control={control} placeholder="" disableField />
        </FormField>

        {/* What the patient has asked not to receive — last thing asked. */}
        <Box sx={stackChecksSx}>
          <CheckField
            control={control}
            name="declineReminders"
            label="Patient declines to receive preventive and follow up care reminders"
          />
          <CheckField
            control={control}
            name="excludeClinicalReports"
            label="Exclude from clinical reports (Hide name on financial reports)"
          />
        </Box>
      </Box>
    </AddSectionCard>
  );
}
