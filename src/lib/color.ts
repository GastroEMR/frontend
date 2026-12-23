/**
 * Colour conversion for the shared colour picker.
 *
 * Kept as pure functions in `lib` rather than inside the component: a picker is
 * a pile of pointer maths on top of these, and the two are much easier to trust
 * when the conversions can be tested on their own.
 */

export interface Rgb {
  /** 0–255. */
  r: number;
  g: number;
  b: number;
}

export interface Hsv {
  /** Degrees, 0–360. */
  h: number;
  /** 0–1. */
  s: number;
  /** 0–1. */
  v: number;
}

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);

/** Two hex digits, always lower case and always padded. */
const hex2 = (value: number) => clamp(Math.round(value), 0, 255).toString(16).padStart(2, '0');

/**
 * Tidies user input into `#rrggbb`, or `null` if it is not a colour.
 *
 * Accepts it with or without the hash and in either case, and expands the
 * three-digit shorthand — all three are things people paste. An eight-digit
 * value keeps its alpha pair.
 */
export function normaliseHex(input: string): string | null {
  const raw = input.trim().replace(/^#/, '').toLowerCase();

  if (/^[0-9a-f]{3}$/.test(raw)) {
    // #abc means #aabbcc — each digit is both nibbles of its channel.
    return `#${raw[0]}${raw[0]}${raw[1]}${raw[1]}${raw[2]}${raw[2]}`;
  }
  if (/^[0-9a-f]{6}$/.test(raw) || /^[0-9a-f]{8}$/.test(raw)) return `#${raw}`;

  return null;
}

/** RGB channels of a hex colour, ignoring any alpha pair. `null` if unparseable. */
export function hexToRgb(hex: string): Rgb | null {
  const normalised = normaliseHex(hex);
  if (!normalised) return null;

  const body = normalised.slice(1);
  return {
    r: parseInt(body.slice(0, 2), 16),
    g: parseInt(body.slice(2, 4), 16),
    b: parseInt(body.slice(4, 6), 16),
  };
}

/** The alpha channel as 0–1. A six-digit colour is fully opaque. */
export function hexAlpha(hex: string): number {
  const normalised = normaliseHex(hex);
  if (!normalised || normalised.length !== 9) return 1;
  return parseInt(normalised.slice(7, 9), 16) / 255;
}

/**
 * `#rrggbb`, or `#rrggbbaa` when the colour is not fully opaque.
 *
 * Opaque colours stay six digits on purpose: that is what every other colour in
 * the codebase looks like, and appending `ff` to all of them would make the
 * common case the odd one out.
 */
export function rgbToHex(rgb: Rgb, alpha = 1): string {
  const base = `#${hex2(rgb.r)}${hex2(rgb.g)}${hex2(rgb.b)}`;
  return alpha >= 1 ? base : `${base}${hex2(alpha * 255)}`;
}

/** RGB to hue/saturation/value. */
export function rgbToHsv({ r, g, b }: Rgb): Hsv {
  const red = r / 255;
  const green = g / 255;
  const blue = b / 255;

  const max = Math.max(red, green, blue);
  const min = Math.min(red, green, blue);
  const delta = max - min;

  let h = 0;
  if (delta !== 0) {
    if (max === red) h = ((green - blue) / delta) % 6;
    else if (max === green) h = (blue - red) / delta + 2;
    else h = (red - green) / delta + 4;
    h *= 60;
    if (h < 0) h += 360;
  }

  return { h, s: max === 0 ? 0 : delta / max, v: max };
}

/** Hue/saturation/value back to RGB. */
export function hsvToRgb({ h, s, v }: Hsv): Rgb {
  const hue = ((h % 360) + 360) % 360;
  const chroma = v * s;
  const x = chroma * (1 - Math.abs(((hue / 60) % 2) - 1));
  const m = v - chroma;

  const [r, g, b] =
    hue < 60
      ? [chroma, x, 0]
      : hue < 120
        ? [x, chroma, 0]
        : hue < 180
          ? [0, chroma, x]
          : hue < 240
            ? [0, x, chroma]
            : hue < 300
              ? [x, 0, chroma]
              : [chroma, 0, x];

  return { r: (r + m) * 255, g: (g + m) * 255, b: (b + m) * 255 };
}

/**
 * WCAG relative luminance, 0 (black) to 1 (white).
 *
 * Weighted per channel rather than averaged: the eye is far more sensitive to
 * green than to blue, so a mean calls pure blue "light" and pure green "dark",
 * which is backwards for both.
 */
export function relativeLuminance(hex: string): number {
  const rgb = hexToRgb(hex);
  if (!rgb) return 0;

  const channel = (value: number) => {
    const c = value / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };

  return 0.2126 * channel(rgb.r) + 0.7152 * channel(rgb.g) + 0.0722 * channel(rgb.b);
}

/**
 * Contrast between two colours, 1 (identical) to 21 (black on white).
 *
 * WCAG asks for 4.5 on normal text and 3 on large or bold text. A status chip is
 * small, so 4.5 is the bar worth holding a user to — and the reason it is worth
 * telling them when a pair falls under it, since "yellow background, white text"
 * looks fine in a picker and vanishes on a calendar.
 */
export function contrastRatio(a: string, b: string): number {
  const lighter = Math.max(relativeLuminance(a), relativeLuminance(b));
  const darker = Math.min(relativeLuminance(a), relativeLuminance(b));
  return (lighter + 0.05) / (darker + 0.05);
}

/** Black or white, whichever is legible on `hex`. */
export function readableTextOn(hex: string): '#000000' | '#ffffff' {
  return relativeLuminance(hex) > 0.179 ? '#000000' : '#ffffff';
}
