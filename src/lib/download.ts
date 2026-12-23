import { openPdfViewer } from './pdf-viewer-store';

/**
 * Handing bytes to the browser as a file.
 *
 * One implementation, because the anchor-click dance is easy to get subtly
 * wrong: the object URL holds the blob in memory until it is revoked.
 */
export function downloadBlob(filename: string, blob: Blob) {
  const url = URL.createObjectURL(blob);

  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  // Firefox ignores a click on a link that isn't in the page; Safari/Firefox cancel the download if the URL is revoked at once.
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/**
 * A PDF in the app's own reader (`<PdfViewerHost />`), with page, zoom, print and download tools. Anything that is
 * not a PDF (a manual remit's scanned EOB can be an image) still opens in a new tab, which shows it as it is.
 */
export function viewPdf(pdf: Blob, title = 'Document') {
  if (pdf.type && pdf.type !== 'application/pdf') {
    const url = URL.createObjectURL(pdf);
    window.open(url, '_blank', 'noopener');
    window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
    return;
  }
  openPdfViewer(pdf, title);
}
