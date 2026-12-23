import catalog from '../catalog.json';
import type { DummyArea, Handler } from '../server';
import { ME, PORTAL_PATIENT } from './people';

const SESSION_KEY = 'dummy_session_type';
const DAY = 24 * 60 * 60;

const user = (type: string) => {
  const person = type === 'patient' ? { ...PORTAL_PATIENT, uuid: PORTAL_PATIENT.user_uuid } : ME;
  return {
    ...person, user_type: type, is_staff: type === 'provider', is_super_admin: type === 'provider', kiosk_access: type === 'provider',
    access_role_name: type === 'provider' ? 'Practice Admin' : '', signer_role: type === 'provider' ? 'Practice Admin' : '', permissions_version: '1',
    permissions: type === 'provider' ? catalog.permissions.map((p) => p.code) : [],
  };
};

/** Shaped like the server's token, so the session timer can read its expiry. Signed by nobody. */
const token = () => ['e30', btoa(JSON.stringify({ exp: Math.floor(Date.now() / 1000) + 30 * DAY })).replace(/=+$/, ''), 'dummy'].join('.');

/** Any email, password and code signs in; "patient" in the email opens the portal. */
const signIn: Handler = ({ body }) => {
  const type = String(body.email ?? '').toLowerCase().includes('patient') ? 'patient' : 'provider';
  localStorage.setItem(SESSION_KEY, type);
  return { otp_required: false, access: token(), refresh: token(), device_token: 'dummy', user: user(type) };
};

export const auth: DummyArea = {
  handlers: {
    'POST /api/auth/login/': signIn,
    'POST /api/auth/login/verify/': signIn,
    'POST /api/auth/refresh/': () => ({ access: token(), refresh: token() }),
    'GET /api/auth/me/': () => user(localStorage.getItem(SESSION_KEY) ?? 'provider'),
  },
};
