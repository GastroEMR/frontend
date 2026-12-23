import type { ProviderTab } from '../../types';

/**
 * Tab ids, and the source of truth for `ProviderTabId`.
 *
 * URL segments (`/settings/provider/<id>`), matching the paths the settings
 * landing card's rows already link to.
 */
/*
 * notification tab — Commented out, not deleted: the tab is built but wired to a mock — its
 * Save shows a toast and persists nothing, and its toggles are lost on
 * reload. Restore the four blocks marked `notification tab` once there is
 * an endpoint behind it.
 *
 * Out of this list too, not just the labels below: it is what `ProviderTabId`
 * is built from, so a bookmarked `/settings/provider/notification` falls back
 * to the default tab rather than resolving to a blank one.
 */
export const PROVIDER_TAB_IDS = ['profile', 'practice', 'patient-flag'] as const;

export const PROVIDER_TABS: ProviderTab[] = [
  { id: 'profile', label: 'Profile' },
  { id: 'practice', label: 'Practice' },
  // notification tab — see above.
  // { id: 'notification', label: 'Notification' },
  { id: 'patient-flag', label: 'Patient Flag' },
];

export const PROVIDER_TAB_ID_DEFAULT = 'profile' as const;
