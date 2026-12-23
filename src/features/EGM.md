# features

## Overview
One directory per product area of the EHR and patient portal. Each feature owns its routes, pages, components, hooks and constants, and other features import it only through its `index.ts` barrel (see [../../CLAUDE.md](../../CLAUDE.md)).

## Subdirectories & Boundaries
- auth: [./auth/EGM.md](./auth/EGM.md) - session storage, sign-in/OTP/reset screens, route guards, permission hooks.
- billing: [./billing/EGM.md](./billing/EGM.md) - claims, invoices, remits, payments, AR, collections, appeals.
- communication: [./communication/EGM.md](./communication/EGM.md) - Chat page over REST, polling and websocket.
- complications: [./complications/EGM.md](./complications/EGM.md) - complications tracker.
- dashboard: [./dashboard/EGM.md](./dashboard/EGM.md) - landing dashboard.
- encounters: [./encounters/EGM.md](./encounters/EGM.md) - procedure-day encounter workflow and clinic visit note.
- inventory: [./inventory/EGM.md](./inventory/EGM.md) - medication catalogue and daily count sheet.
- kiosk: [./kiosk/EGM.md](./kiosk/EGM.md) - lobby kiosk and lock guard.
- leads: [./leads/EGM.md](./leads/EGM.md) - leads inbox and public registration form.
- navbar: [./navbar/EGM.md](./navbar/EGM.md) - nav model, top bar, time clock, AppLayout.
- patient-portal: [./patient-portal/EGM.md](./patient-portal/EGM.md) - patient-facing `/patient` route tree.
- patients: [./patients/EGM.md](./patients/EGM.md) - directory, registration, chart, eligibility.
- profile: [./profile/EGM.md](./profile/EGM.md) - own-profile page, password and kiosk PIN drawers.
- referrals: [./referrals/EGM.md](./referrals/EGM.md) - fax and email referral queues.
- reports: [./reports/EGM.md](./reports/EGM.md) - reports catalogue, time report and exceptions.
- schedule: [./schedule/EGM.md](./schedule/EGM.md) - appointments, waitlist, check-in, triage, estimator.
- settings: [./settings/EGM.md](./settings/EGM.md) - practice, provider, appointment, master data, documents settings.
- tasks: [./tasks/EGM.md](./tasks/EGM.md) - task management and recalls.
