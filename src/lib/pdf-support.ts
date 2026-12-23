/**
 * Whether this browser can print a PDF held in a hidden frame. Phones and
 * tablets have no PDF viewer to print from, so `print()` there does nothing.
 *
 * Its own module, free of the PDF toolkit, so a screen can ask before it loads jsPDF and html2canvas.
 */
export function canPrintPdfInline(nav: Pick<Navigator, 'userAgent' | 'platform' | 'maxTouchPoints'> & { pdfViewerEnabled?: boolean }): boolean {
  const touchDevice = /Android|iPhone|iPad|iPod|Mobi/i.test(nav.userAgent) || (nav.platform === 'MacIntel' && nav.maxTouchPoints > 1);
  return !touchDevice && nav.pdfViewerEnabled !== false;
}
