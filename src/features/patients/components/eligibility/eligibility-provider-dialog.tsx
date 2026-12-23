import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Box, Typography } from '@mui/material';
import {
  CustomButton, CustomDialog, CustomLabel, LookupDeniedHint, compactDialogBodySx, compactDialogFooterSx, compactDialogSx,
} from '../../../../components/common';
import { RHFSelect } from '../../../../components/common/rhf-wrappers';
import { isForbidden } from '../../../../api/error-message';
import { formatDate } from '../../../../lib/formatters';
import { useSettingsPracticeUsersList } from '../../../../sdk/settings-practice-users';
import { eligibilityErrorMessage } from './eligibility-benefits';
import { errorTextSx, mutedTextSx } from './eligibility-styles';
import { eligibilityProviderSchema, type EligibilityProviderValues } from './eligibility-provider-schema';

// ponytail: `page_size: 200` is the masters' page cap, as on the billing screens.
const PROVIDERS = { type: 'provider', page_size: 200 } as const;

/**
 * Asked when the appointment's provider was refused (no valid NPI, or Claim.MD has not approved the provider record),
 * or the patient has no appointment to check for. The check runs again
 * with the provider picked; refused again, the reason shows here so the biller can change it and check again.
 */
export default function EligibilityProviderDialog({ date, reason, onPick, onClose }: {
  /** The date of service being checked; blank when the API defaults it (today or the visit's day). */
  date?: string;
  /** Why the last provider was refused. */
  reason: string;
  onPick: (provider: string) => Promise<void>;
  onClose: () => void;
}) {
  // Keyed by the provider profile (what a check's `provider` points at), not the login.
  const users = useSettingsPracticeUsersList(PROVIDERS, { query: { staleTime: 5 * 60 * 1000 } });
  const options = (users.data?.data.results ?? []).flatMap((user) =>
    user.profile_uuid ? [{ value: user.profile_uuid, label: user.full_name }] : []);
  const [failure, setFailure] = useState<string | null>(null);
  const { control, handleSubmit, formState: { isSubmitting } } = useForm<EligibilityProviderValues>({
    resolver: zodResolver(eligibilityProviderSchema),
    defaultValues: { provider: '' },
  });

  const submit = handleSubmit(async ({ provider }) => {
    setFailure(null);
    try {
      await onPick(provider);
    } catch (e) {
      setFailure(eligibilityErrorMessage(e));
    }
  });

  return (
    <CustomDialog title="Change Provider" open onClose={() => !isSubmitting && onClose()} width={{ xs: '100%', md: 480 }} sx={compactDialogSx}>
      <Box component="form" onSubmit={submit} noValidate>
        <Box sx={compactDialogBodySx}>
          <Typography role="alert" sx={{ ...errorTextSx, mb: 1 }}>{failure ?? reason}</Typography>
          <Typography sx={{ ...mutedTextSx, mb: 1.5 }}>
            Select another provider and check again{date ? ` for ${formatDate(date)}` : ''}.
          </Typography>
          <CustomLabel label="Provider" isRequired />
          {isForbidden(users.error) ? (
            <LookupDeniedHint thing="providers" />
          ) : (
            <RHFSelect<EligibilityProviderValues>
              name="provider" control={control} items={options}
              placeholder="Select Provider" ariaLabel="Provider" searchable enableDeselect={false} bgWhite
            />
          )}
        </Box>
        <Box sx={compactDialogFooterSx}>
          <CustomButton variant="outline" disabled={isSubmitting} onClick={onClose}>Cancel</CustomButton>
          <CustomButton type="submit" loading={isSubmitting}>Check Eligibility</CustomButton>
        </Box>
      </Box>
    </CustomDialog>
  );
}
