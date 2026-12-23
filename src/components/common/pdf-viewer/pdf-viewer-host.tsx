import { lazy, Suspense } from 'react';
import { closePdfViewer, usePdfViewer } from '../../../lib/pdf-viewer-store';

// PDF.js is large: it loads the first time a PDF is opened, never with the app.
const PdfViewerDialog = lazy(() => import('./pdf-viewer-dialog'));

/** Mounted once at the app root; shows whatever `openPdfViewer` was handed. */
export default function PdfViewerHost() {
  const open = usePdfViewer();
  if (!open) return null;
  return (
    <Suspense fallback={null}>
      <PdfViewerDialog key={open.id} blob={open.blob} title={open.title} onClose={closePdfViewer} />
    </Suspense>
  );
}
