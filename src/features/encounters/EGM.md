# encounters Blueprint

## System Overview
Procedure-day encounter workflow (step rail: checklist, intra, post-procedure, checkout, documents, procedure report, logs) and the clinic-visit note (triage hand-over, coding, sign and lock, printable summary). Each subdirectory has its own contract with cited symbols.

## Local Interface & Invariants
- Routes [routes.tsx:encountersRoutes]: `/encounters/visit/:uuid/summary`, `/encounters/visit/:uuid`, `/encounters/:uuid` (lazy pages).
- Public exports [index.ts]: `encountersRoutes`, `medRouteLabel`, `VisitNoteDocument`, `FlowsheetPrint`, `toVisitNoteTemplate`, `noteValues`, `vitalsGrid`, `signerLabel`, types `VisitNoteTemplate`, `VisitNoteValue` (signed note also reused by the patient portal summary).
- Types [types.ts:DocSpec, SpecField, SpecFieldType, SpecOption, SpecSection, ShowWhen] re-exported from the generated SDK; [types.ts:DocValues], [types.ts:StepStatus].
- Invariant: static `visit/:uuid/summary` and `visit/:uuid` routes precede `/encounters/:uuid`, else `visit` is read as a uuid [routes.tsx:encountersRoutes].
- Side effects: none directly; this level only wires lazy imports.

## Subdirectories & System Boundaries
- components: [./components/EGM.md](./components/EGM.md) - shared UI plus feature subfolders:
  - checklist: [./components/checklist/EGM.md](./components/checklist/EGM.md) - pre-check sheet and defaults
  - checkout: [./components/checkout/EGM.md](./components/checkout/EGM.md) - checkout step
  - intra: [./components/intra/EGM.md](./components/intra/EGM.md) - intra-procedure step, inventory, recovery, nursing times
  - logs: [./components/logs/EGM.md](./components/logs/EGM.md) - procedure log pane and dialogs
  - post-procedure: [./components/post-procedure/EGM.md](./components/post-procedure/EGM.md) - post-procedure step and close gate
  - procedure: [./components/procedure/EGM.md](./components/procedure/EGM.md) - endoscopy report, findings, print, fax
  - spec-form: [./components/spec-form/EGM.md](./components/spec-form/EGM.md) - server-spec driven form
  - visit-note: [./components/visit-note/EGM.md](./components/visit-note/EGM.md) - clinic visit note, coding, sign/lock
- constants: [./constants/EGM.md](./constants/EGM.md) - steps, messages, permissions, log/report/note templates
- data: [./data/EGM.md](./data/EGM.md) - pure mappers, defaults, sessionStorage seeds
- hooks: [./hooks/EGM.md](./hooks/EGM.md) - SDK-backed state hooks
- pages: [./pages/EGM.md](./pages/EGM.md) - route screens

## Global Invariants
- Server calls go through `src/sdk` hooks only; `src/sdk` is generated and not edited [types.ts].
- Document spec types come from the SDK, not hand-written [types.ts].

## Global Side Effects
- Network, printing/PDF, and sessionStorage effects are documented in the hooks, pages, components and data contracts.

## System Verification
- Run: `npm test` (from `frontend/`)
