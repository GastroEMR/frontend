import { useRef, type ClipboardEvent, type FormEvent, type KeyboardEvent } from 'react';
import { Box, Typography } from '@mui/material';
import CustomButton from '../../../components/common/custom-buttons/custom-buttons';
import { palette } from '../../../theme/palette';
import { OTP_LENGTH } from '../constants/auth-constants';
import { digitsFrom, typedDigit, withDigit } from './otp-digits';

interface OtpFormProps {
  /** Current code, up to `OTP_LENGTH` digits. Owned by the page. */
  value: string;
  onChange: (value: string) => void;
  onVerify: () => void;
  /** Asks for a fresh code. */
  onResend: () => void;
  /** Seconds before another code may be requested; 0 enables the link. */
  resendSecondsLeft: number;
  isResending: boolean;
  /** Marks the boxes invalid after a rejected code. */
  hasError?: boolean;
  isSubmitting: boolean;
}

/**
 * Presentational code entry: one box per digit, with auto-advance,
 * backspace-to-previous and paste.
 *
 * Separate boxes rather than one input because the code is read off an email
 * and transcribed, and the split gives the eye a place to lose count and find
 * it again. The cost is the keyboard handling below — a single field would get
 * all of it from the browser.
 */
export default function OtpForm({
  value,
  onChange,
  onVerify,
  onResend,
  resendSecondsLeft,
  isResending,
  hasError = false,
  isSubmitting,
}: OtpFormProps) {
  const inputsRef = useRef<Array<HTMLInputElement | null>>([]);
  const digits = Array.from({ length: OTP_LENGTH }, (_, index) => value[index] ?? '');

  const handleChange = (index: number, raw: string) => {
    const digit = typedDigit(raw);
    onChange(withDigit(value, index, digit));
    // Only a real digit advances — a rejected keystroke leaves focus put.
    if (digit && index < OTP_LENGTH - 1) inputsRef.current[index + 1]?.focus();
  };

  const handleKeyDown = (index: number, event: KeyboardEvent<HTMLInputElement>) => {
    // Backspace in an empty box steps back, which is what "delete the last
    // thing I typed" means once focus has already advanced past it.
    if (event.key === 'Backspace' && !digits[index] && index > 0) {
      inputsRef.current[index - 1]?.focus();
    }
    if (event.key === 'ArrowLeft' && index > 0) inputsRef.current[index - 1]?.focus();
    if (event.key === 'ArrowRight' && index < OTP_LENGTH - 1) {
      inputsRef.current[index + 1]?.focus();
    }
  };

  // Pasting the whole code is how most people will enter it — copied straight
  // out of the mail, often with a space or a stray character attached.
  const handlePaste = (event: ClipboardEvent<HTMLInputElement>) => {
    event.preventDefault();
    const pasted = digitsFrom(event.clipboardData.getData('text'));
    if (!pasted) return;
    onChange(pasted);
    inputsRef.current[Math.min(pasted.length, OTP_LENGTH - 1)]?.focus();
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    onVerify();
  };

  return (
    <Box
      component="form"
      onSubmit={handleSubmit}
      noValidate
      sx={{ display: 'flex', flexDirection: 'column' }}
    >
      {/* Spread across the column so the row spans the same width as the
          full-width Verify button; `gap` stays the minimum on a phone. */}
      <Box
        sx={{ display: 'flex', justifyContent: 'space-between', gap: { xs: 1, sm: 1.5 }, mb: 1.5 }}
      >
        {digits.map((digit, index) => (
          <Box
            key={index}
            component="input"
            inputMode="numeric"
            autoComplete={index === 0 ? 'one-time-code' : 'off'}
            aria-label={`Digit ${index + 1}`}
            maxLength={1}
            aria-invalid={hasError || undefined}
            value={digit}
            ref={(element: HTMLInputElement | null) => {
              inputsRef.current[index] = element;
            }}
            onChange={(event: React.ChangeEvent<HTMLInputElement>) =>
              handleChange(index, event.target.value)
            }
            onKeyDown={(event: KeyboardEvent<HTMLInputElement>) => handleKeyDown(index, event)}
            onPaste={handlePaste}
            sx={{
              // Share the row rather than take a fixed 56px each: six fixed
              // boxes plus gaps overflow a 320px screen, and this form is one
              // of the few a user will meet on a phone.
              flex: 1,
              minWidth: 0,
              maxWidth: 60,
              aspectRatio: '1',
              textAlign: 'center',
              fontFamily: 'inherit',
              fontSize: '24px',
              fontWeight: 600,
              color: palette.text.primary,
              background: digit ? palette.primary['00'] : palette.solid.white,
              border: `1px solid ${hasError ? palette.negative['50'] : digit ? palette.primary['30'] : palette.neutral['10']}`,
              borderRadius: '8px',
              outline: 'none',
              '&:focus': {
                borderColor: palette.primary.main,
                boxShadow: `0 0 0 3px ${palette.primary['00']}`,
              },
            }}
          />
        ))}
      </Box>

      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexWrap: 'wrap',
          gap: 0.75,
          mb: 3,
          fontSize: '14px',
          color: palette.text.secondary,
        }}
      >
        <span>Didn&apos;t get the code?</span>
        <Typography
          component="button"
          type="button"
          onClick={onResend}
          disabled={resendSecondsLeft > 0 || isResending}
          sx={{
            background: 'none',
            border: 'none',
            p: 0,
            fontFamily: 'inherit',
            fontSize: '14px',
            fontWeight: 600,
            cursor: 'pointer',
            color: palette.primary.main,
            textDecoration: 'underline',
            textUnderlineOffset: '2px',
            '&:disabled': {
              cursor: 'default',
              color: palette.text.secondary,
              textDecoration: 'none',
            },
          }}
        >
          {isResending
            ? 'Sending…'
            : resendSecondsLeft > 0
              ? `Resend code in ${resendSecondsLeft}s`
              : 'Resend code'}
        </Typography>
      </Box>

      <CustomButton
        type="submit"
        variant="primary"
        fullWidth
        loading={isSubmitting}
        // A short code cannot be right, and submitting it spends one of the
        // five guesses the code gets before it dies.
        disabled={value.length < OTP_LENGTH}
      >
        Verify
      </CustomButton>
    </Box>
  );
}
