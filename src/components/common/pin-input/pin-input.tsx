import { useRef, useState, type ClipboardEvent, type KeyboardEvent } from 'react';
import { Box, IconButton, Typography } from '@mui/material';
import MaterialSymbol from '../material-symbol/material-symbol';
import { palette } from '../../../theme/palette';
import { pinBox, pinDigitsFrom, typedPinDigit, withPinDigit } from './pin-digits';

export interface PinInputProps {
  value: string;
  onChange: (value: string) => void;
  /** Number of boxes. */
  length?: number;
  /** Shown under the boxes, which also turn red. */
  errorMessage?: string;
  /** Names the field for screen readers: "Kiosk PIN digit 1". */
  ariaLabel?: string;
  autoFocus?: boolean;
  onBlur?: () => void;
  /** An eye button that shows the digits — for whoever is setting the PIN. */
  revealable?: boolean;
  /** A PIN already on file, drawn one character per box while nothing is typed — dots until revealed. */
  placeholder?: string;
  /** Told when the eye button is toggled, e.g. to fetch the PIN behind `placeholder`. */
  onRevealChange?: (shown: boolean) => void;
}

/**
 * A PIN as one masked box per digit: typing advances, Backspace in an empty
 * box steps back, arrows move, and a pasted PIN fills every box.
 */
export default function PinInput({
  value, onChange, length = 4, errorMessage, ariaLabel = 'PIN', autoFocus, onBlur, revealable = false, placeholder, onRevealChange,
}: PinInputProps) {
  const [shown, setShown] = useState(false);
  const inputsRef = useRef<Array<HTMLInputElement | null>>([]);
  const digits = Array.from({ length }, (_, index) => pinBox(value, index));
  const focus = (index: number) => inputsRef.current[index]?.focus();

  const handleChange = (index: number, raw: string) => {
    const digit = typedPinDigit(raw);
    onChange(withPinDigit(value, index, digit, length));
    if (digit && index < length - 1) focus(index + 1);
  };

  const handleKeyDown = (index: number, event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Backspace' && !digits[index] && index > 0) focus(index - 1);
    if (event.key === 'ArrowLeft' && index > 0) focus(index - 1);
    if (event.key === 'ArrowRight' && index < length - 1) focus(index + 1);
  };

  const handlePaste = (event: ClipboardEvent<HTMLInputElement>) => {
    event.preventDefault();
    const pasted = pinDigitsFrom(event.clipboardData.getData('text'), length);
    if (!pasted) return;
    onChange(pasted);
    focus(Math.min(pasted.length, length - 1));
  };

  return (
    <Box>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
        {digits.map((digit, index) => (
          <Box
            key={index}
            component="input"
            type={shown ? 'text' : 'password'}
            inputMode="numeric"
            autoComplete="off"
            autoFocus={autoFocus && index === 0}
            aria-label={`${ariaLabel} digit ${index + 1}`}
            aria-invalid={Boolean(errorMessage)}
            maxLength={2}
            value={digit}
            placeholder={value || !placeholder ? undefined : (shown && placeholder[index]) || '•'}
            ref={(element: HTMLInputElement | null) => {
              inputsRef.current[index] = element;
            }}
            onChange={(event: React.ChangeEvent<HTMLInputElement>) => handleChange(index, event.target.value)}
            onKeyDown={(event: KeyboardEvent<HTMLInputElement>) => handleKeyDown(index, event)}
            onPaste={handlePaste}
            onBlur={onBlur}
            // The caret always sits after the digit, so typing replaces it rather than landing in front.
            onSelect={(event: React.SyntheticEvent<HTMLInputElement>) => {
              const input = event.currentTarget;
              const end = input.value.length;
              if (input.selectionStart !== end || input.selectionEnd !== end) input.setSelectionRange(end, end);
            }}
            sx={{
              width: 52,
              height: 52,
              minWidth: 0,
              textAlign: 'center',
              fontFamily: 'inherit',
              fontSize: '22px',
              fontWeight: 600,
              color: palette.text.primary,
              background: palette.solid.white,
              border: `1px solid ${errorMessage ? palette.negative.main : palette.neutral['10']}`,
              borderRadius: '8px',
              outline: 'none',
              '&::placeholder': { color: palette.text.primary, opacity: 1 },
              '&:focus': {
                borderColor: errorMessage ? palette.negative.main : palette.primary.main,
                boxShadow: `0 0 0 3px ${palette.primary['00']}`,
              },
            }}
          />
        ))}
        {revealable && (
          <IconButton
            aria-label={shown ? `Hide ${ariaLabel}` : `Show ${ariaLabel}`}
            onClick={() => {
              setShown(!shown);
              onRevealChange?.(!shown);
            }}
            size="small"
            sx={{ color: palette.text.secondary }}
          >
            <MaterialSymbol name={shown ? 'visibility_off' : 'visibility'} size={20} />
          </IconButton>
        )}
      </Box>
      {errorMessage && (
        <Typography role="alert" sx={{ mt: 0.75, fontSize: 12, color: palette.negative.main }}>
          {errorMessage}
        </Typography>
      )}
    </Box>
  );
}
