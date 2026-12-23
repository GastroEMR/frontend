# pages

## Overview
The patient dashboard: a welcome greeting with a derived summary line, a collections notice, and four cards (upcoming appointments, recent messages, medication placeholder, forms and consents) that link to their full sections.

## Interface
- [patient-dashboard-page.tsx:PatientDashboardPage] Default export; the `/patient` landing page.

## Invariants
- The greeting uses the session's first name, falling back to "there" [patient-dashboard-page.tsx:PatientDashboardPage].
- The summary line shows a skeleton until the form and upcoming-appointment reads finish [patient-dashboard-page.tsx:PatientDashboardPage].
- Only an unlocked interview counts as an outstanding form [patient-dashboard-page.tsx:PatientDashboardPage].
- The form button reads "Continue Form" when IN_PROGRESS, else "Start Form" [patient-dashboard-page.tsx:PatientDashboardPage].
- The Current Medication card always shows its empty state [patient-dashboard-page.tsx:PatientDashboardPage].
- Each card has loading, error, empty and populated states [patient-dashboard-page.tsx:PatientDashboardPage].

## Side Effects
- Reads upcoming appointments, the interview form, notifications and recent conversations through their section hooks [patient-dashboard-page.tsx:PatientDashboardPage].
- Reads the session from auth storage [patient-dashboard-page.tsx:PatientDashboardPage].
- Navigates to `/patient/appointment`, `/patient/messages?thread=<id>` and `/patient/forms/interview` on clicks [patient-dashboard-page.tsx:PatientDashboardPage].

## Verification
- Run: `npm test` (from frontend/)
