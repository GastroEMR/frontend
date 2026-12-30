# leads

## Overview
Leads inbox (Active / Rejected tabs in the URL), lead details, reject and existing-patient duplicate dialogs, and the public website registration form. Static UI: no endpoint exists yet, data comes from mocks [types.ts, data/leads-mock-data.ts]. Subfolders: `pages/`, `components/`, `hooks/`, `data/`. No child contract files.

## Interface
- `leadsRoutes` [routes.tsx]: `/leads` -> `/leads/active`; `/leads/:tab` -> `LeadsPage` (authenticated, inside AppLayout).
- `leadsPublicRoutes` [routes.tsx]: `/register-lead` -> `LeadRegisterPage` (must be spread outside ProtectedRoute).
- `/request-visit` -> `RequestVisitPage`, public, only when `HAS_SCREENING` (the website lead agent's design, dummy data) [routes.tsx, hooks/use-screening.ts].
- `useScreening`, `resultOf`, `screeningFor`, `screeningBadge`, `leadSource`, `needsReferralCheck` [hooks/use-screening.ts]; `LeadScreening`, `QrCardDialog` [components/]; `SAMPLE_SCREENINGS` [data/screening-data.ts].
- Exports [index.ts]: `leadsRoutes`, `leadsPublicRoutes`, type `Lead`.
- Types [types.ts]: `LeadStatus`, `LeadTab`, `LeadFilters`, `LeadSortState`, `DirectoryPatient`.
- Hook `useLeadsTable`; mock helpers `fullName`, `missingFields`, `findDuplicates`, `LEAD_SOURCES`, `REJECTION_REASONS`, `PATIENT_DIRECTORY`.

## Invariants
- Tab lives in the URL (`/leads/:tab`), values `active` | `rejected`.
- Pages are lazy-loaded chunks.
- No answer makes a lead urgent; a half-filled request never reads as complete [hooks/use-screening.ts:resultOf].
- Every lead is due a call 24 hours after it was received, until a reach-out is recorded or the visit is booked; at most three reach-outs are recorded [hooks/use-screening.ts:callDue, reachOut].
- A lead and its screening are matched on phone digits; what staff do is kept in memory only.

## Side Effects
- None network-wise (mock data); state is local.

## Verification
- Run: `npm test` (from `frontend/`)
