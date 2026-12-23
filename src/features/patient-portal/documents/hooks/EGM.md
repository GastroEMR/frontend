# hooks

## Overview
`use-portal-documents.ts`: the Documents screen's server-paged, searchable document list and the patient's upload mutation, plus a helper for a document's content URL.

## Interface
- [use-portal-documents.ts:contentUrl] Content URL for a document uuid, optionally inline or attachment disposition.
- [use-portal-documents.ts:usePortalDocuments] Rows, count, loading/error, paging controls, `upload(values)` and `isSaving`.

## Invariants
- Page resets to the first when the active patient, search or page size changes [use-portal-documents.ts:usePortalDocuments].
- The API page is the Paginator index plus 1; no `ordering` is sent [use-portal-documents.ts:usePortalDocuments].
- Previous data is kept while a page loads [use-portal-documents.ts:usePortalDocuments].
- Uploaded name is trimmed [use-portal-documents.ts:usePortalDocuments].

## Side Effects
- GET documents list [use-portal-documents.ts:usePortalDocuments].
- POST document upload, then invalidates the documents list query key [use-portal-documents.ts:usePortalDocuments].

## Verification
- Run: `npm test` (from frontend/)
