/**
 * The box around the ink on white paper, padded and clamped to the canvas, or
 * null for a blank one. Exporting just this box (not the whole wide strip) is
 * what lets every preview show a signature at a readable size.
 */
export function inkBounds(pixels: Uint8ClampedArray, width: number, height: number, pad: number) {
  let left = width, top = height, right = -1, bottom = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      // Anything clearly darker than the white paper is ink (anti-aliased edges included).
      if (pixels[i] < 235 || pixels[i + 1] < 235 || pixels[i + 2] < 235) {
        if (x < left) left = x;
        if (x > right) right = x;
        if (y < top) top = y;
        if (y > bottom) bottom = y;
      }
    }
  }
  if (right < 0) return null;
  const x = Math.max(0, left - pad);
  const y = Math.max(0, top - pad);
  return { x, y, width: Math.min(width, right + pad + 1) - x, height: Math.min(height, bottom + pad + 1) - y };
}
