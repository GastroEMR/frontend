/** Which dot to light: how far the track has scrolled, spread over the tiles (last dot = scrolled to the end). */
export function activeSlide(scrollLeft: number, maxScroll: number, count: number): number {
  if (maxScroll <= 0 || count <= 1) return 0;
  return Math.min(count - 1, Math.max(0, Math.round((scrollLeft / maxScroll) * (count - 1))));
}
