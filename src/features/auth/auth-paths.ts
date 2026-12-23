import { useLocation } from 'react-router-dom';
import type { Portal } from './auth-storage';

/**
 * Auth addresses, per portal.
 *
 * The auth screens are mounted twice — once for the practice at `/login`, once
 * for the patient portal at `/patient/login`. Not two implementations: the same
 * page components, the same form, the same endpoint. Only the prefix differs.
 *
 * WHY THE SECOND MOUNT EXISTS. The portal is everything under `/patient/`, and
 * that has to include the way in, because the way in arrives by email: the
 * welcome mail sent when the desk registers a patient carries a set-password
 * link, and the backend points it at `/patient/reset-password` (see
 * `patients/emails.py`). A screen reached from that link whose "Back to sign
 * in" led to the practice's own login would hand the patient the wrong front
 * door at the one moment they are certain to use it.
 *
 * `/login` still works for everybody, patients included — `portalOf` routes on
 * `user_type`, never on which address the form was served from. The prefix
 * decides where the screens navigate *within*, not who may sign in.
 */
export const PATIENT_AUTH_PREFIX = '/patient';

/** Where each portal's gate sends a visitor with no session. */
export const PORTAL_LOGIN: Record<Portal, string> = {
  patient: `${PATIENT_AUTH_PREFIX}/login`,
  provider: '/login',
};

export interface AuthPaths {
  /** True on the portal's copy of these screens — used for its own wording. */
  isPatient: boolean;
  login: string;
  verifyOtp: string;
  forgotPassword: string;
}

/**
 * The auth paths for whichever copy of these screens is currently mounted.
 *
 * Read off the URL rather than passed down as a prop: every one of these pages
 * is rendered directly by a `<Route>`, so there is no parent to thread it
 * through, and the address is already the thing that decides it.
 */
export function useAuthPaths(): AuthPaths {
  const isPatient = useLocation().pathname.startsWith(`${PATIENT_AUTH_PREFIX}/`);
  const prefix = isPatient ? PATIENT_AUTH_PREFIX : '';

  return {
    isPatient,
    login: `${prefix}/login`,
    verifyOtp: `${prefix}/verify-otp`,
    forgotPassword: `${prefix}/forgot-password`,
  };
}
