# documents

## Purpose
Shared filed-document UI and helpers (preview dialog, upload/edit dialog, schema, row mapping, blob queries) used by the EHR chart and patient portal.

## Interface
- Barrel [index.ts]: `DocumentPreviewDialog`, `DocumentUploadDialog`, `documentBlobQuery`, `documentSignedUrlQuery`, `documentUploadSchema`, `DocumentUploadValues`, `toDocumentRow`, `DocumentRow`, `documentLinkSx`, and all of `document-constants`.
- `DocumentPreviewDialog({contentUrl, row, onClose, onDownload, downloading?})` [document-preview-dialog.tsx:DocumentPreviewDialog].
- `DocumentUploadDialog({saving, editing?, onCancel, onSave})`; `onSave(values)` returns a Promise [document-upload-dialog.tsx:DocumentUploadDialog].
- `documentBlobQuery(contentUrl)`, `documentSignedUrlQuery(contentUrl)` react-query option objects [document-blob.ts].
- `toDocumentRow(api: PatientDocument)`, `formatLabelOf(contentType)`, `DocumentRow` [document-row.ts] (`formatLabelOf` not in barrel).
- `DOCUMENT_TYPES`, `DOCUMENT_ACCEPT`, `DOCUMENT_MAX_BYTES`, `DOCUMENT_TYPES_LABEL`, `DOCUMENT_MAX_LABEL`, `DOCUMENT_NAME_MAX` [document-constants.ts].
- `documentUploadSchema`, `documentEditSchema`, `emptyDocumentUploadValues`, `DocumentUploadValues` [document-upload-schema.ts] (edit schema and empty values not in barrel).
- Style sx objects (`documentLinkSx`, `preview*Sx`) [document-styles.ts].

## Invariants
- Blob query is cached forever (`staleTime: Infinity`, no retry) because documents are immutable [document-blob.ts:documentBlobQuery].
- Signed-URL query stale after 4 min, under the server's 5-min signature [document-blob.ts:documentSignedUrlQuery].
- Schema checks presence, extension, size only; null file is tolerated by every refine so an empty form does not throw; 0-byte file rejected [document-upload-schema.ts:documentUploadSchema].
- Name needs a letter or digit, max 255 [document-upload-schema.ts:documentUploadSchema].
- Editing never changes bytes: File field hidden, `documentEditSchema` skips file checks, Save disabled until dirty [document-upload-dialog.tsx:DocumentUploadDialog; document-upload-schema.ts:documentEditSchema].
- Missing type/uploader render as "—"; `formatLabelOf` strips `+suffix` and uppercases the subtype [document-row.ts].
- Preview renders PDF via lazy `PdfReader`, images via object URL, otherwise a download-only fallback [document-preview-dialog.tsx].
- `DOCUMENT_MAX_BYTES` mirrors backend `GCS_DOCUMENT_MAX_BYTES` [document-constants.ts].

## Side Effects
- Network: `apiFetchBlob(contentUrl)` and `apiFetchWithMeta(contentUrl?disposition=url)` [document-blob.ts].
- Upload dialog maps server field errors (`name`, `document_type`, `file`) onto form fields via `setError` [document-upload-dialog.tsx:submit].
- Preview creates an object URL for images via `useBlobUrl` (revoked on close) [document-preview-dialog.tsx].

## Test command
npm test
