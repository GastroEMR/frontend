# pages

## Overview
The Messages page: a header with a New Message button over a two-pane layout (thread list and open thread). Below `md` one pane shows at a time: the list until a thread is selected, then the thread with a back arrow.

## Interface
- [patient-messages-page.tsx:default] `PatientMessagesPage`.

## Invariants
- The thread pane is remounted per selected thread id, so a draft never carries between threads. [patient-messages-page.tsx:PatientMessagesPage]
- The pane is locked (composer disabled) when the detail's `is_locked` is true. [patient-messages-page.tsx:PatientMessagesPage]
- Below `md` the hidden pane is `display: none`, not unmounted, so crossing the breakpoint keeps a draft; the page fills `main`, so `main` does not scroll. [patient-messages-page.tsx:PatientMessagesPage]

## Side Effects
- All data and network effects come from `usePatientMessages`; errors surface as snackbars. [patient-messages-page.tsx:PatientMessagesPage]
- The back arrow (below `md`, only while a thread is open) clears `?thread=`. [patient-messages-page.tsx:PatientMessagesPage]
- Opens and closes the New Message dialog. [patient-messages-page.tsx:PatientMessagesPage]

## Verification
- Run `npm test` from frontend/.
