# pdf-viewer

## Purpose
In-app PDF reader (PDF.js) with toolbar, thumbnails, zoom, rotate, print and download; opened globally in a dialog via a store.

## Interface
- `PdfViewerHost` default, no props; mounted once at app root, renders the dialog for the open request [pdf-viewer-host.tsx:PdfViewerHost]
- `PdfViewerDialog({ blob, title, onClose })` default [pdf-viewer-dialog.tsx:PdfViewerDialog]
- `PdfReader({ blob, title, height?, thumbnails? })` default [pdf-reader.tsx:PdfReader]
- Pure helpers: `Zoom`, `ZOOM_STEPS`, `ZOOM_MIN`, `ZOOM_MAX`, `stepZoom`, `clampPage`, `fitScale`, `currentPage` [pdf-viewer-zoom.ts]
- Style objects (`viewerSx`, `toolbarSx`, `thumbSx`, `paneSx`, ...) [pdf-viewer-styles.ts]

## Invariants
- PDF.js is lazy-loaded; never in the app's initial bundle [pdf-viewer-host.tsx:PdfViewerDialog]
- Host renders nothing when no viewer is open; dialog keyed by request id [pdf-viewer-host.tsx:PdfViewerHost]
- Zoom is `'fit'` or a stop in 0.5..4; `stepZoom` holds at the ends [pdf-viewer-zoom.ts:stepZoom]
- `clampPage` returns a whole number in 1..max(1,total); junk becomes 1 [pdf-viewer-zoom.ts:clampPage]
- `fitScale` is clamped to 0.25..ZOOM_MAX and returns 1 on non-positive widths [pdf-viewer-zoom.ts:fitScale]
- A stale load (blob changed/unmounted) is discarded and its task destroyed [pdf-reader.tsx:PdfReader]
- Load failure sets a failed state rather than throwing [pdf-reader.tsx:PdfReader]

## Side Effects
- Sets `pdfjs.GlobalWorkerOptions.workerSrc` at module load [pdf-reader.tsx]
- Parses the blob with PDF.js; renders pages to canvases at devicePixelRatio [pdf-reader.tsx:PdfReader]
- Adds scroll, wheel (non-passive) and document keydown listeners, plus a ResizeObserver; all cleaned up on unmount [pdf-reader.tsx:PdfReader]
- Print and Download call `printPdfBlob` / `downloadBlob` [pdf-reader.tsx:PdfReader]
- Host subscribes to `usePdfViewer` and closes with `closePdfViewer` [pdf-viewer-host.tsx:PdfViewerHost]

## Test command
npm test
