# navbar/components/navbar

## Overview
The top bar: nav items/dropdowns, notifications bell, time clock popover, profile menu.

## Interface
- `Navbar` default, `NAVBAR_HEIGHT` (50), props include `onNavigate` [navbar.tsx].
- `NavbarNotifications({color})` [navbar-notifications.tsx]; style objects in [navbar-notifications-styles.ts].
- `NavbarTimeClock` [navbar-time-clock.tsx].
- `useStaffNotifications()`, `rowsShown` [use-staff-notifications.ts].
- `spanMs`, `breakMs`, `workedMs`, `runningBreakMs`, `duration`, types `Span`, `Shift`, `ClockStatus` [time-clock-math.ts].

## Invariants
- Time math is pure; per-shift figures floored to whole minutes so totals sum the displayed numbers [time-clock-math.ts:wholeMinutes].
- Bell loads pages of 10 and holds back the newest page until the spinner has shown at least 800ms [use-staff-notifications.ts:PAGE, MIN_LOADER_MS, rowsShown].
- Empty body on read marks all read [use-staff-notifications.ts:markAllRead].
- Profile menu navigates to `/profile` [navbar.tsx].

## Side Effects
- Notifications: list/unread/read queries, refetch on push, invalidation [use-staff-notifications.ts].
- `NavbarNotifications` opens a chat socket and invalidates tasks, chat, referral queries on events; navigates to a notification URL [navbar-notifications.tsx].
- `NavbarTimeClock` ticks every 1s via `setInterval`, uses `useTimeClock`, navigates to `/reports/time` [navbar-time-clock.tsx].

## Verification
- Run: `npm test`
