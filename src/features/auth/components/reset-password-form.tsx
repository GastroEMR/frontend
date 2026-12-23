import type { FormEventHandler } from 'react';
import type { Control } from 'react-hook-form';
import { Box } from '@mui/material';
import { RHFInput } from '../../../components/common/rhf-wrappers';
import CustomLabel from '../../../components/common/custom-label/custom-label';
import CustomButton from '../../../components/common/custom-buttons/custom-buttons';
import type { ResetPasswordFormValues } from '../validation/auth-schemas';

interface ResetPasswordFormProps {
  control: Control<ResetPasswordFormValues>;
  onSubmit: FormEventHandler<HTMLFormElement>;
  isSubmitting: boolean;
  /** What the submit button says — the page decides set vs reset. */
  submitLabel: string;
  /** True on a first-time invite: the fields are a password, not a NEW one. */
  isSetup?: boolean;
}

/**
 * Presentational reset-password form: new password + confirmation.
 *
 * Carries no `uid`/`token` fields — those ride in the URL and are read by the
 * page, so they never become user-editable inputs.
 */
export default function ResetPasswordForm({
  control,
  onSubmit,
  isSubmitting,
  submitLabel,
  isSetup = false,
}: ResetPasswordFormProps) {
  return (
    <Box
      component="form"
      onSubmit={onSubmit}
      noValidate
      sx={{ display: 'flex', flexDirection: 'column' }}
    >
      <Box sx={{ mb: 2 }}>
        <CustomLabel label={isSetup ? 'Password' : 'New Password'} isRequired />
        <RHFInput<ResetPasswordFormValues>
          name="newPassword"
          control={control}
          placeholder={isSetup ? 'Enter a password' : 'Enter new password'}
          isPassword
          bgWhite
        />
      </Box>

      <Box sx={{ mb: 2 }}>
        <CustomLabel label="Confirm Password" isRequired />
        <RHFInput<ResetPasswordFormValues>
          name="confirmPassword"
          control={control}
          placeholder={isSetup ? 'Re-enter password' : 'Re-enter new password'}
          isPassword
          bgWhite
        />
      </Box>

      <CustomButton type="submit" variant="primary" fullWidth loading={isSubmitting}>
        {submitLabel}
      </CustomButton>
    </Box>
  );
}
