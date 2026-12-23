# hooks

## Overview
Data layer for the patient's Patient Interview Form. Wraps the generated portal SDK hooks to fetch the interview (treating 404 as "no form sent"), save drafts, submit with a typed signature, and derive the form header subject from the profile.

## Interface
- [use-portal-interview.ts:usePortalInterview] Query for the interview; returns `{ interview, isLoading, isError }`.
- [use-portal-interview.ts:usePortalInterviewMutations] Returns `save`, `submit`, `isSaving`, `isSubmitting`.
- [use-portal-interview.ts:subjectFrom] Builds an `InterviewSubject` (name split, MRN, DOB, age, ISO birth date) from `PatientMe`.
- [use-portal-interview.ts:answersOf] Parses an interview's `answers` through `parseAnswers`.
- [use-portal-interview.ts:INTERVIEW_STATUS_LABEL] Display label per interview status.

## Invariants
- A 404 from the interview query yields `interview: null` and `isError: false`; other errors set `isError`. [use-portal-interview.ts:usePortalInterview]
- The interview query never retries. [use-portal-interview.ts:usePortalInterview]
- Answers are passed through `parseAnswers` before save and submit. [use-portal-interview.ts:usePortalInterviewMutations]
- Submit sends an empty `signature` when `useSaved` is true, otherwise a typed-signature image of the trimmed text; `signed_name` is trimmed. [use-portal-interview.ts:usePortalInterviewMutations]
- `save` does not invalidate any query; only `submit` does. [use-portal-interview.ts:usePortalInterviewMutations]
- Invalid or missing DOB yields empty `dob`, `age` and `born`. [use-portal-interview.ts:subjectFrom]

## Side Effects
- GET interview via `usePatientPortalFormsInterviewRetrieve`. [use-portal-interview.ts:usePortalInterview]
- PATCH interview (draft save). [use-portal-interview.ts:usePortalInterviewMutations]
- POST interview submit, then invalidates the interview query and the portal profile query. [use-portal-interview.ts:usePortalInterviewMutations]

## Verification
- Run `npm test` from frontend/.
