import { useEffect, useState } from 'react';
import { Box, Divider, Typography } from '@mui/material';
import MailOutlineIcon from '@mui/icons-material/MailOutline';
import CustomButton from '../../../components/common/custom-buttons/custom-buttons';
import { palette } from '../../../theme/palette';
import { RESEND_SECONDS } from '../constants/auth-constants';

interface CheckEmailPanelProps {
  onBackToLogin: () => void;
  onResend: () => void;
}

/**
 * Shown after a reset link has been requested.
 *
 * Deliberately does not repeat the address back: the endpoint answers
 * identically whether or not it is registered, and echoing it here would give
 * that away.
 */
export default function CheckEmailPanel({ onBackToLogin, onResend }: CheckEmailPanelProps) {
  const [secondsLeft, setSecondsLeft] = useState(RESEND_SECONDS);

  useEffect(() => {
    if (secondsLeft === 0) return;
    const timer = setTimeout(() => setSecondsLeft((current) => current - 1), 1000);
    return () => clearTimeout(timer);
  }, [secondsLeft]);

  const handleResend = () => {
    onResend();
    setSecondsLeft(RESEND_SECONDS);
  };

  return (
    <Box sx={{ textAlign: 'center' }}>
      <Box
        sx={{
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          width: 48,
          height: 48,
          mb: 2,
          borderRadius: '50%',
          backgroundColor: palette.primary['00'],
          color: palette.primary.main,
        }}
      >
        <MailOutlineIcon sx={{ fontSize: 24 }} />
      </Box>

      <Typography
        component="h1"
        sx={{ fontSize: '24px', fontWeight: 700, lineHeight: 1.3, color: palette.text.primary }}
      >
        Check your email
      </Typography>

      <Typography
        sx={{
          mt: 1,
          mb: 3,
          fontSize: '14px',
          lineHeight: 1.6,
          color: palette.text.secondary,
        }}
      >
        We&apos;ve sent a secure password reset link to your registered email. The link expires in
        30 minutes.
      </Typography>

      <CustomButton variant="primary" fullWidth onClick={onBackToLogin}>
        Back to Login
      </CustomButton>

      <Box sx={{ mt: 1.5 }}>
        {/* Held shut for the countdown: the first mail is usually still in
            flight, and a second one only makes it ambiguous which link works. */}
        <CustomButton
          variant="outline"
          fullWidth
          disabled={secondsLeft > 0}
          onClick={handleResend}
        >
          Resend Email
        </CustomButton>
      </Box>

      <Divider sx={{ mt: 3 }} />

      {secondsLeft > 0 && (
        <Typography sx={{ mt: 2, fontSize: '13px', color: palette.text.secondary }}>
          You can resend in {secondsLeft}s.
        </Typography>
      )}
    </Box>
  );
}
