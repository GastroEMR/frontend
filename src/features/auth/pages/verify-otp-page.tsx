import { useEffect, useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import AuthLayout from '../components/auth-layout';
import AuthFlash from '../components/auth-flash';
import BackToSignInLink from '../components/back-to-sign-in-link';
import OtpForm from '../components/otp-form';
import { landingFor, portalOf, setDeviceToken, setSession } from '../auth-storage';
import { useAuthPaths } from '../auth-paths';
import { describeAuthError } from '../auth-error-message';
import { OTP_LENGTH, RESEND_SECONDS } from '../constants/auth-constants';
import { clearPendingLogin, getPendingLogin } from '../pending-login';
import { useAuthLoginCreate, useAuthLoginVerifyCreate } from '../../../sdk/auth';
import { storedPushFid } from '../../../hooks/use-push-registration';

/** What the login page hands over when it sends someone here. */
interface VerifyOtpState {
  email?: string;
  /** The login form's "Remember this device" box, still unanswered until now. */
  rememberMe?: boolean;
  /** Where the gate sent them from, if anywhere — honoured by `landingFor`. */
  next?: string | null;
}

/**
 * Step two of signing in: the six-digit code emailed by `/api/auth/login/`.
 *
 * The password bought nothing but this screen — `POST /api/auth/login/verify/`
 * is what returns the token pair, so the session is only created here.
 *
 * It also hands back a `device_token`, which is what stops this screen coming
 * up again on this browser for the next day.
 */
export default function VerifyOtpPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const paths = useAuthPaths();
  const [otp, setOtp] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  // Counts down from the moment a code was sent; resend is off until it hits 0.
  const [secondsLeft, setSecondsLeft] = useState(RESEND_SECONDS);

  const state = location.state as VerifyOtpState | null;
  const email = state?.email;

  const verifyMutation = useAuthLoginVerifyCreate({
    mutation: {
      onSuccess: (response) => {
        // Orval types the response as a status-discriminated union. A non-2xx
        // already threw in the fetch client, so this only narrows for TS.
        if (response.status !== 200) {
          setError('Unable to sign in. Please try again.');
          return;
        }
        // Before the session, because this is the part that outlives it: it is
        // what lets the next sign-in on this browser skip the code entirely.
        clearPendingLogin();
        setDeviceToken(response.data.device_token);
        setSession(response.data, state?.rememberMe ?? false);
        // Handed to the destination: this page unmounts on navigate, so it
        // cannot show the toast itself. `AppLayout` does.
        //
        // Same portal split as the password step — see `login-page.tsx`. Both
        // ways into a session have to agree, or a patient on a trusted browser
        // would land somewhere a patient on a fresh one does not.
        navigate(landingFor(portalOf(response.data.user), state?.next ?? null), {
          replace: true,
          state: { notice: 'Signed in successfully.' },
        });
      },
      onError: (apiError) =>
        setError(
          describeAuthError(apiError, 'That code could not be verified. Please try again.'),
        ),
    },
  });

  useEffect(() => {
    if (secondsLeft === 0) return;
    const timer = setTimeout(() => setSecondsLeft((current) => current - 1), 1000);
    return () => clearTimeout(timer);
  }, [secondsLeft]);

  // A fresh code is a second password check, and the server mails it exactly
  // as for the first sign-in. `device_token` is left out so a trusted browser
  // still gets a code rather than a silent session.
  const resendMutation = useAuthLoginCreate({
    mutation: {
      onSuccess: () => {
        setOtp('');
        setSecondsLeft(RESEND_SECONDS);
        setNotice(`A new code is on its way to ${email}.`);
      },
      onError: (apiError) =>
        setError(describeAuthError(apiError, 'Could not send a new code. Please try again.')),
    },
  });

  /*
   * Landed here directly — a bookmark, a refresh, a link. There is no address
   * to verify against, and asking for it again would just be the login form
   * with a step missing.
   */
  if (!email) return <Navigate to={paths.login} replace />;

  const handleResend = () => {
    setError('');
    setNotice('');
    const pending = getPendingLogin(email);
    // Reloaded, or too long ago: the password is gone, so sign in again.
    if (!pending) {
      navigate(paths.login);
      return;
    }
    resendMutation.mutate({
      data: { email: pending.email, password: pending.password, device_token: '', push_fid: storedPushFid() },
    });
  };

  const handleVerify = () => {
    if (otp.length < OTP_LENGTH) return;
    setError('');
    setNotice('');
    verifyMutation.mutate({ data: { email, otp, push_fid: storedPushFid() } });
  };

  return (
    <AuthLayout
      title="Two-Factor Authentication"
      subtitle={`Enter the ${OTP_LENGTH}-digit code we emailed to ${email}.`}
      backLink={
        <BackToSignInLink
          onClick={() => {
            clearPendingLogin();
            navigate(paths.login);
          }}
        />
      }
    >
      <AuthFlash message={error} />
      <AuthFlash message={notice} tone="success" />
      <OtpForm
        value={otp}
        onChange={setOtp}
        onVerify={handleVerify}
        onResend={handleResend}
        resendSecondsLeft={secondsLeft}
        isResending={resendMutation.isPending}
        hasError={Boolean(error)}
        isSubmitting={verifyMutation.isPending}
      />
    </AuthLayout>
  );
}
