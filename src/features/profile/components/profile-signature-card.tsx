import { Box, Typography } from '@mui/material';
import DrawOutlinedIcon from '@mui/icons-material/DrawOutlined';
import { AuthedImage, MaterialSymbol } from '../../../components/common';
import { palette } from '../../../theme/palette';
import ProfileSection from './profile-section';

export interface ProfileSignatureCardProps {
  /** The stored URL. Empty means nothing has been captured yet. */
  signatureUrl?: string;
  /** The API route that streams it — the bucket is private. */
  path: string;
  /** Printed under the rule, the way a signed document sets a name. */
  name: string;
  /** Credentials after the name — MD, DO, NP. Optional. */
  credentials?: string;
}

/**
 * The provider's signature, shown as a signature block rather than a thumbnail —
 * what matters is whether it reads correctly over a rule with the name under it.
 */
export default function ProfileSignatureCard({
  signatureUrl,
  path,
  name,
  credentials,
}: ProfileSignatureCardProps) {
  return (
    <ProfileSection title="Signature" icon={DrawOutlinedIcon}>
      {signatureUrl ? (
        <Box
          sx={{
            maxWidth: 420,
            /* White, because paper is the ground this is printed on — a
               signature checked against the app's grey is not the signature
               anybody will receive. */
            backgroundColor: palette.background.default,
            border: `1px solid ${palette.neutral['10']}`,
            borderRadius: '10px',
            px: 3,
            pt: 2.5,
            pb: 2,
          }}
        >
          <AuthedImage
            path={path}
            version={signatureUrl}
            alt={`${name} signature`}
            sx={{
              display: 'block',
              height: 72,
              maxWidth: '100%',
              // Sat on the rule rather than centred in a box, so the baseline of
              // the mark meets the line the way a written one does.
              objectFit: 'contain',
              objectPosition: 'left bottom',
              mb: 0.5,
            }}
          />

          <Box sx={{ borderTop: `1px solid ${palette.neutral['40']}`, pt: 0.75 }}>
            <Typography sx={{ fontSize: 14, fontWeight: 600, color: palette.text.primary }}>
              {name}
              {credentials ? `, ${credentials}` : ''}
            </Typography>
            <Typography sx={{ fontSize: 12, color: palette.text.secondary }}>
              Signature on file
            </Typography>
          </Box>
        </Box>
      ) : (
        /* Dashed rather than solid: this is an empty slot waiting to be filled,
           not a card that failed to load. */
        <Box
          sx={{
            maxWidth: 420,
            display: 'flex',
            alignItems: 'center',
            gap: 1.5,
            px: 3,
            py: 3,
            borderRadius: '10px',
            border: `1px dashed ${palette.neutral['20']}`,
            color: palette.text.secondary,
          }}
        >
          <MaterialSymbol name="upload" size={22} />
          <Box>
            <Typography sx={{ fontSize: 14, color: palette.text.primary }}>
              No signature captured
            </Typography>
            <Typography sx={{ fontSize: 12, color: palette.text.secondary }}>
              Add one from Edit Profile — draw it or upload an image.
            </Typography>
          </Box>
        </Box>
      )}
    </ProfileSection>
  );
}
