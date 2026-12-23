import { useCallback, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import { Box, Typography } from '@mui/material';
import { CustomButton } from '../custom-buttons';
import { palette } from '../../../theme/palette';
import { inkBounds } from './ink-bounds';

export interface SignaturePadProps {
  /** Called with the drawn signature as a PNG. Cancels if nothing was drawn. */
  onDone: (png: Blob) => void;
  /** Omit for a pad with nowhere to go back to (the patient-facing kiosk): no Cancel button. */
  onCancel?: () => void;
  /** Drawing-area height in px — a tablet signature wants more room than a drawer's. */
  height?: number;
  /** True while the PNG is on its way to the bucket — locks the pad. */
  isSaving?: boolean;
  /**
   * Why the last attempt failed, if it did.
   *
   * The pad replaces the panel that would otherwise carry this, so without it
   * a rejected upload leaves the drawing on screen and says nothing — which
   * reads as "Use signature did nothing" and ends with a provider saved
   * without one.
   */
  error?: string;
}

/** The drawn line, in CSS pixels. Thick enough to survive being printed small. */
const STROKE_WIDTH = 2.5;

/** Height of the drawing area. Width is whatever the drawer gives it. */
const PAD_HEIGHT = 160;

/**
 * Paints the paper. White rather than transparent: this is printed onto paper
 * and shown on white cards, and a transparent PNG turns into a black smear on
 * either.
 */
function paintWhite(context: CanvasRenderingContext2D, width: number, height: number) {
  context.fillStyle = '#FFFFFF';
  context.fillRect(0, 0, width, height);
}

/**
 * Draw-your-signature panel: a white canvas, a pen, and Clear / Use.
 *
 * Pointer events rather than mouse + touch pairs — one set of handlers covers a
 * mouse, a finger and a stylus, which is the whole point of them here. The
 * canvas is captured on pointer-down, so a stroke that leaves the box mid-flick
 * still finishes on the paper instead of stopping at the edge.
 *
 * The canvas is sized in device pixels and scaled back down in CSS: drawn at
 * CSS size on a 2x screen a signature comes out visibly soft, which is exactly
 * the thing somebody notices on a printed letter.
 */
export default function SignaturePad({
  onDone,
  onCancel,
  isSaving = false,
  error = '',
  height = PAD_HEIGHT,
}: SignaturePadProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const layoutWatch = useRef<ResizeObserver | null>(null);
  const drawing = useRef(false);
  const [hasInk, setHasInk] = useState(false);

  /**
   * Prepares the backing store, once, at the size the element ended up.
   * Stable on purpose: a new ref callback each render re-runs this, and
   * resizing a canvas wipes it — any parent re-render (a poll, a keystroke)
   * would erase a half-drawn signature.
   */
  const attach = useCallback((canvas: HTMLCanvasElement | null) => {
    canvasRef.current = canvas;
    layoutWatch.current?.disconnect();
    layoutWatch.current = null;
    if (!canvas) return;

    const init = (width: number) => {
      const ratio = window.devicePixelRatio || 1;
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);

      const context = canvas.getContext('2d');
      if (!context) return;
      context.scale(ratio, ratio);
      paintWhite(context, width, height);
      context.lineWidth = STROKE_WIDTH;
      context.lineCap = 'round';
      context.lineJoin = 'round';
      context.strokeStyle = palette.text.primary;
    };

    const { width } = canvas.getBoundingClientRect();
    if (width > 0) {
      init(width);
      return;
    }
    // Mounted inside a hidden pane (a step not yet reached): no width to size
    // the backing store from. Initialise the first time it is laid out, then
    // stop watching — a later resize must not wipe a drawing.
    layoutWatch.current = new ResizeObserver(() => {
      const laidOut = canvas.getBoundingClientRect().width;
      if (laidOut > 0) {
        init(laidOut);
        layoutWatch.current?.disconnect();
        layoutWatch.current = null;
      }
    });
    layoutWatch.current.observe(canvas);
  }, [height]);

  const pointAt = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    return { x: event.clientX - box.left, y: event.clientY - box.top };
  };

  const start = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    if (isSaving) return;
    const context = canvasRef.current?.getContext('2d');
    if (!context) return;

    // Keeps the stroke coming to this canvas even when the pointer leaves it.
    event.currentTarget.setPointerCapture(event.pointerId);
    drawing.current = true;

    const { x, y } = pointAt(event);
    context.beginPath();
    context.moveTo(x, y);
    /* A dot, so a tap leaves a mark. Without it a full stop or the dot of an
       "i" draws nothing at all. */
    context.lineTo(x, y);
    context.stroke();
    setHasInk(true);
  };

  const move = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!drawing.current) return;
    const context = canvasRef.current?.getContext('2d');
    if (!context) return;

    const { x, y } = pointAt(event);
    context.lineTo(x, y);
    context.stroke();
  };

  const stop = () => {
    drawing.current = false;
  };

  const clear = () => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext('2d');
    if (!canvas || !context) return;

    paintWhite(context, canvas.width / (window.devicePixelRatio || 1), height);
    setHasInk(false);
  };

  const use = () => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext('2d');
    if (!canvas || !context) return;
    // Hand back only the signed part: the whole strip is mostly blank, and every preview shrank the ink to fit it.
    const box = inkBounds(context.getImageData(0, 0, canvas.width, canvas.height).data, canvas.width, canvas.height, Math.round(8 * (window.devicePixelRatio || 1)));
    let out = canvas;
    if (box) {
      out = document.createElement('canvas');
      out.width = box.width;
      out.height = box.height;
      out.getContext('2d')?.drawImage(canvas, box.x, box.y, box.width, box.height, 0, 0, box.width, box.height);
    }
    out.toBlob((blob) => {
      if (blob) onDone(blob);
    }, 'image/png');
  };

  return (
    <Box>
      <Box
        component="canvas"
        ref={attach}
        onPointerDown={start}
        onPointerMove={move}
        onPointerUp={stop}
        onPointerCancel={stop}
        aria-label="Signature drawing area"
        sx={{
          display: 'block',
          width: '100%',
          height,
          borderRadius: '8px',
          border: `1px solid ${error ? palette.negative.main : palette.neutral['20']}`,
          backgroundColor: palette.solid.white,
          cursor: isSaving ? 'progress' : 'crosshair',
          // Without this a finger drag scrolls the drawer instead of drawing.
          touchAction: 'none',
        }}
      />

      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mt: 1 }}>
        <CustomButton
          variant="outline"
          size="sm"
          onClick={clear}
          disabled={!hasInk || isSaving}
        >
          Clear
        </CustomButton>
        <CustomButton size="sm" onClick={use} disabled={!hasInk} loading={isSaving}>
          Use signature
        </CustomButton>
        {onCancel && (
          <CustomButton variant="text" size="sm" onClick={onCancel} disabled={isSaving}>
            Cancel
          </CustomButton>
        )}

        <Typography
          role={error ? 'alert' : undefined}
          sx={{ fontSize: 12, color: error ? palette.negative.main : palette.text.secondary }}
        >
          {error || 'Sign with a mouse, finger or stylus.'}
        </Typography>
      </Box>
    </Box>
  );
}
