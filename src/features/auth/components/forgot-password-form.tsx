import type { FormEventHandler } from 'react';
import type { Control } from 'react-hook-form';
import { Box, Divider, Typography } from '@mui/material';
import { RHFInput } from '../../../components/common/rhf-wrappers';
import CustomLabel from '../../../components/common/custom-label/custom-label';
import CustomButton from '../../../components/common/custom-buttons/custom-buttons';
import { palette } from '../../../theme/palette';
import type { ForgotPasswordFormValues } from '../validation/auth-schemas';

interface ForgotPasswordFormProps {
  control: Control<ForgotPasswordFormValues>;
  onSubmit: FormEventHandler<HTMLFormElement>;
  isSubmitting: boolean;
}

/**
 * Presentational forgot-password form: a single email field, the submit CTA and
 * a help footer. All state/handlers are owned by the page, matching
 * `login-form.tsx`.
 */
export default function ForgotPasswordForm({
  control,
  onSubmit,
  isSubmitting,
}: ForgotPasswordFormProps) {
  return (
    <Box
      component="form"
      onSubmit={onSubmit}
      noValidate
      sx={{ display: 'flex', flexDirection: 'column' }}
    >
      <Box sx={{ mb: 2 }}>
        <CustomLabel label="Email Address" isRequired />
        <RHFInput<ForgotPasswordFormValues>
          name="email"
          control={control}
          placeholder="Enter your work email"
          isEmail
          bgWhite
        />
      </Box>

      <CustomButton type="submit" variant="primary" fullWidth loading={isSubmitting}>
        Send Reset Link
      </CustomButton>

      <Divider sx={{ mt: 4 }} />

      {/* Informational, not a link: the "Practice Administrator" is a person at
          the customer's clinic, so there is no in-app destination to send the
          user to. Colored purely for emphasis. */}
      <Typography
        sx={{
          mt: 2,
          textAlign: 'center',
          fontSize: '13px',
          lineHeight: 1.5,
          color: palette.text.secondary,
        }}
      >
        Need help? Contact your{' '}
        <Box component="span" sx={{ color: palette.informative['50'], fontWeight: 500 }}>
          Practice Administrator
        </Box>
        .
      </Typography>
    </Box>
  );
}
