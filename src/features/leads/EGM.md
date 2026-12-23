# leads

## Overview
Leads inbox (Active / Rejected tabs in the URL), lead details, reject and existing-patient duplicate dialogs, and the public website registration form. Static UI: no endpoint exists yet, data comes from mocks [types.ts, data/leads-mock-data.ts]. Subfolders: `pages/`, `components/`, `hooks/`, `data/`. No child contract files.

## Interface
- `leadsRoutes` [routes.tsx]: `/leads` -> `/leads/active`; `/leads/:tab` -> `LeadsPage` (authenticated, inside AppLayout).
- `leadsPublicRoutes` [routes.tsx]: `/register-lead` -> `LeadRegisterPage` (must be spread outside ProtectedRoute).
- Exports [index.ts]: `leadsRoutes`, `leadsPublicRoutes`, type `Lead`.
- Types [types.ts]: `LeadStatus`, `LeadTab`, `LeadFilters`, `LeadSortState`, `DirectoryPatient`.
- Hook `useLeadsTable`; mock helpers `fullName`, `missingFields`, `findDuplicates`, `LEAD_SOURCES`, `REJECTION_REASONS`, `PATIENT_DIRECTORY`.

## Invariants
- Tab lives in the URL (`/leads/:tab`), values `active` | `rejected`.
- Pages are lazy-loaded chunks.

## Side Effects
- None network-wise (mock data); state is local.

## Verification
- Run: `npm test` (from `frontend/`)
