import { useCallback, useEffect, useMemo, useRef, useSyncExternalStore } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { getAuthMeRetrieveQueryKey, useAuthMeRetrieve } from '../../../sdk/auth';
import { PERMISSIONS_VERSION_EVENT } from '../../../api/client';
import type { ActionMenuItem } from '../../../components/common/action-menu';
import type { PermissionRequirement } from '../../navbar/nav-items';
import { getSession, SESSION_USER_EVENT, updateSessionUser } from '../auth-storage';

const NONE: readonly string[] = [];

/** Whether `granted` holds any of `required`. Nothing required means yes. */
export function hasAny(granted: readonly string[], required?: PermissionRequirement): boolean {
  if (required === undefined) return true;
  const wanted = typeof required === 'string' ? [required] : required;
  return wanted.some((code) => granted.includes(code));
}

/** Whether a response's `X-Permissions-Version` means the stored codes are stale. */
export const isStale = (version: string, stored: string | undefined): boolean =>
  version !== stored;

const subscribe = (onChange: () => void) => {
  window.addEventListener(SESSION_USER_EVENT, onChange);
  return () => window.removeEventListener(SESSION_USER_EVENT, onChange);
};

// A string, not the array: `useSyncExternalStore` compares snapshots by
// identity, and `getSession()` parses a new array on every call.
const snapshot = () => (getSession()?.permissions ?? NONE).join(',');

/**
 * The signed-in role's permission codes, from the stored session.
 *
 * The session is the one copy: the login response fills it, `useMe` refreshes
 * it, and every component reading it re-renders when it changes.
 */
export function usePermissions(): readonly string[] {
  const joined = useSyncExternalStore(subscribe, snapshot);
  return useMemo(() => (joined ? joined.split(',') : NONE), [joined]);
}

const kioskSnapshot = () => Boolean(getSession()?.kiosk_access);

/** Whether this account may open kiosk mode. Hides the Kiosk buttons otherwise. */
export function useKioskAccess(): boolean {
  return useSyncExternalStore(subscribe, kioskSnapshot);
}

/** Whether the signed-in role grants any of `required`. UX only — the API decides. */
export function useCan(required?: PermissionRequirement): boolean {
  return hasAny(usePermissions(), required);
}

/** `useCan` as a function, for filtering a list of items by their codes. */
export function usePermissionCheck(): (required?: PermissionRequirement) => boolean {
  const granted = usePermissions();
  return useCallback((required) => hasAny(granted, required), [granted]);
}

/** What a greyed-out action says on hover when the role does not grant it. */
export const ACCESS_DENIED_TOOLTIP = 'Access denied';

/**
 * Greys out a row-menu item the role does not grant, with the reason on hover.
 * Actions stay visible — the user learns the action exists and why it is off —
 * where navigation to a whole section is hidden instead.
 */
export function useItemGate() {
  const can = usePermissionCheck();
  return useCallback(
    (item: ActionMenuItem, required?: PermissionRequirement): ActionMenuItem =>
      can(required) ? item : { ...item, disabled: true, tooltip: ACCESS_DENIED_TOOLTIP },
    [can],
  );
}

/**
 * Keeps the stored codes current without polling. Mounted once, in the EHR shell.
 *
 * - On page load: one `auth/me`, so a copy left in the browser from an earlier
 *   visit is replaced.
 * - While working: every practice response carries `X-Permissions-Version`
 *   (`api/client`). Only when it differs from the stored version is `auth/me`
 *   read again — once, however many responses carried the new value, since
 *   TanStack Query dedupes the refetch.
 *
 * `onChanged` runs when such a refetch brought a different permission set, so
 * the shell can say why the menu just changed.
 */
export function useMe(onChanged?: () => void): void {
  const queryClient = useQueryClient();
  const refetching = useRef(false);
  const onChangedRef = useRef(onChanged);
  useEffect(() => {
    onChangedRef.current = onChanged;
  });

  const { data } = useAuthMeRetrieve({
    query: { staleTime: Infinity, refetchOnWindowFocus: false },
  });

  useEffect(() => {
    if (data?.status !== 200) return;
    const before = getSession()?.permissions_version;
    updateSessionUser(data.data);
    if (refetching.current && before !== data.data.permissions_version) onChangedRef.current?.();
    refetching.current = false;
  }, [data]);

  useEffect(() => {
    const onVersion = (event: Event) => {
      const version = (event as CustomEvent<string>).detail;
      if (!isStale(version, getSession()?.permissions_version)) return;
      refetching.current = true;
      void queryClient.invalidateQueries({ queryKey: getAuthMeRetrieveQueryKey() });
    };
    window.addEventListener(PERMISSIONS_VERSION_EVENT, onVersion);
    return () => window.removeEventListener(PERMISSIONS_VERSION_EVENT, onVersion);
  }, [queryClient]);
}
