/** `'fit'` follows the reading pane's width; a number is a fixed scale (1 = 100%). */
export type Zoom = 'fit' | number;

export const ZOOM_STEPS = [0.5, 0.75, 1, 1.25, 1.5, 2, 3, 4];
export const ZOOM_MIN = ZOOM_STEPS[0];
export const ZOOM_MAX = ZOOM_STEPS[ZOOM_STEPS.length - 1];

/** The next zoom stop above or below `current`; the ends hold. */
export function stepZoom(current: number, direction: 1 | -1): number {
  if (direction > 0) return ZOOM_STEPS.find((step) => step > current + 1e-6) ?? ZOOM_MAX;
  return [...ZOOM_STEPS].reverse().find((step) => step < current - 1e-6) ?? ZOOM_MIN;
}

/** A typed page number made safe: whole, and inside 1..total (blank or junk is page 1). */
export function clampPage(page: number, total: number): number {
  return Math.min(Math.max(1, Math.round(page) || 1), Math.max(1, total));
}

/** The scale at which a page `pageWidth` wide fills a pane `paneWidth` wide, less its side gutters. */
export function fitScale(paneWidth: number, pageWidth: number, gutter = 32): number {
  if (!(pageWidth > 0) || !(paneWidth > 0)) return 1;
  return Math.min(ZOOM_MAX, Math.max(0.25, (paneWidth - gutter) / pageWidth));
}

/** The page being read: the last one whose top has passed a third of the way down the pane. */
export function currentPage(tops: readonly number[], scrollTop: number, paneHeight: number): number {
  const line = scrollTop + paneHeight / 3;
  let page = 1;
  tops.forEach((top, index) => { if (top <= line) page = index + 1; });
  return page;
}
