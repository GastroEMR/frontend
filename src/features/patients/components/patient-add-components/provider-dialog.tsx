import { Box } from '@mui/material';
import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm } from 'react-hook-form';
import { CustomButton, CustomDialog, CustomSelect } from '../../../../components/common';
import { useSettingsPracticeUsersList } from '../../../../sdk/settings-practice-users';
import type { PracticeUser } from '../../../../sdk/schemas';
import type { PatientProviderEntry } from '../../types';
import FormField from './form-field';
import { providerSchema, type ProviderFormValues } from './provider-schema';

interface ProviderDialogProps {
  /** Providers already on the record — left out of the list so none is added twice. */
  selectedIds: string[];
  onCancel: () => void;
  onSave: (entry: PatientProviderEntry) => void;
}

/** Enough for every provider a practice defines, in one request. */
const PAGE_SIZE = 200;

/**
 * Picked from the practice's provider directory, not typed: choosing one
 * carries specialty and contact details from that record, so what lands on
 * the patient is the same clinician every other patient carries.
 */
export default function ProviderDialog({ selectedIds, onCancel, onSave }: ProviderDialogProps) {
  const providersQuery = useSettingsPracticeUsersList({
    type: 'provider',
    status: 'active',
    page_size: PAGE_SIZE,
  });
  const catalogue: PracticeUser[] = providersQuery.data?.data.results ?? [];

  const { control, handleSubmit } = useForm<ProviderFormValues>({
    resolver: zodResolver(providerSchema),
    defaultValues: { provider: '' },
  });

  const providerItems = catalogue
    .filter((row) => row.profile_uuid && !selectedIds.includes(row.profile_uuid))
    .map((row) => ({
      value: row.profile_uuid as string,
      label: row.provider?.specialty ? `${row.full_name} — ${row.provider.specialty}` : row.full_name,
    }));

  const save = (values: ProviderFormValues) => {
    const picked = catalogue.find((row) => row.profile_uuid === values.provider);
    onSave({
      id: values.provider,
      providerUuid: values.provider,
      name: picked?.full_name ?? '',
      role: picked?.access_role_name ?? '',
      specialty: picked?.provider?.specialty ?? '',
      institution: '',
      phone: picked?.phone ?? '',
      email: picked?.email ?? '',
      // The directory says `active`; the table chips read `Active`.
      status: picked?.status ? picked.status[0].toUpperCase() + picked.status.slice(1) : 'Active',
    });
  };

  return (
    <CustomDialog title="Provider" open onClose={onCancel} width="38rem">
      <Box component="form" onSubmit={handleSubmit(save)} sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 0.5 }}>
        <FormField label="Provider" required>
          <Controller
            name="provider"
            control={control}
            render={({ field, fieldState }) => (
              <CustomSelect enableDeselect={false}
                name="provider"
                placeholder="Select"
                items={providerItems}
                value={field.value}
                searchable
                onChange={(event) => field.onChange(event.target.value)}
                hasError={!!fieldState.error}
                errorMessage={fieldState.error?.message}
              />
            )}
          />
        </FormField>

        <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1, pt: 0.5 }}>
          <CustomButton variant="outline" size="md" onClick={onCancel}>
            Cancel
          </CustomButton>
          <CustomButton size="md" type="submit">
            Save provider
          </CustomButton>
        </Box>
      </Box>
    </CustomDialog>
  );
}
