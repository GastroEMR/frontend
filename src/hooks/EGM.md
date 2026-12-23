# hooks

Shared React hooks used across features.

## Interface

- [use-chat-socket.ts:useChatSocket] `(conversationUuid|null, handlers)` -> `{connected, notificationsConnected, markRead}`; types `ChatSocketHandlers`, `ChatSocketMessage`, `TaskSocketEvent`.
- [use-copied.ts:useCopied] -> `{copied, copy(text): Promise<boolean>, done}`.
- [use-debounced-value.ts:useDebouncedValue] `(value, delay=300)`.
- [use-draft-filters.ts:useDraftFilters] local draft of filters; `onDone` applies it.
- [use-image-picker.tsx:useImagePicker] -> `{open, input, show, isPending, error, setError}`.
- [use-invalidating-mutation.ts:useInvalidatingMutation] wraps a generated mutation to invalidate list key(s) on success.
- [use-min-duration.ts:useMinDuration] `(active, ms)`.
- [use-notice-toast.ts:useNoticeToast] shows router-state `notice` once; returns `showSuccess/showError/snackbar`.
- [use-object-url.ts:useObjectUrl], [useBlobUrl], [versionedPath], [objectUrlKey].
- [use-paged-list.ts:usePagedList], [canLoadMore] infinite-query pager.
- [use-paged-rows.ts:usePagedRows] client-side paging (zero-based page).
- [use-payer-search.ts:usePayerSearch], [usePayerNames], [usePayerMultiPick].
- [use-push-registration.ts:registerPush], [usePushRegistration], [storedPushFid], [unregisterPushDevice], [useRefetchOnPush], [notificationUrl].
- [use-snackbar.tsx:useSnackbar] -> `{showSuccess, showError, showInfo, showWarning, snackbar}`.

## Invariants

- Chat sockets reconnect with exponential backoff capped at 30s; close code 4404 is fatal, 4401 retries at max delay [use-chat-socket.ts:FATAL_CLOSE_CODES, UNAUTHENTICATED_CLOSE, useSocket].
- Heartbeat ping every 30s; `onReconnect` fires only after a prior successful connect [use-chat-socket.ts:useSocket].
- With empty `VITE_API_BASE_URL` the socket is same-origin without token; otherwise token goes in `?token=` [use-chat-socket.ts:socketUrl].
- `useSnackbar` state is per call site: caller must render `snackbar`; the access-denied message is never toasted [use-snackbar.tsx:showError].
- `usePagedList` never sends a default ordering and `loadMore` is a no-op while a page is loading [use-paged-list.ts:canLoadMore].
- Push registration runs once per page load per sign-in (refresh token) and is silent on failure; skipped when permission denied [use-push-registration.ts:registerPush].
- `notificationUrl` accepts only same-origin paths, rejects `//host` [use-push-registration.ts:notificationUrl].
- Object URLs are revoked on cleanup; blobs cached with `staleTime: Infinity`, no retry [use-object-url.ts:useBlobUrl, useObjectUrl].
- `usePagedRows` clamps page to last page [use-paged-rows.ts:usePagedRows].
- `useMinDuration` hold outlives the request [use-min-duration.ts].
- Image picker rejects invalid files before accepting, revokes the previous preview URL [use-image-picker.tsx:handleFile, show].

## Side Effects

- WebSocket connections to `/ws/chat/<uuid>/` and `/ws/notifications/`; timers [use-chat-socket.ts].
- Clipboard write / `document.execCommand('copy')` with temp textarea [use-copied.ts].
- `navigate(..., {replace:true})` clearing router state [use-notice-toast.ts].
- `apiFetchBlob` request [use-object-url.ts:useObjectUrl]; SDK payer queries [use-payer-search.ts].
- localStorage `dakota_push_fid`; dynamic import of `../firebase/notifications`; `console.warn` [use-push-registration.ts].
- `queryClient.invalidateQueries` [use-invalidating-mutation.ts, use-push-registration.ts:useRefetchOnPush]; service-worker `message` listener.
- `URL.createObjectURL/revokeObjectURL` [use-image-picker.tsx, use-object-url.ts].

## Tests

`npm test` (use-object-url, use-paged-list, use-push-registration tests colocated).
