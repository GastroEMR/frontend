# layouts

## Overview
The patient portal's shell: a fixed-viewport frame with a top bar (menu, logo, record switcher, notification bell, account menu), a responsive sidebar built from one nav array, a "viewing someone else's record" banner and a scrolling content outlet. A grey skeleton shows until the profile loads.

## Interface
- [patient-portal-layout.tsx:default] `PatientPortalLayout`, the layout route rendering `<Outlet />`.
- [patient-portal-topbar.tsx:default] `PatientPortalTopBar`, props `onToggleNav`, `isNavOpen`.
- [patient-portal-sidebar.tsx:default] `PatientPortalSidebar`, props `isOpen`, `onClose`.
- [patient-portal-skeleton.tsx:default] `PatientPortalSkeleton`, loading placeholder with the same frame.
- [patient-portal-bell.tsx:default] `PatientPortalBell`, unread badge and notification menu.
- [patient-portal-switcher.tsx:default] `PatientPortalSwitcher`, record picker with confirmation.
- [use-portal-notifications.ts:usePortalNotifications] Paged notifications, unread count, `markRead`, `markAllRead`, `isMarking`.
- [patient-portal-nav.ts:PortalNavItem] Nav item type.
- [patient-portal-nav.ts:PORTAL_NAV] The eight sections: dashboard, profile, appointment, health-records, forms, documents, messages, billing.
- [patient-portal-nav.ts:PORTAL_ROOT_PATH] Path of the first nav entry (`/patient/dashboard`).
- [patient-portal-layout-styles.ts:TOPBAR_HEIGHT] 56.
- [patient-portal-layout-styles.ts:SIDEBAR_WIDTH] 256.
- [patient-portal-layout-styles.ts:SIDEBAR_RAIL_WIDTH] 72.
- [patient-portal-layout-styles.ts:shellSx] Fixed 100dvh frame.
- [patient-portal-layout-styles.ts:topBarSx] Top bar surface.
- [patient-portal-layout-styles.ts:topBarLogoSx] Logo sizing.
- [patient-portal-layout-styles.ts:topBarToolsSx] Right-hand tools group.
- [patient-portal-layout-styles.ts:iconButtonSx] 36px icon button.
- [patient-portal-layout-styles.ts:switcherSx] Switcher trigger.
- [patient-portal-layout-styles.ts:switcherNameSx] Single-line ellipsed name.
- [patient-portal-layout-styles.ts:switcherTriggerNameSx] Trigger name, hidden below `sm`.
- [patient-portal-layout-styles.ts:switcherChevronSx] Chevron, hidden below `sm`.
- [patient-portal-layout-styles.ts:switcherRowMetaSx] Relationship caption.
- [patient-portal-layout-styles.ts:viewingBannerSx] Viewing banner.
- [patient-portal-layout-styles.ts:bellBadgeSx] Bell unread badge.
- [patient-portal-layout-styles.ts:bellMarkAllSx] "Mark all as read" button.
- [patient-portal-layout-styles.ts:bellMenuPaperSx] Bell menu paper.
- [patient-portal-layout-styles.ts:bellHeaderSx] Bell menu header.
- [patient-portal-layout-styles.ts:bellRowSx] Row, takes unread flag.
- [patient-portal-layout-styles.ts:bellRowTitleSx] Row title, takes unread flag.
- [patient-portal-layout-styles.ts:bellRowBodySx] Row body.
- [patient-portal-layout-styles.ts:bellRowTimeSx] Row timestamp.
- [patient-portal-layout-styles.ts:bellEmptySx] Empty message.
- [patient-portal-layout-styles.ts:bodySx] Row holding sidebar and main column.
- [patient-portal-layout-styles.ts:sidebarSx] Sidebar: full, icon rail, or overlay drawer by breakpoint.
- [patient-portal-layout-styles.ts:scrimSx] Drawer scrim.
- [patient-portal-layout-styles.ts:navItemSx] Nav row, takes active flag.
- [patient-portal-layout-styles.ts:mainColumnSx] Column for banner plus main.
- [patient-portal-layout-styles.ts:mainSx] The scrolling content well.
- [patient-portal-layout-styles.ts:navCountSx] Unread badge on a nav icon.
- [patient-portal-layout-styles.ts:navLabelSx] Nav label, hidden on the rail.

## Invariants
- Nav entries and the root path come from the single `PORTAL_NAV` array; the sidebar renders every entry. [patient-portal-nav.ts:PORTAL_NAV] [patient-portal-sidebar.tsx:PatientPortalSidebar]
- The mobile drawer is open only while the pathname equals the path it was opened on, so any navigation closes it. [patient-portal-layout.tsx:PatientPortalLayout]
- The skeleton replaces the shell while the profile is loading. [patient-portal-layout.tsx:PatientPortalLayout]
- The banner renders nothing for the user's own record or when no chart is active. [patient-portal-layout.tsx:ViewingBanner]
- The switcher renders nothing unless more than one chart exists and one is active; picking a different record requires confirming first. [patient-portal-switcher.tsx:PatientPortalSwitcher]
- The active sidebar row is the one whose id equals the second path segment; only Messages shows a badge, capped at 99. [patient-portal-sidebar.tsx:PatientPortalSidebar]
- Clicking a notification marks it read only if unread; the badge count comes from a separate one-row `unread=true` query. [patient-portal-bell.tsx:PatientPortalBell] [use-portal-notifications.ts:usePortalNotifications]
- The list uses page size 10 and loads more when scrolled near the bottom. [use-portal-notifications.ts:PAGE] [patient-portal-bell.tsx:PatientPortalBell]
- `markAllRead` sends an empty body. [use-portal-notifications.ts:usePortalNotifications]

## Side Effects
- Registers browser push via `usePushRegistration`. [patient-portal-layout.tsx:PatientPortalLayout]
- Reads the patient profile. [patient-portal-layout.tsx:PatientPortalLayout] [patient-portal-topbar.tsx:PatientPortalTopBar]
- Sign-out unregisters the push device, calls `clearSession`, and navigates (replace) to `${PATIENT_AUTH_PREFIX}/login` with a notice. [patient-portal-topbar.tsx:PatientPortalTopBar]
- Menu links navigate to the portal root and `/patient/profile`. [patient-portal-topbar.tsx:PatientPortalTopBar]
- Loads the avatar via the portal avatar URL. [patient-portal-topbar.tsx:PatientPortalTopBar]
- Notification GET (list and unread count), POST read; success invalidates all notification queries. [use-portal-notifications.ts:usePortalNotifications]
- Refetches notifications on push arrival, `notification.created` socket events and socket reconnect. [use-portal-notifications.ts:usePortalNotifications]
- Clicking a notification may navigate to its data URL. [patient-portal-bell.tsx:PatientPortalBell]
- Confirming a switch calls `selectChart` (sets active uuid, drops cached portal queries). [patient-portal-switcher.tsx:PatientPortalSwitcher]
- Sidebar rows navigate and close the drawer. [patient-portal-sidebar.tsx:PatientPortalSidebar]
- Reads unread message total via `useUnreadMessagesTotal`. [patient-portal-sidebar.tsx:PatientPortalSidebar]

## Verification
- Run `npm test` from frontend/.
