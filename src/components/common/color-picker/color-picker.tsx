import { useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import { Box, Typography } from '@mui/material';
import {
  hexAlpha,
  hexToRgb,
  hsvToRgb,
  normaliseHex,
  rgbToHex,
  rgbToHsv,
  type Hsv,
} from '../../../lib/color';
import { palette } from '../../../theme/palette';
import ColorSwatchGrid from './color-swatch-grid';

export interface ColorPickerProps {
  /** `#rrggbb`, or `#rrggbbaa` when `allowAlpha`. */
  value: string;
  onChange: (hex: string) => void;
  /**
   * Offer the transparency slider. Off by default: a translucent colour
   * composites over whatever sits behind it, so a status chip picked at 40%
   * looks like a different colour on every background it lands on.
   */
  allowAlpha?: boolean;
}

const clamp01 = (value: number) => Math.min(Math.max(value, 0), 1);

/** The colour a fresh picker falls back to if handed something unparseable. */
const FALLBACK = '#f28b82';

/** Where a pointer landed inside an element, as a 0–1 fraction of each axis. */
function positionWithin(event: ReactPointerEvent<HTMLElement>) {
  const rect = event.currentTarget.getBoundingClientRect();
  return {
    x: clamp01((event.clientX - rect.left) / rect.width),
    y: clamp01((event.clientY - rect.top) / rect.height),
  };
}

/** The draggable knob shared by the saturation area and both sliders. */
function Knob({ x, y, size = 14 }: { x: number; y: number; size?: number }) {
  return (
    <Box
      sx={{
        position: 'absolute',
        left: `${x * 100}%`,
        top: `${y * 100}%`,
        width: size,
        height: size,
        transform: 'translate(-50%, -50%)',
        borderRadius: '50%',
        border: '2px solid #fff',
        // A dark outline as well as the white ring, so the knob stays visible on
        // white *and* on black — the two places it is hardest to see.
        boxShadow: '0 0 0 1px rgba(0,0,0,0.35), 0 1px 3px rgba(0,0,0,0.3)',
        pointerEvents: 'none',
      }}
    />
  );
}

/**
 * Colour picker: a grid of ready-made colours, and a full custom picker beneath.
 *
 * The grid covers the everyday case in one click; the custom area is there for
 * the practice that has a brand colour and wants exactly that. Both write the
 * same hex string, so a consumer never has to care which was used.
 *
 * **Seeded once.** Hue survives in local state that the hex string cannot carry:
 * at zero saturation or zero value, every hue collapses to the same colour, so
 * dragging into black and back out would otherwise snap to red. That means
 * `value` is read at mount and not watched afterwards — give the picker a `key`
 * that changes with the record being edited, as every call site here does.
 */
export default function ColorPicker({ value, onChange, allowAlpha = false }: ColorPickerProps) {
  const seed = hexToRgb(value) ?? hexToRgb(FALLBACK)!;

  const [hsv, setHsv] = useState<Hsv>(() => rgbToHsv(seed));
  const [alpha, setAlpha] = useState(() => hexAlpha(value));
  /* What the hex field currently reads. Held apart from `hsv` so a half-typed
   * "#1a2" is not thrown away or treated as a colour mid-keystroke. */
  const [hexDraft, setHexDraft] = useState(() => normaliseHex(value) ?? FALLBACK);

  /** The single write path: every control lands here, so none can drift. */
  const commit = (nextHsv: Hsv, nextAlpha: number) => {
    const hex = rgbToHex(hsvToRgb(nextHsv), nextAlpha);
    setHsv(nextHsv);
    setAlpha(nextAlpha);
    setHexDraft(hex);
    onChange(hex);
  };

  const pickHex = (hex: string) => {
    const rgb = hexToRgb(hex);
    if (!rgb) return;
    commit(rgbToHsv(rgb), hexAlpha(hex));
  };

  /** The current colour at full value and saturation — the backdrop of the SV area. */
  const hueHex = rgbToHex(hsvToRgb({ h: hsv.h, s: 1, v: 1 }));
  const currentHex = rgbToHex(hsvToRgb(hsv), alpha);
  const opaqueHex = rgbToHex(hsvToRgb(hsv));

  /*
   * Drag handling is the same three lines everywhere: capture the pointer so the
   * gesture survives leaving the element, then translate the position. Without
   * the capture, dragging off the edge of the saturation square — which is
   * exactly how you reach pure white — drops the drag.
   */
  const dragProps = (onMove: (event: ReactPointerEvent<HTMLElement>) => void) => ({
    onPointerDown: (event: ReactPointerEvent<HTMLElement>) => {
      event.currentTarget.setPointerCapture(event.pointerId);
      onMove(event);
    },
    onPointerMove: (event: ReactPointerEvent<HTMLElement>) => {
      // `buttons` rather than a piece of state: it is already the answer to "is
      // this a drag or just the pointer passing over".
      if (event.buttons === 1) onMove(event);
    },
    style: { touchAction: 'none' as const },
  });

  return (
    <Box
      sx={{
        p: 1.5,
        borderRadius: '10px',
        border: `1px solid ${palette.neutral['10']}`,
        backgroundColor: palette.neutral['05'],
      }}
    >
      <Typography sx={{ mb: 1, fontSize: 13, fontWeight: 500, color: palette.text.primary }}>
        Basic Colours
      </Typography>

      <ColorSwatchGrid value={opaqueHex} onChange={pickHex} />

      <Typography sx={{ mt: 2, mb: 1, fontSize: 13, fontWeight: 500, color: palette.text.primary }}>
        Custom Colour
      </Typography>

      {/* Saturation across, value down — the standard arrangement, layered as
          white-to-hue under black-to-transparent. */}
      <Box
        {...dragProps((event) => {
          const { x, y } = positionWithin(event);
          commit({ h: hsv.h, s: x, v: 1 - y }, alpha);
        })}
        role="application"
        aria-label="Saturation and brightness"
        sx={{
          position: 'relative',
          height: 150,
          borderRadius: '8px',
          cursor: 'crosshair',
          backgroundColor: hueHex,
          backgroundImage:
            'linear-gradient(to top, #000, rgba(0,0,0,0)), linear-gradient(to right, #fff, rgba(255,255,255,0))',
          border: `1px solid ${palette.neutral['10']}`,
        }}
      >
        <Knob x={hsv.s} y={1 - hsv.v} />
      </Box>

      <Box
        {...dragProps((event) => commit({ ...hsv, h: positionWithin(event).x * 360 }, alpha))}
        role="slider"
        aria-label="Hue"
        aria-valuemin={0}
        aria-valuemax={360}
        aria-valuenow={Math.round(hsv.h)}
        tabIndex={0}
        onKeyDown={(event) => {
          if (event.key === 'ArrowLeft') commit({ ...hsv, h: (hsv.h + 359) % 360 }, alpha);
          if (event.key === 'ArrowRight') commit({ ...hsv, h: (hsv.h + 1) % 360 }, alpha);
        }}
        sx={{
          position: 'relative',
          height: 14,
          mt: 1.5,
          borderRadius: '999px',
          cursor: 'ew-resize',
          backgroundImage:
            'linear-gradient(to right, #f00, #ff0 17%, #0f0 33%, #0ff 50%, #00f 67%, #f0f 83%, #f00)',
          border: `1px solid ${palette.neutral['10']}`,
        }}
      >
        <Knob x={hsv.h / 360} y={0.5} />
      </Box>

      {allowAlpha && (
        <Box
          {...dragProps((event) => commit(hsv, positionWithin(event).x))}
          role="slider"
          aria-label="Transparency"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(alpha * 100)}
          tabIndex={0}
          sx={{
            position: 'relative',
            height: 14,
            mt: 1.5,
            borderRadius: '999px',
            cursor: 'ew-resize',
            border: `1px solid ${palette.neutral['10']}`,
            // Checkerboard under the gradient, so "transparent" is visibly
            // transparent rather than just white.
            backgroundImage: `linear-gradient(to right, transparent, ${opaqueHex}),
              linear-gradient(45deg, ${palette.neutral['20']} 25%, transparent 25%, transparent 75%, ${palette.neutral['20']} 75%),
              linear-gradient(45deg, ${palette.neutral['20']} 25%, transparent 25%, transparent 75%, ${palette.neutral['20']} 75%)`,
            backgroundSize: '100% 100%, 8px 8px, 8px 8px',
            backgroundPosition: '0 0, 0 0, 4px 4px',
          }}
        >
          <Knob x={alpha} y={0.5} />
        </Box>
      )}

      {/* Preview and hex, side by side: the swatch says what you have, the field
          lets you paste what you want. */}
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mt: 1.5 }}>
        <Box
          sx={{
            width: 36,
            height: 36,
            flexShrink: 0,
            borderRadius: '6px',
            backgroundColor: currentHex,
            border: `1px solid ${palette.neutral['10']}`,
          }}
        />
        <Box
          component="input"
          value={hexDraft}
          spellCheck={false}
          aria-label="Hex colour"
          onChange={(event) => {
            const next = event.target.value;
            setHexDraft(next);
            // Applied only once it parses, so the field stays typeable — a
            // half-entered "#1a2" is not yet a colour, it is a colour in progress.
            const parsed = normaliseHex(next);
            if (parsed) pickHex(parsed);
          }}
          // Snaps back to the live colour if the user leaves it unparseable,
          // rather than sitting there showing something that is not applied.
          onBlur={() => setHexDraft(currentHex)}
          sx={{
            flex: 1,
            minWidth: 0,
            height: 36,
            px: 1.25,
            fontSize: 14,
            fontFamily: 'monospace',
            color: palette.text.primary,
            borderRadius: '6px',
            border: `1px solid ${palette.neutral['10']}`,
            backgroundColor: palette.background.default,
            outline: 'none',
            '&:focus': { borderColor: palette.primary.main },
          }}
        />
      </Box>
    </Box>
  );
}
