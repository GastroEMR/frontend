# Patient Components

## Overview

Index of the patient feature's component groups.

## Children

- [Patient add components](./patient-add-components/EGM.md): registration form sections, schemas, payload mappers.
- [Patient directory components](./patient-directory-components/EGM.md): directory table and filters panel.
- [Patient chart components](./patient-chart-components/EGM.md)
- [Patient forms components](./patient-forms-components/EGM.md)
- [Eligibility](./eligibility/EGM.md)

## Cross-group coupling

- The directory table imports `PatientToneChip` from the add group [patient-directory-components/patient-directory-table.tsx:PatientDirectoryTable].
- The add group's mappers and schemas are shared with the chart's Edit Info / Insurance drawers [patient-add-components/patient-form-mappers.ts:header comment].

## Verification

`npm test` from frontend/.
