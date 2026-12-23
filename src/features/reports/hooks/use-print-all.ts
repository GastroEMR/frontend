import { useEffect, useState } from 'react';
import { downloadBlob } from '../../../lib/download';
import { canPrintPdfInline } from '../../../lib/pdf-support';

/**
 * A report's Print. On a phone or tablet the print preview is no use, so the page's print view comes down as
 * `<fileName>.pdf` instead (the PDF toolkit loads only then); a desktop gets the browser's print dialog.
 * Resolves once the file is saved or the dialog is up.
 */
export function printReport(fileName: string): Promise<void> {
  if (canPrintPdfInline(navigator)) {
    window.print();
    return Promise.resolve();
  }
  return import('../../../lib/print-to-pdf')
    .then(({ printViewToPdf }) => printViewToPdf(fileName))
    .then((blob) => downloadBlob(`${fileName}.pdf`, blob))
    // The capture failed (a report too long for the device's canvas): the print preview still shows it.
    .catch(() => window.print());
}

/**
 * Print every row the filters leave, not just the page on screen: a report slices its rows with
 * `printing ? rows : rows.slice(...)`. `printAll` re-renders unsliced, prints (or downloads, see `printReport`),
 * and pages again afterwards. Reports are wide, so they print landscape (`@page` cannot be set from `sx`; the
 * style lives only while printing). `pageMargin` narrows the paper's margin for a report with many columns.
 */
export function usePrintAll(fileName = 'Report', pageMargin?: string) {
  const [printing, setPrinting] = useState(false);
  useEffect(() => {
    if (!printing) return;
    if (!canPrintPdfInline(navigator)) {
      void printReport(fileName).finally(() => setPrinting(false));
      return;
    }
    const landscape = document.createElement('style');
    landscape.textContent = `@page { size: landscape;${pageMargin ? ` margin: ${pageMargin};` : ''} }`;
    document.head.append(landscape);
    const done = () => setPrinting(false);
    window.addEventListener('afterprint', done, { once: true });
    window.print();
    return () => {
      window.removeEventListener('afterprint', done);
      landscape.remove();
    };
  }, [printing, fileName, pageMargin]);
  return [printing, () => setPrinting(true)] as const;
}
