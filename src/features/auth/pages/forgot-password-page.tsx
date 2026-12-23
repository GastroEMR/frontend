import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useNavigate } from 'react-router-dom';
import AuthLayout from '../components/auth-layout';
import BackToSignInLink from '../components/back-to-sign-in-link';
import CheckEmailPanel from '../components/check-email-panel';
import ForgotPasswordForm from '../components/forgot-password-form';
import {
  forgotPasswordSchema,
  type ForgotPasswordFormValues,
} from '../validation/auth-schemas';
import { useSnackbar } from '../../../hooks/use-snackbar';
import { useAuthPasswordResetCreate } from '../../../sdk/auth';
import { describeAuthError } from '../auth-error-message';
import { useAuthPaths } from '../auth-paths';

/**
 * Forgot-password page — requests a reset link via
 * `POST /api/auth/password-reset/`. The emailed link lands on
 * `reset-password-page.tsx`, which reads the `uid`/`token` out of the URL.
 */
export default function ForgotPasswordPage() {
  const navigate = useNavigate();
  const paths = useAuthPaths();
  const [isSent, setIsSent] = useState(false);
  const { showError, snackbar } = useSnackbar();

  const { control, handleSubmit, getValues } = useForm<ForgotPasswordFormValues>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: '' },
  });

  const resetMutation = useAuthPasswordResetCreate({
    mutation: {
      onSuccess: () => setIsSent(true),
      // Report what the backend said rather than masking it. Note this does
      // give up the endpoint's anti-enumeration property on the error path: if
      // the API answers a 400 that names an unknown address, the user sees it.
      onError: (error) =>
        showError(
          describeAuthError(error, 'Unable to send the reset link. Please try again.'),
        ),
    },
  });

  const send = (email: string) => resetMutation.mutate({ data: { email } });

  const onSubmit = handleSubmit((values) => send(values.email));

  if (isSent) {
    return (
      <AuthLayout>
        <CheckEmailPanel
          onBackToLogin={() => navigate(paths.login)}
          // The form unmounts here but `useForm` lives on this page, so the
          // address it was submitted with is the one that gets used again.
          onResend={() => send(getValues('email'))}
        />
        {snackbar}
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title="Forgot Password"
      subtitle="Enter your registered email address. We'll send you a password reset link."
      backLink={<BackToSignInLink onClick={() => navigate(paths.login)} />}
    >
      <ForgotPasswordForm
        control={control}
        onSubmit={onSubmit}
        isSubmitting={resetMutation.isPending}
      />
      {snackbar}
    </AuthLayout>
  );
}
