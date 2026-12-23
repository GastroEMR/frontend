import { describe, expect, it, vi } from 'vitest';
import { notificationUrl, registerPush } from './use-push-registration';

let refresh = 'refresh-1';
vi.mock('../api/auth-tokens', () => ({ getRefreshToken: () => refresh }));
vi.mock('../firebase/notifications', () => ({ enableNotifications: vi.fn(async () => 'fid-1') }));

/** The backend pushes only while the registered sign-in lives, so each sign-in registers once. */
describe('registerPush', () => {
  it('registers once per sign-in, again after a new one', async () => {
    vi.stubGlobal('Notification', { permission: 'granted' });
    vi.stubGlobal('localStorage', { setItem: vi.fn() });
    const register = vi.fn(async () => undefined);
    await registerPush(register);
    await registerPush(register); // remount, same sign-in
    expect(register).toHaveBeenCalledTimes(1);
    expect(register).toHaveBeenCalledWith({ fid: 'fid-1', platform: 'web', refresh: 'refresh-1' });

    refresh = 'refresh-2'; // signed out (auto or not) and back in, no reload
    await registerPush(register);
    expect(register).toHaveBeenCalledTimes(2);
    expect(register).toHaveBeenLastCalledWith({ fid: 'fid-1', platform: 'web', refresh: 'refresh-2' });
  });
});

/** A notification opens only an in-app path, and only one the backend sent. */
describe('notificationUrl', () => {
  it('returns the app path from data.url', () => {
    expect(notificationUrl({ url: '/schedule?appointment=abc', appointment_uuid: 'abc' })).toBe('/schedule?appointment=abc');
  });

  it('ignores anything that is not an app path', () => {
    for (const data of [null, undefined, {}, { url: 7 }, { url: 'https://evil.example' }, { url: '//evil.example' }, 'url']) {
      expect(notificationUrl(data)).toBeUndefined();
    }
  });
});
