/**
 * Turn an on-screen document into a real PDF and hand it to the browser's
 * own print dialog — not `window.print()` on the live page.
 *
 * `window.print()` on HTML prints whatever the browser's page-print path
 * adds on top: a URL/date header-footer some browsers inject, page breaks
 * that follow the viewport rather than the paper, `@page` rules that not
 * every engine honors the same way. A real PDF, opened in the browser's own
 * PDF viewer and printed from there, has none of that — the file IS the
 * page, edge to edge, exactly what the paper size and margins it was built
 * with say it is.
 *
 * `html2canvas` rasterizes the DOM once; `jsPDF` slices that single tall
 * image across as many pages as the content needs, at the paper's real
 * inches. A rasterized page is the trade-off this makes for reusing the
 * screen's own layout instead of hand-building a second, parallel one in
 * PDF drawing calls — the paper this form prints to is read once, not
 * searched or copied from, so the loss is invisible in practice.
 */
import { jsPDF } from 'jspdf';
import html2canvas from 'html2canvas';
import { canPrintPdfInline } from './pdf-support';

export type PdfPaperSize = 'letter' | 'a4' | 'legal';
export type PdfOrientation = 'portrait' | 'landscape';

/** The three sheet sizes the app knows, in inches — the one source both this
 * module and the print-configuration screen size a page from. */
export const PAPER_INCHES: Record<PdfPaperSize, { width: number; height: number }> = {
  letter: { width: 8.5, height: 11 },
  a4: { width: 8.27, height: 11.69 },
  legal: { width: 8.5, height: 14 },
};

export interface PdfFooter {
  /** Static lines, centered, printed on every page in this order. */
  lines: string[];
  /**
   * Appends a "Page X of Y" line, X/Y computed from the real page count this
   * render produces — never a fixed string, since the same template prints a
   * one-page blank form and a six-page filled one.
   */
  showPageNumber?: boolean;
}

export interface PdfPageSetup {
  paperSize: PdfPaperSize;
  orientation: PdfOrientation;
  /**
   * Top and bottom margin, in inches, reserved on EVERY page.
   *
   * Left/right needs no equivalent here: `element`'s own horizontal CSS
   * padding runs down the whole captured image, so every slice inherits it
   * for free. Top/bottom padding on `element` only bookends the very first
   * and very last pixel row of the *whole* tall canvas — a multi-page form
   * sliced out of the middle of it has no such padding at its own top and
   * bottom, and printed flush against the paper edge on every page but the
   * first and last. Reserved here instead, per page, the one place that
   * knows where each page actually begins and ends.
   */
  verticalMarginIn: number;
  /** Document title in the PDF's metadata — the browser's PDF viewer shows it and names a saved copy after it. */
  title?: string;
  /**
   * Drawn as real vector text inside the bottom margin of every page, not
   * captured by `html2canvas` — a footer living in `element`'s own DOM is
   * one element in one continuous canvas, so it only ever lands on whichever
   * page the canvas happened to end on. Drawn here instead, it repeats
   * correctly and can report the real page count.
   */
  footer?: PdfFooter;
}

const FOOTER_GAP_ABOVE_BORDER_IN = 0.1;
const FOOTER_GAP_BELOW_BORDER_IN = 0.12;
const FOOTER_LINE_HEIGHT_IN = 0.16;

/** Total height the footer band reserves at the foot of every page. */
export function footerBandHeightIn(footer?: PdfFooter): number {
  if (!footer) return 0;
  const lineCount = footer.lines.length + (footer.showPageNumber ? 1 : 0);
  return lineCount === 0 ? 0 : FOOTER_GAP_ABOVE_BORDER_IN + FOOTER_GAP_BELOW_BORDER_IN + lineCount * FOOTER_LINE_HEIGHT_IN;
}

function drawFooter(
  pdf: jsPDF,
  footer: PdfFooter | undefined,
  pageWidthIn: number,
  pageHeightIn: number,
  verticalMarginIn: number,
  pageIndex: number,
  totalPages: number,
) {
  if (!footer) return;
  const lines = footer.showPageNumber ? [...footer.lines, `Page ${pageIndex + 1} of ${totalPages}`] : footer.lines;
  if (lines.length === 0) return;

  const bandTopIn = pageHeightIn - verticalMarginIn - footerBandHeightIn(footer);
  const borderIn = bandTopIn + FOOTER_GAP_ABOVE_BORDER_IN;
  const firstLineIn = borderIn + FOOTER_GAP_BELOW_BORDER_IN;

  pdf.setPage(pageIndex + 1);
  pdf.setDrawColor(210);
  pdf.setLineWidth(0.01);
  pdf.line(verticalMarginIn, borderIn, pageWidthIn - verticalMarginIn, borderIn);
  pdf.setFontSize(8);
  pdf.setTextColor(130);
  lines.forEach((line, i) => pdf.text(line, pageWidthIn / 2, firstLineIn + i * FOOTER_LINE_HEIGHT_IN, { align: 'center' }));
}

/**
 * Nudges a candidate page break up to the nearest fully blank pixel row.
 *
 * `html2canvas` renders the document as one continuous image with no notion
 * of "line" or "control" — a fixed-height slice cuts wherever the math lands,
 * including through the middle of a heading or a radio row, splitting it
 * with half its glyphs on each page. Real content always has whitespace
 * between one block and the next; searching backward from the ideal break
 * for a row with no ink finds that gap instead of cutting through it. Falls
 * back to the ideal break when nothing blank turns up within the window
 * (dense content with no safe gap nearby) — still better than reaching
 * further and losing most of a page.
 */
function findSafeBreak(ctx: CanvasRenderingContext2D, canvasWidth: number, idealY: number, minY: number, maxSearchPx: number): number {
  const searchStart = Math.max(minY, Math.floor(idealY - maxSearchPx));
  const height = Math.ceil(idealY) - searchStart;
  if (height <= 0) return idealY;

  const { data } = ctx.getImageData(0, searchStart, canvasWidth, height);
  const rowIsBlank = (row: number) => {
    const start = row * canvasWidth * 4;
    for (let i = start; i < start + canvasWidth * 4; i += 4) {
      if (data[i] < 250 || data[i + 1] < 250 || data[i + 2] < 250) return false;
    }
    return true;
  };

  for (let row = height - 1; row >= 0; row--) {
    if (rowIsBlank(row)) return searchStart + row;
  }
  return idealY;
}

/** A laid-out box on the captured canvas, in canvas pixels from its top. */
export interface KeepBlock { top: number; bottom: number }

/**
 * KAN-1854: a page break that cuts no block it can avoid cutting.
 *
 * The pixel scan above finds nothing inside a bordered card — its side borders
 * put ink on every row — so it used to fall back to the ideal break and slice a
 * label through the middle. The DOM knows where the blocks are: any block the
 * break would run through, and that fits on a page by itself, pushes the break
 * up to its own top, so it starts the next page whole. Repeated until nothing
 * straddles, since moving above one block can land inside its neighbour (a
 * two-column grid). Null when nothing straddles the ideal break.
 */
export function keepTogetherBreak(idealEnd: number, cursor: number, pageHeight: number, blocks: KeepBlock[]): number | null {
  let end = idealEnd;
  for (;;) {
    const cut = blocks.filter((b) => b.top > cursor && b.top < end && b.bottom > end && b.bottom - b.top <= pageHeight);
    if (!cut.length) return end === idealEnd ? null : end;
    end = Math.min(...cut.map((b) => b.top));
  }
}

/**
 * A page that must start where the document says so: the first forced break after `cursor` and no later than
 * `idealEnd`, else null. An element marked `data-pdf-page-break` starts a new page (each visit's ledger on its
 * own sheet), however little the page before it holds.
 */
export function forcedBreak(idealEnd: number, cursor: number, forced: number[]): number | null {
  const next = forced.filter((top) => top > cursor && top <= idealEnd);
  return next.length ? Math.min(...next) : null;
}

/** Where each `data-pdf-page-break` element begins, in canvas pixels from the top of `element`. */
function forcedBreaksOf(element: HTMLElement, canvasPxPerCssPx: number): number[] {
  const origin = element.getBoundingClientRect().top;
  return [...element.querySelectorAll<HTMLElement>('[data-pdf-page-break]')]
    .map((el) => Math.round((el.getBoundingClientRect().top - origin) * canvasPxPerCssPx));
}

/**
 * The blocks a page break must not cut, from the live layout `html2canvas` is
 * about to capture: everything marked `break-inside: avoid` (a section card, a
 * signature) and every leaf element (a label, a value, a table cell's text) —
 * so a card too tall for one page still breaks between lines, never through one.
 */
function keepBlocksOf(element: HTMLElement, canvasPxPerCssPx: number): KeepBlock[] {
  const origin = element.getBoundingClientRect().top;
  return [...element.querySelectorAll<HTMLElement>('*')].flatMap((el) => {
    const rect = el.getBoundingClientRect();
    if (rect.height <= 0) return [];
    const style = getComputedStyle(el);
    const keep = el.children.length === 0 || style.breakInside === 'avoid' || style.pageBreakInside === 'avoid';
    return keep ? [{ top: (rect.top - origin) * canvasPxPerCssPx, bottom: (rect.bottom - origin) * canvasPxPerCssPx }] : [];
  });
}

/**
 * Renders `element` into a PDF sized per `setup`.
 *
 * Horizontal margin is `element`'s own CSS padding (`InterviewPrintSheet`
 * sets it from the print template) — the canvas is the full page width,
 * edge to edge, so placing it at `x: 0` does not double that margin the way
 * an `x: marginIn` offset on top of it once did.
 */
export async function elementToPdf(element: HTMLElement, setup: PdfPageSetup): Promise<Blob> {
  // Scale 2 = ~200 DPI at these page sizes — sharp enough for text and a
  // signature scan without the file ballooning past what a fax line or an
  // email attachment wants.
  const canvas = await html2canvas(element, { scale: 2, useCORS: true, backgroundColor: '#ffffff' });
  const ctx = canvas.getContext('2d');
  const blocks = keepBlocksOf(element, canvas.width / element.getBoundingClientRect().width);
  const forced = forcedBreaksOf(element, canvas.width / element.getBoundingClientRect().width);

  const sheet = PAPER_INCHES[setup.paperSize];
  const pageWidthIn = setup.orientation === 'portrait' ? sheet.width : sheet.height;
  const pageHeightIn = setup.orientation === 'portrait' ? sheet.height : sheet.width;
  const contentHeightIn = pageHeightIn - setup.verticalMarginIn * 2 - footerBandHeightIn(setup.footer);

  // The canvas's own pixels-per-inch, once it is scaled to the page's full
  // width — every slice below is cut in that unit, so a slice's height in
  // canvas pixels converts straight to inches on the page.
  const pxPerIn = canvas.width / pageWidthIn;
  const idealPageHeightPx = contentHeightIn * pxPerIn;
  const maxSafeSearchPx = 0.3 * pxPerIn;

  // Pass 1: where each page actually breaks. Decided up front, content-aware
  // rather than a blind fixed height, so `footer`'s "Page X of Y" knows the
  // real total before a single page is drawn.
  const breaks: number[] = [];
  let cursor = 0;
  while (cursor < canvas.height) {
    const idealEnd = Math.min(cursor + idealPageHeightPx, canvas.height);
    // A forced break first (a new sheet starts there), then the layout (a block that fits moves to the next page
    // whole), then the pixel scan between blocks.
    const end = forcedBreak(idealEnd, cursor, forced) ?? (idealEnd >= canvas.height ? idealEnd
      : keepTogetherBreak(idealEnd, cursor, idealPageHeightPx, blocks)
        ?? (ctx ? findSafeBreak(ctx, canvas.width, idealEnd, cursor, maxSafeSearchPx) : idealEnd));
    breaks.push(end);
    cursor = end;
  }
  const totalPages = breaks.length;

  const pdf = new jsPDF({ unit: 'in', format: setup.paperSize === 'legal' ? 'legal' : setup.paperSize, orientation: setup.orientation });
  if (setup.title) pdf.setProperties({ title: setup.title });

  let renderedPx = 0;
  breaks.forEach((end, pageIndex) => {
    const sliceHeightPx = end - renderedPx;
    if (pageIndex > 0) pdf.addPage();

    if (sliceHeightPx > 0) {
      const slice = document.createElement('canvas');
      slice.width = canvas.width;
      slice.height = sliceHeightPx;
      const sliceCtx = slice.getContext('2d');
      // Never null for a freshly created canvas; guarded only so a slice
      // with nothing drawn on it is skipped instead of embedded blank.
      if (sliceCtx) {
        sliceCtx.drawImage(canvas, 0, renderedPx, canvas.width, sliceHeightPx, 0, 0, canvas.width, sliceHeightPx);
        // JPEG, not PNG: the sheet is opaque white with dense fine text and
        // hairline borders throughout, the case PNG compresses worst — a
        // six-page form came out near 50MB as PNG slices and a couple
        // hundred KB as JPEG, with no visible loss at this quality on a form
        // nobody zooms into pixel by pixel.
        pdf.addImage(slice.toDataURL('image/jpeg', 0.92), 'JPEG', 0, setup.verticalMarginIn, pageWidthIn, sliceHeightPx / pxPerIn);
      }
    }

    drawFooter(pdf, setup.footer, pageWidthIn, pageHeightIn, setup.verticalMarginIn, pageIndex, totalPages);
    renderedPx = end;
  });

  return pdf.output('blob');
}

/**
 * One element per page — for on-screen sheets already drawn at the paper's
 * shape (the letterhead preview), where `elementToPdf`'s slicing of one tall
 * canvas would cut across the gaps and borders between them.
 *
 * The screen-only frame (border, radius, shadow) is stripped from the clone,
 * and the capture scale is set from the page's real width so the zoom the
 * sheet happens to be shown at does not change the print resolution.
 */
export async function pagesToPdf(
  pages: HTMLElement[],
  setup: Pick<PdfPageSetup, 'paperSize' | 'orientation'>,
): Promise<Blob> {
  const sheet = PAPER_INCHES[setup.paperSize];
  const pageWidthIn = setup.orientation === 'portrait' ? sheet.width : sheet.height;
  const pageHeightIn = setup.orientation === 'portrait' ? sheet.height : sheet.width;
  const pdf = new jsPDF({ unit: 'in', format: setup.paperSize, orientation: setup.orientation });

  for (const [index, page] of pages.entries()) {
    const canvas = await html2canvas(page, {
      scale: (pageWidthIn * 200) / page.offsetWidth,
      useCORS: true,
      backgroundColor: '#ffffff',
      onclone: (_doc, clone) => {
        clone.style.border = 'none';
        clone.style.borderRadius = '0';
        clone.style.boxShadow = 'none';
      },
    });
    if (index > 0) pdf.addPage();
    pdf.addImage(canvas.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, pageWidthIn, pageHeightIn);
  }

  return pdf.output('blob');
}

export { canPrintPdfInline };

/** Every rule the page's `@media print` blocks hold, unwrapped — the print view, applied on a screen. */
function printRulesOf(doc: Document): string {
  const rules: string[] = [];
  for (const sheet of Array.from(doc.styleSheets)) {
    let list: CSSRuleList;
    try {
      list = sheet.cssRules;
    } catch {
      continue; // a cross-origin sheet (the icon font) cannot be read, and holds no print rules
    }
    for (const rule of Array.from(list)) {
      if (rule instanceof CSSMediaRule && /\bprint\b/.test(rule.media.mediaText)) rules.push(...Array.from(rule.cssRules, (inner) => inner.cssText));
    }
  }
  return rules.join('\n');
}

/**
 * What `window.print()` would put on paper, as a landscape Letter PDF — for a phone or tablet, where the print
 * preview is no use and the file is what the person wants. The page is laid out at a desktop width with its
 * print rules applied (chrome marked `data-no-print` gone, scroll boxes opened up), captured, and cut into pages
 * at blank rows.
 */
export async function printViewToPdf(title: string): Promise<Blob> {
  const marginIn = 0.4;
  const contentWidthIn = PAPER_INCHES.letter.height - marginIn * 2;
  const contentHeightIn = PAPER_INCHES.letter.width - marginIn * 2;
  const printCss = printRulesOf(document);
  // ponytail: one canvas for the whole report — iOS caps a canvas near 16.7M pixels, so a report of several
  // hundred rows fails there (the caller falls back to the print preview); capture per page if that bites.
  const canvas = await html2canvas(document.body, {
    scale: 1.5,
    useCORS: true,
    backgroundColor: '#ffffff',
    windowWidth: 1280,
    windowHeight: 800,
    scrollX: 0,
    scrollY: 0,
    onclone: (doc) => {
      const style = doc.createElement('style');
      style.textContent = printCss;
      doc.head.append(style);
    },
  });
  const ctx = canvas.getContext('2d');
  const pxPerIn = canvas.width / contentWidthIn;
  const pagePx = contentHeightIn * pxPerIn;

  const pdf = new jsPDF({ unit: 'in', format: 'letter', orientation: 'landscape' });
  pdf.setProperties({ title });
  for (let top = 0; top < canvas.height;) {
    const ideal = Math.min(top + pagePx, canvas.height);
    const end = ideal >= canvas.height || !ctx ? ideal : findSafeBreak(ctx, canvas.width, ideal, top + 1, 0.5 * pxPerIn);
    const slice = document.createElement('canvas');
    slice.width = canvas.width;
    slice.height = Math.ceil(end - top);
    slice.getContext('2d')?.drawImage(canvas, 0, top, canvas.width, slice.height, 0, 0, canvas.width, slice.height);
    if (top > 0) pdf.addPage();
    pdf.addImage(slice.toDataURL('image/jpeg', 0.92), 'JPEG', marginIn, marginIn, contentWidthIn, slice.height / pxPerIn);
    top = end;
  }
  return pdf.output('blob');
}

/**
 * Opens `blob` in a hidden frame and triggers that frame's own print —
 * the browser's native PDF-viewer print, not the host page's.
 *
 * A frame, not `window.open`: a print triggered from a popup is blocked by
 * the same pop-up rules as any other `window.open` outside a direct click
 * handler, which this call usually is not (it runs after the async render
 * above). The frame stays until `afterprint` (or 60s, if that event never
 * reaches it — a print the person cancelled without it firing).
 */
/** The PDF as a file, for the device's own viewer to print or share; the URL lives a minute for it. */
function savePdf(url: string, title?: string): void {
  const link = document.createElement('a');
  link.href = url;
  link.download = /\.pdf$/i.test(title ?? '') ? title! : `${title || 'document'}.pdf`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export function printPdfBlob(blob: Blob, title?: string): void {
  const url = URL.createObjectURL(blob);
  if (!canPrintPdfInline(navigator)) {
    // ponytail: a phone or tablet cannot print a PDF from a frame, so it is
    // saved instead and printed or shared from the device's own viewer.
    savePdf(url, title);
    return;
  }
  // Chrome names "Save as PDF" after the page's title, so it carries the file
  // name while the dialog is open and is put back when the frame goes.
  const pageTitle = document.title;
  if (title) document.title = title;
  const frame = document.createElement('iframe');
  frame.style.cssText = 'position:fixed;width:0;height:0;border:0;visibility:hidden;';
  frame.src = url;

  const cleanup = (revoke = true) => {
    document.title = pageTitle;
    if (revoke) URL.revokeObjectURL(url);
    frame.remove();
  };
  const timer = window.setTimeout(cleanup, 60_000);

  frame.onload = () => {
    try {
      const win = frame.contentWindow;
      if (!win) throw new Error('no frame window');
      win.addEventListener('afterprint', () => {
        window.clearTimeout(timer);
        cleanup();
      });
      win.focus();
      win.print();
    } catch {
      // Firefox shows the PDF in its own viewer, a document the page may not script ("Permission denied"), so
      // nothing printed. Open it in a tab instead, where the viewer's own Print button is; saved if pop-ups are blocked.
      window.clearTimeout(timer);
      cleanup(false);
      if (window.open(url, '_blank')) window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
      else savePdf(url, title);
    }
  };

  document.body.appendChild(frame);
}
