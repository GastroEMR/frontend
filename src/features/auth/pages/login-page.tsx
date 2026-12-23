import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import AuthLayout from '../components/auth-layout';
import AuthFlash from '../components/auth-flash';
import LoginForm from '../components/login-form';
import { getDeviceToken, getSession, landingFor, portalOf, setSession } from '../auth-storage';
import { useAuthPaths } from '../auth-paths';
import { loginSchema, type LoginFormValues } from '../validation/auth-schemas';
import { useNoticeToast } from '../../../hooks/use-notice-toast';
import { useAuthLoginCreate } from '../../../sdk/auth';
import { storedPushFid } from '../../../hooks/use-push-registration';
import { describeAuthError } from '../auth-error-message';
import { setPendingLogin } from '../pending-login';

/**
 * Login page — step one of two, or of one.
 *
 * `/api/auth/login/` checks the password and normally emails a six-digit code,
 * leaving `verify-otp-page` to exchange it for the tokens. But the request
 * carries whatever `device_token` this browser was given the last time it
 * verified one, and if the server still honours it the answer comes back
 * `otp_required: false` with the session in it — signed in, no code.
 *
 * On the code path the email and the "Remember this device" answer travel to
 * the verify page in router state: the API takes the address again at step
 * two, and the checkbox only means something once there is a session to keep.
 */
export default function LoginPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const next = searchParams.get('next');
  const paths = useAuthPaths();
  const sentToSignIn = (useLocation().state as { signIn?: boolean } | null)?.signIn === true;
  /*
   * "Keep me signed in", off by default.
   *
   * Off is the right default for a clinic: a shared workstation at the front
   * desk should not hold the last person's session, and a patient reading
   * results on a library machine should not either. Ticking it is a decision
   * the user makes about their own device.
   *
   * It travels further than this page — the verify step needs the same answer
   * once the code is entered, so it rides to `/verify-otp` in router state.
   */
  const [rememberMe, setRememberMe] = useState(false);
  const [error, setError] = useState('');

  // Only for the one-time notice handed over by sign-out and by a completed
  // password reset, both of which redirect here. This page's own failures are
  // flashed above the form instead — see `AuthFlash`.
  const { snackbar } = useNoticeToast();

  const { control, handleSubmit, getValues } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  const loginMutation = useAuthLoginCreate({
    mutation: {
      onSuccess: (response) => {
        // Orval types the response as a status-discriminated union. A non-2xx
        // already threw in the fetch client, so this only narrows for TS.
        if (response.status !== 200) {
          setError('Unable to sign in. Please try again.');
          return;
        }

        // Null on the challenge answer, filled in on a trusted browser. Read
        // through rather than trusting `otp_required` alone, because these
        // three are what a session is made of.
        const { access, refresh, user } = response.data;
        if (!response.data.otp_required && access && refresh && user) {
          setSession({ access, refresh, user }, rememberMe);
          // Which portal, not which page: `user_type` is what separates a
          // patient reading their own record from the practice working in the
          // EHR, and both arrive through this one form.
          navigate(landingFor(portalOf(user), next), {
            replace: true,
            state: { notice: 'Signed in successfully.' },
          });
          return;
        }

        // Kept in memory so the code screen can offer "Resend code".
        setPendingLogin(getValues('email').trim(), getValues('password'));
        navigate(paths.verifyOtp, {
          state: { email: getValues('email').trim(), rememberMe, next },
        });
      },
      onError: (apiError) =>
        setError(describeAuthError(apiError, 'Unable to sign in. Please try again.')),
    },
  });

  const onSubmit = handleSubmit((values) => {
    // Clear the previous failure on the attempt, not on the answer — a banner
    // left standing while the button spins reads as the new result.
    setError('');
    loginMutation.mutate({
      // Read at submit, not at render: it is written by the verify page, and
      // this component may have been mounted since before that happened.
      data: { ...values, device_token: getDeviceToken() ?? '', push_fid: storedPushFid() },
    });
  });

  // A tab opened after signing in elsewhere already holds a session — send it on. Not when the visitor was sent
  // here to sign in (`signIn`, from Set / Reset Password): the session in this browser is then somebody else's —
  // staff testing a patient's link, another patient on a shared computer — and passing it on opened that
  // account's screens (or its copy of the form) to the person who had just set their own password (KAN-704).
  const user = getSession();
  if (user && !sentToSignIn) return <Navigate to={landingFor(portalOf(user), next)} replace />;

  return (
    <AuthLayout
      title="Login"
      subtitle="Welcome back! Please enter your details"
    >
      <AuthFlash message={error} />
      <LoginForm
        control={control}
        onSubmit={onSubmit}
        isSubmitting={loginMutation.isPending}
        rememberMe={rememberMe}
        onRememberMeChange={setRememberMe}
        onForgotPassword={() => navigate(paths.forgotPassword)}
      />
      {snackbar}
    </AuthLayout>
  );
}
