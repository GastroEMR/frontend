import { describe, it, expect } from 'vitest';
import {
  contrastRatio,
  hexAlpha,
  hexToRgb,
  hsvToRgb,
  normaliseHex,
  readableTextOn,
  rgbToHex,
  rgbToHsv,
} from './color';

describe('normaliseHex', () => {
  it('accepts a value with or without the hash, in either case', () => {
    expect(normaliseHex('#AABBCC')).toBe('#aabbcc');
    expect(normaliseHex('aabbcc')).toBe('#aabbcc');
    expect(normaliseHex('  #AaBbCc  ')).toBe('#aabbcc');
  });

  it('expands the three-digit shorthand', () => {
    expect(normaliseHex('#abc')).toBe('#aabbcc');
    expect(normaliseHex('f00')).toBe('#ff0000');
  });

  it('keeps an alpha pair', () => {
    expect(normaliseHex('#12345678')).toBe('#12345678');
  });

  it('rejects anything that is not a colour', () => {
    expect(normaliseHex('')).toBeNull();
    expect(normaliseHex('#12345')).toBeNull();
    expect(normaliseHex('teal')).toBeNull();
    expect(normaliseHex('#gggggg')).toBeNull();
  });
});

describe('hexToRgb', () => {
  it('reads the three channels', () => {
    expect(hexToRgb('#ff8000')).toEqual({ r: 255, g: 128, b: 0 });
  });

  it('ignores an alpha pair', () => {
    expect(hexToRgb('#ff800080')).toEqual({ r: 255, g: 128, b: 0 });
  });
});

describe('hexAlpha', () => {
  it('treats a six-digit colour as fully opaque', () => {
    expect(hexAlpha('#ff8000')).toBe(1);
  });

  it('reads the alpha pair when there is one', () => {
    expect(hexAlpha('#ff0000ff')).toBe(1);
    expect(hexAlpha('#ff000000')).toBe(0);
  });
});

describe('rgbToHex', () => {
  it('pads single-digit channels', () => {
    expect(rgbToHex({ r: 0, g: 8, b: 16 })).toBe('#000810');
  });

  it('leaves an opaque colour at six digits', () => {
    expect(rgbToHex({ r: 255, g: 0, b: 0 }, 1)).toBe('#ff0000');
  });

  it('appends alpha only when the colour is translucent', () => {
    expect(rgbToHex({ r: 255, g: 0, b: 0 }, 0)).toBe('#ff000000');
  });

  it('clamps channels that fall outside 0-255', () => {
    expect(rgbToHex({ r: -20, g: 300, b: 128 })).toBe('#00ff80');
  });
});

describe('rgbToHsv / hsvToRgb', () => {
  it('round-trips the primaries', () => {
    for (const hex of ['#ff0000', '#00ff00', '#0000ff', '#ffff00', '#00ffff', '#ff00ff']) {
      const rgb = hexToRgb(hex)!;
      expect(rgbToHex(hsvToRgb(rgbToHsv(rgb)))).toBe(hex);
    }
  });

  it('reports the expected hue for each primary', () => {
    expect(rgbToHsv({ r: 255, g: 0, b: 0 }).h).toBe(0);
    expect(rgbToHsv({ r: 0, g: 255, b: 0 }).h).toBe(120);
    expect(rgbToHsv({ r: 0, g: 0, b: 255 }).h).toBe(240);
  });

  it('reports greys as unsaturated', () => {
    expect(rgbToHsv({ r: 128, g: 128, b: 128 }).s).toBe(0);
    // Black has no value, and so no meaningful hue or saturation either.
    expect(rgbToHsv({ r: 0, g: 0, b: 0 })).toEqual({ h: 0, s: 0, v: 0 });
  });

  it('wraps hue rather than failing on out-of-range input', () => {
    expect(hsvToRgb({ h: 360, s: 1, v: 1 })).toEqual(hsvToRgb({ h: 0, s: 1, v: 1 }));
    expect(hsvToRgb({ h: -120, s: 1, v: 1 })).toEqual(hsvToRgb({ h: 240, s: 1, v: 1 }));
  });
});

describe('readableTextOn', () => {
  it('puts black on light colours and white on dark ones', () => {
    expect(readableTextOn('#ffffff')).toBe('#000000');
    expect(readableTextOn('#ffe066')).toBe('#000000');
    expect(readableTextOn('#000000')).toBe('#ffffff');
    expect(readableTextOn('#0f5c24')).toBe('#ffffff');
  });

  it('weights green over blue, rather than averaging the channels', () => {
    // Both average to 85, so a naive mean would give them the same answer.
    // Pure green is light to the eye; pure blue is not.
    expect(readableTextOn('#00ff00')).toBe('#000000');
    expect(readableTextOn('#0000ff')).toBe('#ffffff');
  });
});

describe('contrastRatio', () => {
  it('is 21 for black on white and 1 for a colour against itself', () => {
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 5);
    expect(contrastRatio('#3f62ae', '#3f62ae')).toBeCloseTo(1, 5);
  });

  it('does not depend on which colour is given first', () => {
    expect(contrastRatio('#f5cb47', '#000000')).toBeCloseTo(
      contrastRatio('#000000', '#f5cb47'),
      10,
    );
  });

  it('catches the pair a picker makes easy and a calendar makes unreadable', () => {
    // Yellow background, white text: perfectly pickable, and gone on screen.
    expect(contrastRatio('#f5cb47', '#ffffff')).toBeLessThan(4.5);
    expect(contrastRatio('#f5cb47', '#000000')).toBeGreaterThan(4.5);
  });
});
