import { Box, Typography } from '@mui/material';
import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm } from 'react-hook-form';
import { CustomButton, CustomCheckbox, CustomDialog } from '../../../../components/common';
import { RHFInput, RHFSelect } from '../../../../components/common/rhf-wrappers';
import { palette } from '../../../../theme/palette';
import { toSelectItems } from '../../../../lib/select-options';
import { SUPPORT_RELATIONSHIP_OPTIONS } from '../../constants/patient-add-constants';
import type { SupportPerson } from '../../types';
import FormField from './form-field';
import { phoneDigits, supportPersonSchema, type SupportPersonValues } from './support-person-schema';

interface SupportPersonDialogProps {
  /** People already on the record — their contact numbers cannot be reused. */
  existing: SupportPerson[];
  /** The row being edited; absent when adding. */
  initial?: SupportPerson;
  onCancel: () => void;
  onSave: (values: SupportPersonValues) => void;
}

const GRID = {
  display: 'grid',
  gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' },
  gap: 2,
} as const;

/**
 * Two permissions, two ticks — an emergency contact may be rung, a HIPAA
 * contact may be told things, and "both" is simply both boxes. No notes field:
 * what this person may hear is said by the two boxes and nowhere else.
 */
export default function SupportPersonDialog({ existing, initial, onCancel, onSave }: SupportPersonDialogProps) {
  const { control, handleSubmit, setError } = useForm<SupportPersonValues>({
    resolver: zodResolver(supportPersonSchema),
    defaultValues: {
      firstName: initial?.firstName ?? '',
      lastName: initial?.lastName ?? '',
      relationship: initial?.relationship ?? '',
      phone: initial?.phone ?? '',
      email: initial?.email ?? '',
      emergency: initial?.emergency ?? false,
      hipaa: initial?.hipaa ?? false,
    },
  });

  /* One chart may not list a contact number twice (digits compared), whatever
     the names — the rule the API applies too. */
  const save = (values: SupportPersonValues) => {
    if (existing.some((person) => phoneDigits(person.phone) === phoneDigits(values.phone))) {
      setError('phone', { type: 'duplicate', message: 'Support Person contact number already exists.' }, { shouldFocus: true });
      return;
    }
    onSave(values);
  };

  return (
    <CustomDialog title="Support person" open onClose={onCancel} width="34rem">
      <Box component="form" onSubmit={handleSubmit(save)} sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 0.5 }}>
        <Box sx={GRID}>
          <FormField label="First Name" required>
            <RHFInput<SupportPersonValues> name="firstName" control={control} placeholder="Enter First Name" />
          </FormField>
          <FormField label="Last Name" required>
            <RHFInput<SupportPersonValues> name="lastName" control={control} placeholder="Enter Last Name" />
          </FormField>

          <FormField label="Relationship to Patient" required>
            <RHFSelect<SupportPersonValues> enableDeselect={false} name="relationship" control={control} placeholder="Select" items={toSelectItems(SUPPORT_RELATIONSHIP_OPTIONS)} />
          </FormField>
          <FormField label="Contact Number" required>
            <RHFInput<SupportPersonValues> name="phone" control={control} placeholder="(000) 000-0000" phone />
          </FormField>
        </Box>

        <FormField label="E-mail">
          <RHFInput<SupportPersonValues> name="email" control={control} placeholder="name@example.com" isEmail />
        </FormField>

        <Box>
          <Typography sx={{ mb: 0.75, fontSize: 13, color: palette.text.secondary }}>Permissions</Typography>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.75 }}>
            <Controller
              name="emergency"
              control={control}
              render={({ field }) => (
                <CustomCheckbox checked={field.value} onChange={() => field.onChange(!field.value)} label="Emergency Contact" />
              )}
            />
            <Controller
              name="hipaa"
              control={control}
              render={({ field }) => (
                <CustomCheckbox checked={field.value} onChange={() => field.onChange(!field.value)} label="HIPAA Approved" />
              )}
            />
          </Box>
        </Box>

        <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1, pt: 0.5 }}>
          <CustomButton variant="outline" size="md" onClick={onCancel}>
            Cancel
          </CustomButton>
          <CustomButton size="md" type="submit">
            Save support person
          </CustomButton>
        </Box>
      </Box>
    </CustomDialog>
  );
}
