import { Box, Typography } from '@mui/material';
import { CustomCheckbox, CustomInput, CustomLabel } from '../../components/common';
import { palette } from '../../theme/palette';
import { SignaturePreview } from './signature-fields';
import type { SignatureDraft } from './signature-draft';

/**
 * The signature under Consents: name, then the signature typed — or the one
 * saved on the profile — and a box to keep this one for next time.
 *
 * Shared by the patient portal and the chart's kiosk mode, so the patient
 * signs the same block either way. The saved-signature options need the
 * patient's portal `profile`; kiosk mode (a patient with no portal) passes none.
 *
 * Controlled by the page, which owns Submit: the block only collects.
 */
export default function PatientInterviewSignatureBlock({
  draft,
  onChange,
  profile,
  errors,
}: {
  draft: SignatureDraft;
  onChange: (next: SignatureDraft) => void;
  /** The portal profile's saved signature: whether one exists, and where to show it. */
  profile?: { hasSavedSignature: boolean; savedSignaturePath: string };
  errors: Partial<Record<'signedName' | 'signature', string>>;
}) {
  const hasSavedSignature = Boolean(profile?.hasSavedSignature);
  const set = (patch: Partial<SignatureDraft>) => onChange({ ...draft, ...patch });

  // Sits inside the Consents card, under its own heading.
  return (
    <Box id="interview-signature" sx={{ display: 'grid', gap: 2, maxWidth: 520 }}>
      <Box>
        <Typography component="h3" sx={{ fontSize: 16, fontWeight: 600, color: palette.text.primary }}>Signature</Typography>
        <Typography sx={{ mt: 0.5, fontSize: 12.5, color: palette.text.secondary, lineHeight: 1.5 }}>
          By signing, you confirm the answers above are true to the best of your knowledge. Once
          submitted, the form is locked — contact the practice if something needs to change.
        </Typography>
      </Box>

      <Box>
        <CustomLabel label="Full Name" isRequired />
        <CustomInput
          name="signed_name"
          value={draft.signedName}
          onChange={(event) => set({ signedName: event.target.value })}
          placeholder="Type your full name"
          mask="name"
          bgWhite
          hasError={!!errors.signedName}
          errorMessage={errors.signedName}
        />
      </Box>

      <Box>
        <CustomLabel label="Signature" isRequired />
        {hasSavedSignature && (
          <Box sx={{ mb: 1.5 }}>
            <CustomCheckbox
              label="Use my saved signature"
              checked={draft.useSaved}
              onChange={(next) => set({ useSaved: next, signature: '', saveForFuture: false })}
            />
          </Box>
        )}
        {draft.useSaved ? (
          <SignaturePreview path={profile?.savedSignaturePath ?? ''} alt="Your saved signature" />
        ) : (
          <CustomInput
            name="signature"
            ariaLabel="Signature"
            value={draft.signature}
            onChange={(event) => set({ signature: event.target.value })}
            placeholder="Type your signature"
            maxLength={100}
            bgWhite
            hasError={!!errors.signature}
            errorMessage={errors.signature}
          />
        )}
      </Box>

      {profile && !draft.useSaved && (
        <CustomCheckbox
          label="Save this signature to my profile for future forms"
          checked={draft.saveForFuture}
          onChange={(next) => set({ saveForFuture: next })}
        />
      )}
    </Box>
  );
}
