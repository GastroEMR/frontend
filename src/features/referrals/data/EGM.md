# data

## Overview
Two modules. [fax-agent-data.ts:SAMPLE_AGENT_FAXES]: the eight sample faxes behind the Fax Intake Agent design, dummy data only. The other holds fixed, invented lists the referral screens still read: rejection reasons, document-type options, the OCR scrim's step text, and a sample OCR extract plus a small patient directory used as the Process view's default (mock) sources. It contains no real patient data.

## Interface
- [referrals-mock-data.ts:REJECTION_REASONS]: options in the reject dialog's Reason select.
- [referrals-mock-data.ts:DOCUMENT_TYPES]: id/label list the classify dialog offers and maps picked ids to labels.
- [referrals-mock-data.ts:OCR_STEPS]: the four step lines shown while the scan scrim is up.
- [referrals-mock-data.ts:OCR_EXTRACTS]: sample extract keyed by referral id (only `ri1`); default `extract` of the Process view.
- [referrals-mock-data.ts:PATIENT_DIRECTORY]: mock directory rows for the Process view's candidate match.

## Invariants
- `OCR_EXTRACTS` is typed `Record<string, OcrExtract>` and `PATIENT_DIRECTORY` is `DirectoryPatient[]`, so entries must match [../types.ts:OcrExtract] and [../types.ts:DirectoryPatient]: [referrals-mock-data.ts:OCR_EXTRACTS], [referrals-mock-data.ts:PATIENT_DIRECTORY].

## Side Effects
None

## Verification
Run `npm test` from `frontend/`.
