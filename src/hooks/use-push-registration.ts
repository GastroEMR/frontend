import { useEffect } from 'react';
import { useQueryClient, type QueryKey } from '@tanstack/react-query';
import { getRefreshToken } from '../api/auth-tokens';
import { PlatformEnum, type PushDeviceRegister, type PushDeviceUnregister } from '../sdk/schemas';

/**
 * Browser push for both portals. Each passes its own generated SDK call:
 * the patient portal `patientPortalNotificationsDevices*`, the practice
 * `notificationsDevices*`. Same contract either way (backend
 * `docs/notifications.md` § Frontend contract).
 */

/** This browser's Firebase Installation ID, kept so sign-out can unregister it. */
const FID_KEY = 'dakota_push_fid';

// Firebase's half (permission prompt + FID) runs once per page load —
// StrictMode mounts twice, and so does every remount of a shell; the prompt
// is not idempotent.
let fidPromise: Promise<string | null> | null = null;
// The sign-in this browser last registered under. The backend pushes only
// while that sign-in lives (logout, password change and the refresh token
// running out all end it), so a new sign-in in the same page load — after
// an auto sign-out, say — registers again.
let registeredFor = '';

/**
 * Signs this browser up for push for the current sign-in.
 *
 * Push is optional: unsupported browsers, a denied permission and any failure
 * leave the app working exactly as before, and the next load tries again.
 */
export function registerPush(register: (body: PushDeviceRegister) => Promise<unknown>): Promise<unknown> {
  if (import.meta.env.VITE_USE_DUMMY_DATA === 'true') return Promise.resolve();
  if (!('Notification' in globalThis) || Notification.permission === 'denied') return Promise.resolve();
  const refresh = getRefreshToken();
  if (!refresh || refresh === registeredFor) return Promise.resolve();
  registeredFor = refresh;
  // Loaded on demand: `getMessaging()` throws at import time in a browser
  // without push support, and a static import would take the app down
  // with it. Here it lands in the catch below like any other push failure.
  fidPromise ??= import('../firebase/notifications').then(({ enableNotifications }) => enableNotifications());
  return fidPromise
    .then((fid) => {
      if (!fid) return;
      localStorage.setItem(FID_KEY, fid);
      return register({ fid, platform: PlatformEnum.web, refresh });
    })
    .catch((error: unknown) => console.warn('Push registration failed', error));
}

export function usePushRegistration(register: (body: PushDeviceRegister) => Promise<unknown>) {
  // `register` is a module-level SDK function.
  useEffect(() => void registerPush(register), []); // eslint-disable-line react-hooks/exhaustive-deps
}

/**
 * This browser's push ID, or '' — sent with sign-in so the backend's
 * "new sign-in" push (SEC-01) skips the browser that is signing in.
 */
export function storedPushFid(): string {
  try {
    return localStorage.getItem(FID_KEY) ?? '';
  } catch {
    return '';
  }
}

/** Stops pushes to this browser. Never rejects — sign-out must not wait on it failing. */
export async function unregisterPushDevice(unregister: (body: PushDeviceUnregister) => Promise<unknown>) {
  const fid = localStorage.getItem(FID_KEY);
  if (!fid) return;
  localStorage.removeItem(FID_KEY);
  await unregister({ fid }).catch(() => undefined);
}

/**
 * Refetches `queryKey` when a push lands: the service worker posts
 * `{type: 'push'}` to open tabs (`public/firebase-messaging-sw.js`). A browser
 * without push still catches up on focus, TanStack's default.
 */
export function useRefetchOnPush(queryKey: QueryKey) {
  const queryClient = useQueryClient();
  const key = JSON.stringify(queryKey);
  useEffect(() => {
    const worker = navigator.serviceWorker;
    if (!worker) return;
    const onMessage = (event: MessageEvent) => {
      if (event.data?.type === 'push') void queryClient.invalidateQueries({ queryKey: JSON.parse(key) });
    };
    worker.addEventListener('message', onMessage);
    return () => worker.removeEventListener('message', onMessage);
  }, [queryClient, key]);
}

/** Where clicking a notification goes — the backend's `data.url`, if it sent one. */
export function notificationUrl(data: unknown): string | undefined {
  const url = (data as { url?: unknown } | null)?.url;
  // `//host` is another site, not a path.
  return typeof url === 'string' && url.startsWith('/') && !url.startsWith('//') ? url : undefined;
}
