# GastroEMR white-label with dummy data

**Intent:** the existing React app, restyled to match https://fadeldemo.vercel.app (colors and logo only), running with no backend so it can be shown as a design demo. Built in this standalone copy (no git here).

## Goals
- Navy/blue brand in place of green on every screen, through `src/theme/palette.ts`.
- GastroEMR logo, favicon, tab title and visible clinic name in place of Dakota's.
- `VITE_USE_DUMMY_DATA=true` answers every API call from `src/dummy-data/`; unset or `false` uses the real API unchanged.

## Non-goals
- No layout changes, no static HTML copies of screens, no edits to `src/sdk/`.
- Internal `dakota_*` keys, event names and state names (North Dakota) stay.
- Status colors keep their meaning: green success, red error, amber warning.

## Approaches
1. **Dummy layer at the transport (`src/api/client.ts`) - chosen.** Screens, hooks and the SDK are untouched; one flag switches it.
2. Mock Service Worker: same effect, but a new dependency and a second service worker beside Firebase's.
3. Static HTML pages: duplicates every screen and drifts from the app.

## Behavior
- Any email, password and code logs in; an email containing "patient" opens the patient portal.
- Main screens have realistic fake data: dashboard, schedule, patients and chart, leads, referrals, encounters, complications, inventory, billing, reports, tasks, chat, settings, patient portal.
- Rarely used sub-screens show their normal empty state.
- Add/edit/delete on main lists lasts until refresh.
- Chat sockets do not connect in dummy mode.
