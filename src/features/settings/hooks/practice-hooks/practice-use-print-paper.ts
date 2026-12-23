import { useEffect } from 'react';
import { PAPER_INCHES } from '../../../../lib/print-to-pdf';
import type { PrintConfiguration } from '../../types';

/**
 * Print this configuration's paper, not the browser's.
 *
 * A letterhead names its sheet (Letter / A4 / Legal) and its orientation, and
 * `PrintSheetPreview` reserves its header band as a fraction of that page. Left
 * to itself the browser prints whatever its own default paper is, so a Legal
 * configuration comes out re-paginated on Letter with the bands in the wrong
 * place — the one part of a letterhead nobody can correct after the fact.
 *
 * `@page` cannot be expressed in `sx`, so it goes in as a style element for as
 * long as the sheet is mounted. `margin: 0` because the sheet draws its own
 * margins from the configuration; leaving the browser's would add a second one.
 */
export function usePrintPaper(config: PrintConfiguration | null | undefined) {
  useEffect(() => {
    if (!config) return undefined;

    const sheet = PAPER_INCHES[config.paperSize];
    const portrait = config.orientation === 'portrait';
    const style = document.createElement('style');
    style.textContent =
      `@page { size: ${portrait ? sheet.width : sheet.height}in ` +
      `${portrait ? sheet.height : sheet.width}in; margin: 0; }`;
    document.head.appendChild(style);
    return () => style.remove();
  }, [config]);
}
