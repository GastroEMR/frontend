# provider-constants

## Overview

Tab ids, labels and default for Settings > Provider. The Notification tab is deliberately commented out (built but backed by a mock) and is absent from the id list, so its URL falls back to the default tab.

## Interface

- `PROVIDER_TAB_IDS` - source of truth for `ProviderTabId` [provider-constants.ts:PROVIDER_TAB_IDS]
- `PROVIDER_TABS` - strip contents [provider-constants.ts:PROVIDER_TABS]
- `PROVIDER_TAB_ID_DEFAULT` [provider-constants.ts:PROVIDER_TAB_ID_DEFAULT]

## Invariants

- Tab ids are `profile`, `practice`, `patient-flag`, in that order [provider-constants.ts:PROVIDER_TAB_IDS] [provider-constants.ts:PROVIDER_TABS]
- Default tab is `profile` [provider-constants.ts:PROVIDER_TAB_ID_DEFAULT]
- `notification` is excluded from both lists, so a bookmarked `/settings/provider/notification` resolves to the default tab [provider-constants.ts:PROVIDER_TAB_IDS]

## Side Effects

None [provider-constants.ts:PROVIDER_TABS]

## Files

| File | Role |
|---|---|
| provider-constants.ts | Provider tab ids, labels, default |

## Verification

Run `npm test` from `frontend/`.
