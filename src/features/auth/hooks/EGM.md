# auth/hooks

## Overview
Permission-code hooks over the stored session, plus the `useMe` refresher.

## Interface
- `hasAny`, `isStale` [use-permissions.ts:hasAny, isStale] - pure helpers.
- `usePermissions`, `useKioskAccess`, `useCan`, `usePermissionCheck`, `useItemGate` [use-permissions.ts].
- `ACCESS_DENIED_TOOLTIP` [use-permissions.ts].
- `useMe(onChanged?)` [use-permissions.ts:useMe] - mount once in the EHR shell.

## Invariants
- `hasAny` returns true when nothing is required, false for an empty any-of list [use-permissions.ts:hasAny].
- Permissions snapshot is a joined string so `useSyncExternalStore` compares by value [use-permissions.ts:snapshot].
- `onChanged` fires only after a version-triggered refetch whose `permissions_version` differs [use-permissions.ts:useMe].
- UX gating only; the API enforces access [use-permissions.ts:useCan].

## Side Effects
- `useMe` calls `auth/me` via `useAuthMeRetrieve`, rewrites the stored user with `updateSessionUser`, and invalidates the query on `PERMISSIONS_VERSION_EVENT` [use-permissions.ts:useMe].
- Subscribes to `window` `SESSION_USER_EVENT` [use-permissions.ts:subscribe].

## Verification
- Run: `npm test`
