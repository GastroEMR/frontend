import { Box, Typography } from '@mui/material';
import { AuthedImage, CustomInput, CustomLabel, SignatureUpload } from '../../components/common';
import { palette } from '../../theme/palette';

const previewSx = {
  display: 'block',
  // Height-led, so a signature cropped to its ink reads at one size everywhere.
  height: 96,
  maxWidth: '100%',
  objectFit: 'contain',
  p: 1,
  borderRadius: '8px',
  border: `1px solid ${palette.neutral['20']}`,
  backgroundColor: palette.solid.white,
};

/** A signature image, drawn or stored, at the size the pad draws. */
export function SignaturePreview({ src, alt, path, version }: { src?: string; alt: string; path?: string; version?: string | null }) {
  if (!path) return <Box component="img" src={src} alt={alt} sx={previewSx} />;
  return (
    <AuthedImage
      path={path}
      version={version}
      alt={alt}
      sx={previewSx}
      fallback={<Typography sx={{ fontSize: 13, color: palette.text.secondary }}>Signature image unavailable.</Typography>}
    />
  );
}

/**
 * Name + signature: the two things a signature is, shared by the portal's
 * block and the chart drawer. The signature is the practice's own
 * `SignatureUpload` (upload a scan or draw), holding a `blob:` preview until
 * save — `readPendingImage` turns it into the bytes the API takes. `children`
 * slots between the name and the panel for whatever the host adds (the
 * portal's "use my saved signature"); `signature === 'saved'` means one
 * already on file is being used, and the panel is not shown.
 */
export function SignatureFields({
  signedName,
  signature,
  onNameChange,
  onSignatureChange,
  errors = {},
  required = true,
  children,
}: {
  signedName: string;
  signature: string;
  onNameChange: (name: string) => void;
  onSignatureChange: (url: string) => void;
  errors?: Partial<Record<'signedName' | 'signature', string>>;
  required?: boolean;
  children?: React.ReactNode;
}) {
  return (
    <>
      <Box sx={{ maxWidth: 480 }}>
        <CustomLabel label="Full Name" isRequired={required} />
        <CustomInput
          name="signed_name"
          value={signedName}
          onChange={(event) => onNameChange(event.target.value)}
          placeholder="Type your full name"
          mask="name"
          bgWhite
          errorMessage={errors.signedName}
        />
      </Box>
      <Box>
        <CustomLabel label="Signature" isRequired={required} />
        {children}
        {signature !== 'saved' && (
          <SignatureUpload
            value={signature}
            onChange={onSignatureChange}
            emptyLabel="Upload a picture of your signature, or draw it below"
            imageAlt="Your signature"
          />
        )}
        {errors.signature && (
          <Typography role="alert" sx={{ mt: 0.5, fontSize: 12, color: palette.negative.main }}>
            {errors.signature}
          </Typography>
        )}
      </Box>
    </>
  );
}
