# api

Hand-written transport layer the generated SDK routes through. Never imports feature code [client.ts header, auth-tokens.ts header].

## Interface

- [client.ts:apiFetchWithMeta] request returning `{data,status,headers}` envelope; throws `ApiError` on non-ok.
- [client.ts:apiFetchBlob] file download as `Blob`, same auth/refresh.
- [client.ts:ApiError] `status`, `body`. [client.ts:ApiRequest], [client.ts:ApiResponseEnvelope].
- [client.ts:AUTH_LOST_EVENT], [client.ts:PERMISSIONS_VERSION_EVENT], [client.ts:ACCESS_DENIED_EVENT] window events; [client.ts:ACCESS_DENIED_MESSAGE].
- [sdk-mutator.ts:mutator] (default export too) Orval mutator; types `ErrorType`, `BodyType`, `MutatorInit`.
- [auth-tokens.ts:getAccessToken], [getRefreshToken], [setTokens], [clearTokens], [isSessionOnly].
- [active-patient.ts:getActivePatientUuid], [setActivePatientUuid], [subscribeActivePatient].
- [error-message.ts:getApiErrorMessage], [error-message.ts:isForbidden].

## Invariants

- Relative paths are prefixed with `VITE_API_BASE_URL`; absolute http(s) URLs pass through [client.ts:buildUrl].
- Paths containing `/api/auth/login/` or `/api/auth/refresh/` never carry a bearer token and never refresh on 401 [client.ts:ANONYMOUS_PATHS, apiFetchWithMeta].
- Concurrent 401s share one refresh call [client.ts:refreshInFlight]; replay once, a second 401 emits auth-lost [client.ts:retryOn401].
- `X-Patient-Uuid` is only sent for paths containing `/api/patient-portal/` [client.ts:sendOnce].
- `X-Client-Source` (Kiosk vs Dakota Web) and `X-Timezone` are set unless the caller set them [client.ts:sendOnce].
- `X-Permissions-Version` change emits event once per new value; access-denied only for non-GET 403 carrying that header [client.ts:notePermissionsVersion, noteAccessDenied].
- Remember-me choice is preserved across token refresh when `remember` is omitted [auth-tokens.ts:setTokens].
- Cookies get `Secure` only on https [auth-tokens.ts:secureAttr]; SameSite=Strict [auth-tokens.ts:BASE_ATTRS].
- 5xx errors yield the fallback message, never the body [error-message.ts:getApiErrorMessage].
- Setting active patient is a no-op if unchanged [active-patient.ts:setActivePatientUuid].

## Side Effects

- Network `fetch` with `credentials: 'include'` [client.ts:sendOnce, refreshAccessToken].
- Writes/deletes cookies `dakota_access`, `dakota_refresh` [auth-tokens.ts:writeCookie, deleteCookie]; sessionStorage `dakota_session_only` [auth-tokens.ts:markSessionOnly].
- localStorage `dakota_active_patient`; notifies listeners [active-patient.ts:setActivePatientUuid].
- Dispatches window events [client.ts:emitAuthLost, notePermissionsVersion, noteAccessDenied]; clears tokens on lost auth.
- Module-level state: `lastPermissionsVersion`, `refreshInFlight`, `activeUuid`.

## Tests

`npm test` (tests colocated: auth-tokens, client, error-message).
