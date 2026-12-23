import { Box, Typography } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import CreditCardOutlinedIcon from '@mui/icons-material/CreditCardOutlined';
import { Controller, useFieldArray, useWatch, type Control, type UseFormSetValue } from 'react-hook-form';
import { CustomButton, CustomRadio } from '../../../../components/common';
import { palette } from '../../../../theme/palette';
import { COVERAGE_ORDER_OPTIONS } from '../../constants/patient-add-constants';
import { emptyPolicy, type PatientAddValues } from './patient-add-schema';
import AddSectionCard from './add-section-card';
import PolicyFields from './policy-fields';
import { policiesSx } from './patient-add-styles';

interface InsuranceSectionProps {
  control: Control<PatientAddValues>;
  setValue: UseFormSetValue<PatientAddValues>;
}

/**
 * Coverage, taken at the same desk in the same conversation as the rest of
 * registration — so it is a section, not a tab. One policy per block, added
 * in coverage order. Eligibility lives inside each policy: there is nothing
 * to ask a payer until a policy is on file.
 */
export default function InsuranceSection({ control, setValue }: InsuranceSectionProps) {
  const hasInsurance = useWatch({ control, name: 'hasInsurance' });
  const { fields, append, remove } = useFieldArray({ control, name: 'policies' });

  /** Primary, then Secondary, then Tertiary; past that the desk picks. */
  const addPolicy = () =>
    append(emptyPolicy({ coverageOrder: COVERAGE_ORDER_OPTIONS[fields.length] ?? '' }));

  return (
    <AddSectionCard
      title="Insurance Details"
      icon={<CreditCardOutlinedIcon />}
      tone="info"
      headSlot={
        <Controller
          name="hasInsurance"
          control={control}
          render={({ field }) => (
            <Box sx={{ display: 'flex', gap: 2 }}>
              <CustomRadio name="hasInsurance" label="Yes" value="Yes" checked={field.value === 'Yes'} onChange={() => field.onChange('Yes')} />
              <CustomRadio name="hasInsurance" label="No" value="No" checked={field.value === 'No'} onChange={() => field.onChange('No')} />
            </Box>
          )}
        />
      }
    >
      {hasInsurance === 'Yes' ? (
        <Box sx={policiesSx}>
          {fields.map((policy, index) => (
            <PolicyFields
              key={policy.id}
              control={control}
              index={index}
              setValue={setValue}
              onRemove={fields.length > 1 ? () => remove(index) : undefined}
            />
          ))}
          <Box>
            <CustomButton variant="text" size="sm" icon={<AddIcon sx={{ fontSize: 16 }} />} onClick={addPolicy}>
              Add another insurance
            </CustomButton>
          </Box>
        </Box>
      ) : (
        <Typography sx={{ fontSize: 14, color: palette.text.secondary }}>
          Self-pay — no insurance recorded.
        </Typography>
      )}
    </AddSectionCard>
  );
}
