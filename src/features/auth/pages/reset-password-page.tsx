import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Typography } from '@mui/material';
import AuthLayout from '../components/auth-layout';
import BackToSignInLink from '../components/back-to-sign-in-link';
import ResetPasswordForm from '../components/reset-password-form';
import {
  resetPasswordSchema,
  type ResetPasswordFormValues,
} from '../validation/auth-schemas';
import { useSnackbar } from '../../../hooks/use-snackbar';
import { CardSkeleton } from '../../../components/common';
import {
  useAuthPasswordResetCheckRetrieve,
  useAuthPasswordResetConfirmCreate,
} from '../../../sdk/auth';
import type { PasswordResetConfirm } from '../../../sdk/schemas';
import { describeAuthError } from '../auth-error-message';
import { palette } from '../../../theme/palette';
import { useAuthPaths } from '../auth-paths';

/**
 * Used only when the confirm endpoint sends no body of its own — which its
 * OpenAPI schema says is every status. A failure here is almost always one of
 * two things: the link is stale or already spent, or Django's validator chain
 * rejected the password. Name both rather than guess between them.
 */
const CONFIRM_FALLBACK =
  'This reset link is invalid or has expired, or the password was rejected. Request a new link and choose a stronger password.';

/**
 * Reset-password page — the destination of the emailed reset link.
 *
 * The link carries Django's `uid` (base64 user pk) and `token`. Which URL shape
 * the backend emails is its own setting, so both are accepted:
 *   /reset-password/:uid/:token        (path params)
 *   /reset-password?uid=...&token=...  (query string)
 * Path params win when both are present. The user only ever types the two
 * password fields; the credentials pass straight through from the URL into the
 * `PasswordResetConfirm` body.
 */
export default function ResetPasswordPage() {
  const navigate = useNavigate();
  const paths = useAuthPaths();
  const params = useParams();
  const [searchParams] = useSearchParams();
  const { showError, snackbar } = useSnackbar();

  const uid = params.uid ?? searchParams.get('uid') ?? '';
  const token = params.token ?? searchParams.get('token') ?? '';
  const hasCredentials = Boolean(uid && token);
  /*
   * Where to go after signing in. The patient's "complete your forms" mail
   * points here rather than at the form itself while no password is set — a
   * form link behind the login gate is a dead end for someone who has none —
   * and carries the form as `next`, which the login page already honours.
   *
   * An invite link carries `setup=1` — the account has never had a password.
   * Same screen, same endpoint; only the wording changes, because offering to
   * "reset" a password nobody has ever set reads as the wrong email.
   */
  const isSetup = searchParams.get('setup') === '1';
  const next = searchParams.get('next');
  const signInPath = next ? `${paths.login}?next=${encodeURIComponent(next)}` : paths.login;

  /*
   * Is the link still good? Asked BEFORE the form is drawn, because every
   * invite token is single-use: someone who has already set their password
   * (or let the link expire) would otherwise be shown a password form that
   * can only fail, which is what made a used link look like it had done
   * nothing. Read-only on the server — asking does not spend the token.
   */
  const linkCheck = useAuthPasswordResetCheckRetrieve(
    { uid, token },
    { query: { enabled: hasCredentials, retry: false } },
  );
  const linkIsDead = linkCheck.data?.data.valid === false;

  useEffect(() => {
    if (!linkIsDead) return;
    navigate(signInPath, {
      replace: true,
      state: {
        notice: `Your password is already set, or this link has expired. ${
          next ? 'Sign in to carry on.' : 'Sign in, or use Forgot Password.'
        }`,
        noticeTone: 'error',
        signIn: true,
      },
    });
  }, [linkIsDead, navigate, next, signInPath]);

  const { control, handleSubmit } = useForm<ResetPasswordFormValues>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { newPassword: '', confirmPassword: '' },
  });

  const confirmMutation = useAuthPasswordResetConfirmCreate({
    mutation: {
      onSuccess: (response) => {
        // A non-2xx already threw in the fetch client, so this only narrows for TS.
        if (response.status !== 200) {
          showError('Unable to reset your password. Please try again.');
          return;
        }
        // Hand the confirmation to the login page, which surfaces `notice` as a
        // one-time success toast.
        // The portal's own sign-in when the link came from a patient's
        // welcome email, the practice's otherwise — `portalOf` decides where
        // they land AFTER signing in, but this is the form they meet first.
        navigate(signInPath, {
          replace: true,
          // `signIn`: the sign-in form itself, even in a browser that already holds somebody else's session
          // (KAN-704) — the person who just set this password is not signed in yet.
          state: { notice: `Your password has been ${isSetup ? 'set' : 'reset'}. Please sign in.`, signIn: true },
        });
      },
      // A spent link never reaches here: the check above redirects it to
      // sign-in before the form is drawn.
      onError: (error) => showError(describeAuthError(error, CONFIRM_FALLBACK)),
    },
  });

  const onSubmit = handleSubmit((values) => {
    const data: PasswordResetConfirm = {
      uid,
      token,
      new_password: values.newPassword,
    };
    confirmMutation.mutate({ data });
  });

  // A link missing either credential can never succeed, so show the dead end
  // rather than a form that is guaranteed to 400.
  if (!hasCredentials) {
    return (
      <AuthLayout
        title={isSetup ? 'Set-password link not valid' : 'Reset link not valid'}
        subtitle="This link is incomplete or has expired."
        backLink={<BackToSignInLink onClick={() => navigate(paths.login)} />}
      >
        <Typography sx={{ fontSize: '14px', lineHeight: 1.6, color: palette.text.secondary }}>
          Request a new link from the Forgot Password screen. Reset links are single-use and
          expire, so the most recent email is the one to open.
        </Typography>
        {snackbar}
      </AuthLayout>
    );
  }

  // The check is one request against a URL the user just clicked; a skeleton
  // shaped like the form beats a flash of fields that may be about to vanish.
  if (linkCheck.isPending || linkIsDead) {
    return (
      <AuthLayout
        title={isSetup ? 'Set Password' : 'Reset Password'}
        subtitle="Checking your link…"
      >
        <CardSkeleton fields={2} />
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title={isSetup ? 'Set Password' : 'Reset Password'}
      subtitle={isSetup ? 'Choose a password for your account.' : 'Choose a new password for your account.'}
      backLink={<BackToSignInLink onClick={() => navigate(paths.login)} />}
    >
      <ResetPasswordForm
        control={control}
        onSubmit={onSubmit}
        isSubmitting={confirmMutation.isPending}
        submitLabel={isSetup ? 'Set Password' : 'Reset Password'}
        isSetup={isSetup}
      />
      {snackbar}
    </AuthLayout>
  );
}
