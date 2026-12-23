import type { FormEventHandler } from 'react';
import type { Control } from 'react-hook-form';
import { Box, Typography } from '@mui/material';
import { RHFInput } from '../../../components/common/rhf-wrappers';
import CustomLabel from '../../../components/common/custom-label/custom-label';
import CustomButton from '../../../components/common/custom-buttons/custom-buttons';
import { CustomCheckbox } from '../../../components/common/custom-checkbox/custom-checkbox';
import MaterialSymbol from '../../../components/common/material-symbol/material-symbol';
import { palette } from '../../../theme/palette';
import type { LoginFormValues } from '../validation/auth-schemas';

interface LoginFormProps {
  control: Control<LoginFormValues>;
  onSubmit: FormEventHandler<HTMLFormElement>;
  isSubmitting: boolean;
  /**
   * "Remember me" — how long this browser holds the session, not how long the
   * tokens are valid for. See `api/auth-tokens.ts`: ticked writes
   * `localStorage` plus cookies that live until the token's own expiry;
   * unticked writes `sessionStorage` and session cookies, which the browser
   * drops when it closes. The backend's `exp` is unchanged either way.
   */
  rememberMe: boolean;
  onRememberMeChange: (checked: boolean) => void;
  /** Omitted when the backend has no password-reset flow — the link is hidden. */
  onForgotPassword?: () => void;
}

/** Presentational login form. All state/handlers are owned by the page. */
export default function LoginForm({
  control,
  onSubmit,
  isSubmitting,
  rememberMe,
  onRememberMeChange,
  onForgotPassword,
}: LoginFormProps) {
  return (
    <Box component="form" onSubmit={onSubmit} noValidate sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Box>
        <CustomLabel label="Email" />
        <RHFInput<LoginFormValues>
          name="email"
          control={control}
          placeholder="Enter Email"
          isEmail
          bgWhite
          InputProps={{
            endAdornment: <MaterialSymbol name="mail" size={18} color={palette.neutral['50']} />,
          }}
        />
      </Box>

      <Box>
        <CustomLabel label="Password" />
        <RHFInput<LoginFormValues>
          name="password"
          control={control}
          placeholder="Enter Password"
          isPassword
          bgWhite
        />
      </Box>

      {/*
        One row: the checkbox at the left, the reset link hard right. It wraps
        rather than squashing — on a 320px screen the link drops under the
        checkbox instead of the two colliding.
      */}
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 1,
          mb: 1,
        }}
      >
        <CustomCheckbox
          checked={rememberMe}
          onChange={onRememberMeChange}
          label="Remember me"
          size="sm"
        />

        {onForgotPassword && (
          <Typography
            component="button"
            type="button"
            onClick={onForgotPassword}
            sx={{
              background: 'none',
              border: 'none',
              cursor: 'pointer',
              p: 0,
              fontSize: '14px',
              fontWeight: 500,
              color: palette.primary.main,
              textDecoration: 'underline',
              textUnderlineOffset: '2px',
            }}
          >
            Forgot Password
          </Typography>
        )}
      </Box>

      <CustomButton type="submit" variant="primary" fullWidth loading={isSubmitting}>
        Log In
      </CustomButton>
    </Box>
  );
}
