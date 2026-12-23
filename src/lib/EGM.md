# lib (shared non-UI helpers)

## Purpose

Framework-light utilities shared by the EHR desk and the patient portal: validation schemas and messages, display formatters, input masks, dayjs/timezone setup, API-error handling, CSV/PDF/print output, card/billing/payer helpers, kiosk lock, small stores. Test files (`*.test.ts`) are not covered here. The `patient-interview/` subdirectory is documented separately (see Children).

## Interface

### Errors and forms
- `api-error.ts`: [api-error.ts:describeApiError] readable sentence from a DRF error (`detail` first, else first nested message, else fallback); [api-error.ts:fieldErrorsFrom] first message per field, excluding `detail`/`non_field_errors`; [api-error.ts:apiErrorCode] machine `code` string (e.g. `SLOT_CONFLICT`) or undefined.
- `form-errors.ts`: [form-errors.ts:applyServerFieldErrors] maps API field errors to react-hook-form `setError` via `resolve`; returns true only if every error was placed.
- `field-schemas.ts`: [field-schemas.ts:msg] all validation message builders; shape predicates [field-schemas.ts:isPhone], [field-schemas.ts:isZip], [field-schemas.ts:isEmail], [field-schemas.ts:isSsn], [field-schemas.ts:isIsoDate], [field-schemas.ts:isTime], [field-schemas.ts:isNotFuture], [field-schemas.ts:isHttpsUrl], [field-schemas.ts:isName], [field-schemas.ts:hasLetter]; constants [field-schemas.ts:PHONE_DIGITS], [field-schemas.ts:SSN_DIGITS], [field-schemas.ts:ZIP_PATTERN], [field-schemas.ts:EMAIL_PATTERN]; zod builders [field-schemas.ts:required], [field-schemas.ts:requiredSelect], [field-schemas.ts:text], [field-schemas.ts:optionalShape], [field-schemas.ts:requiredShape], [field-schemas.ts:optionalMatching], [field-schemas.ts:optionalName], and optional/required pairs for Phone, Zip, Email, Date, Dob, Time (plus [field-schemas.ts:optionalSsn]).
- `change-password-schema.ts`: [change-password-schema.ts:changePasswordSchema], [change-password-schema.ts:ChangePasswordValues].
- `kiosk-pin-schema.ts`: [kiosk-pin-schema.ts:KIOSK_PIN_RE], [kiosk-pin-schema.ts:kioskExitSchema], [kiosk-pin-schema.ts:changeKioskPinSchema] (+ value types).
- `input-masks.ts`: [input-masks.ts:INPUT_MASKS] keystroke masks `name`, `code`, `email`, `cardNumber`, `ndc`, `expiry`; [input-masks.ts:InputMask] type.

### Formatting and options
- `formatters.ts`: [formatters.ts:DATE_FORMAT], [formatters.ts:TIME_FORMAT], [formatters.ts:DATETIME_FORMAT]; [formatters.ts:formatDate], [formatters.ts:formatDateTime], [formatters.ts:formatTime], [formatters.ts:formatClockTime], [formatters.ts:formatMoney], [formatters.ts:digitsOnly], [formatters.ts:formatPhoneNumber], [formatters.ts:formatPhone], [formatters.ts:formatSSN], [formatters.ts:maskSSN], [formatters.ts:formatZipCode], [formatters.ts:clipText], [formatters.ts:formatBytes], [formatters.ts:toIsoDate], [formatters.ts:ADDRESS_CELL_CHARS].
- `billing-formats.ts`: claim-field checkers [billing-formats.ts:npiOk], [billing-formats.ts:taxonomyValid], [billing-formats.ts:icdValid], [billing-formats.ts:procedureValid], [billing-formats.ts:modifierValid], and [billing-formats.ts:ndcNormalized] (returns `''` if invalid).
- `card-number.ts`: [card-number.ts:digitsOf], [card-number.ts:luhnValid], [card-number.ts:brandFromNumber], [card-number.ts:lastFourOf], [card-number.ts:expiryParts], [card-number.ts:expiryToDate], [card-number.ts:EXPIRY_PATTERN], [card-number.ts:CARD_NUMBER_MIN_DIGITS]/[card-number.ts:CARD_NUMBER_MAX_DIGITS], [card-number.ts:refineCard] (zod `superRefine` body for both card forms).
- `payer-options.ts`: [payer-options.ts:PAYER_TYPES], [payer-options.ts:OTHER_PAYER], [payer-options.ts:OTHER_PAYER_OPTION], [payer-options.ts:allPayerTypes], [payer-options.ts:payerOptions] (favorites first, deduped), [payer-options.ts:payerOptionsWithId].
- `demographics.ts`: [demographics.ts:LANGUAGE_OPTIONS], [demographics.ts:languageLabel], [demographics.ts:languageName], [demographics.ts:GENDER_IDENTITY_OPTIONS], [demographics.ts:SUPPORT_RELATIONSHIP_OPTIONS].
- `us-states.ts`: [us-states.ts:US_STATE_NAME_BY_CODE], [us-states.ts:US_STATE_OPTIONS], [us-states.ts:stateName].
- `select-options.ts`: [select-options.ts:SelectOption], [select-options.ts:toSelectItems].
- `reschedule-request.ts`: [reschedule-request.ts:zoneName], [reschedule-request.ts:rescheduleDaysLabel], [reschedule-request.ts:rescheduleTimesLabel], [reschedule-request.ts:rescheduleWindowLabel].
- `note-layout.ts`: [note-layout.ts:layoutBlocks] flat rows to row/columns/group blocks; [note-layout.ts:groupSize], [note-layout.ts:columnsValue], [note-layout.ts:TWO_COLUMN_KEY], [note-layout.ts:ONE_COLUMN_KEY], [note-layout.ts:LayoutBlock], [note-layout.ts:TABLE_COLUMN_LABELS], [note-layout.ts:columnLabel].
- `color.ts`: [color.ts:normaliseHex], [color.ts:hexToRgb], [color.ts:hexAlpha], [color.ts:rgbToHex], [color.ts:rgbToHsv], [color.ts:hsvToRgb], [color.ts:relativeLuminance], [color.ts:contrastRatio], [color.ts:readableTextOn].

### Time
- `dayjs.ts`: default export = app-zone dayjs (use instead of `'dayjs'`); [dayjs.ts:zonedDayjs]; [dayjs.ts:rawDayjs] (unwrapped module for libraries that call `.extend()`); `Dayjs` type.
- `timezones.ts`: [timezones.ts:APP_TIMEZONE], [timezones.ts:DEFAULT_APP_TIMEZONE], [timezones.ts:configuredTimezone], [timezones.ts:detectTimezone], [timezones.ts:timezoneOptions].

### Files, PDF, images
- `csv.ts`: [csv.ts:toCsv], [csv.ts:downloadCsv], [csv.ts:CsvColumn].
- `download.ts`: [download.ts:downloadBlob], [download.ts:viewPdf].
- `pdf-viewer-store.ts`: [pdf-viewer-store.ts:openPdfViewer], [pdf-viewer-store.ts:closePdfViewer], [pdf-viewer-store.ts:getOpenPdf], [pdf-viewer-store.ts:usePdfViewer], [pdf-viewer-store.ts:OpenPdf].
- `print-to-pdf.ts`: [print-to-pdf.ts:elementToPdf], [print-to-pdf.ts:pagesToPdf], [print-to-pdf.ts:printPdfBlob], [print-to-pdf.ts:PAPER_INCHES], [print-to-pdf.ts:footerBandHeightIn], [print-to-pdf.ts:keepTogetherBreak], [print-to-pdf.ts:forcedBreak], types `PdfPaperSize`, `PdfOrientation`, `PdfFooter`, `PdfPageSetup`, `KeepBlock`.
- `image-file.ts`: [image-file.ts:checkImageFile], [image-file.ts:MAX_IMAGE_BYTES], [image-file.ts:ACCEPTED_IMAGE_TYPES], [image-file.ts:MAX_IMAGE_LABEL].
- `pending-image.ts`: [pending-image.ts:isPendingImage], [pending-image.ts:readPendingImage] (blob: URL to data: URL, optional `maxEdge` downscale).

### App plumbing
- `query-client.ts`: [query-client.ts:queryClient], [query-client.ts:shouldRetry].
- `chunk-reload.ts`: [chunk-reload.ts:isChunkLoadError], [chunk-reload.ts:reloadForNewBuild].
- `kiosk-lock.ts`: [kiosk-lock.ts:getKioskLock], [kiosk-lock.ts:setKioskLock], [kiosk-lock.ts:clearKioskLock], [kiosk-lock.ts:subscribeKioskLock].
- `chat.ts`: [chat.ts:clientMessageId] idempotency id for chat sends.
- `stripe-js.ts`: [stripe-js.ts:loadStripe], types `StripeJs`, `StripeCardElement`; augments global `Window.Stripe`.

## Invariants

- Import dayjs from `./dayjs`, never `'dayjs'`; all values run on `APP_TIMEZONE` (env `VITE_APP_TIMEZONE`, else America/Chicago); week starts Monday [dayjs.ts:dayjs.updateLocale], [timezones.ts:APP_TIMEZONE].
- `add()` with calendar units keeps wall clock across DST; clock units keep elapsed time [dayjs.ts:Dayjs.prototype.add].
- `billing-formats.ts` mirrors backend `settings/billing_formats.py`; change both together [billing-formats.ts header]. Image cap mirrors server `GCS_UPLOAD_MAX_BYTES` [image-file.ts:MAX_IMAGE_BYTES].
- Display formatters return an em dash for empty/invalid input [formatters.ts:formatDate]; masks are idempotent [formatters.ts:formatPhoneNumber].
- `maskSSN` never shows more than the last 4 digits once 5+ digits are present [formatters.ts:maskSSN].
- Card numbers are never stored; only brand and last four are derived [card-number.ts:brandFromNumber], [card-number.ts:lastFourOf]. Card is valid through the end of its expiry month [card-number.ts:refineCard].
- Validation messages are built only by `msg` [field-schemas.ts:msg]. `ndc` mask never reshapes or truncates digits beyond 20 chars [input-masks.ts:INPUT_MASKS.ndc]; `ndcNormalized` rejects 10 bare digits and all zeros [billing-formats.ts:ndcNormalized].
- CSV uses CRLF, a BOM, quotes fields containing comma/quote/newline/whitespace [csv.ts:toCsv], [csv.ts:downloadCsv].
- Retry a failed query at most once, never on 4xx [query-client.ts:shouldRetry].
- Chunk-error reload at most once per 60 s [chunk-reload.ts:reloadForNewBuild].
- PDF viewer holds one document; each open gets a new `id` [pdf-viewer-store.ts:openPdfViewer].
- `readPendingImage` passes non-`blob:` URLs through unchanged and does not revoke the blob URL [pending-image.ts:readPendingImage].
- `downscale` falls back to the original blob when decoding APIs are missing or fail [pending-image.ts:downscale].
- Stripe.js script is loaded once; a load failure resets the cache so retry works [stripe-js.ts:loadStripe].
- Layout groups wrap only when `fieldKey` is a layout key and count > 0 [note-layout.ts:layoutBlocks].
- Forced page breaks (`data-pdf-page-break`) win over keep-together and blank-row search [print-to-pdf.ts:elementToPdf].

## Side Effects

- Registers dayjs plugins, sets Monday week start, patches `Dayjs.prototype.add`, and sets the default timezone at import [dayjs.ts]. `field-schemas.ts` also extends dayjs with `customParseFormat` at import [field-schemas.ts].
- `console.warn` on an invalid `VITE_APP_TIMEZONE` [timezones.ts:configuredTimezone].
- localStorage read/write/remove of `dakota_kiosk_lock` plus a `dakota:kiosk-lock` window event [kiosk-lock.ts:write]; window listeners [kiosk-lock.ts:subscribeKioskLock].
- sessionStorage `chunk-reload-at` and `window.location.reload()` [chunk-reload.ts:reloadForNewBuild].
- DOM anchor click and object-URL create/revoke [download.ts:downloadBlob]; `window.open` for non-PDF blobs [download.ts:viewPdf].
- Module-level mutable viewer state and listeners [pdf-viewer-store.ts].
- Hidden iframe, temporary `document.title` change, 60 s cleanup timer, native print dialog [print-to-pdf.ts:printPdfBlob]; html2canvas/jsPDF rendering and DOM measurement [print-to-pdf.ts:elementToPdf], [print-to-pdf.ts:pagesToPdf].
- `fetch` of a `blob:` URL, FileReader, canvas work [pending-image.ts:readPendingImage].
- Injects `https://js.stripe.com/v3/` script tag [stripe-js.ts:loadStripe].
- `crypto.randomUUID` for ids [chat.ts:clientMessageId].
- Shared singleton `QueryClient` [query-client.ts:queryClient]; `setError` calls on the form [form-errors.ts:applyServerFieldErrors].

## Test command

`npm test` (from `frontend/`); tests are the co-located `*.test.ts` files.

## Children

- [patient-interview/EGM.md](./patient-interview/EGM.md)
