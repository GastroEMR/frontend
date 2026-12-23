import { useState } from 'react';
import { Box, Typography } from '@mui/material';
import {
  ConsentSigner, CustomButton, CustomCheckbox, CustomInput, initialSigner, signedByLabel, signerReady, type Signer,
} from '../../../components/common';
import { palette } from '../../../theme/palette';
import { helperSx } from './styles';

/** What was filed: the typed name or initials — the only signature method — and who typed it. */
export type PatientMark = { kind: 'typed'; name: string; signer: Signer };

// Same wording as the check-in's `ESIGN_NOTICE` (backend scheduling/checkin_documents.py).
const ESIGN_NOTICE = 'By checking the box below, you agree to use electronic signatures, which have the same legal validity as handwritten signatures under the Electronic Signatures in Global and National Commerce Act (ESIGN Act).';

/**
 * The patient's pad: for a patient under 18, who signs (Patient / Representative / Guardian, a relationship picked
 * first for the last two); an adult signs as the patient with no choice shown. Then
 * their full name or initials typed, then the e-signature agreement ticked (CMS accepts a typed signature with that
 * agreement). All done hands back the mark; Clear Signature starts over.
 */
export default function PatientSignaturePad({ value, onChange, disabled, patientIsMinor = false }: {
  value: PatientMark | null; onChange: (next: PatientMark | null) => void; disabled?: boolean; patientIsMinor?: boolean;
}) {
  const [typed, setTyped] = useState('');
  const [signer, setSigner] = useState<Signer>(() => initialSigner(patientIsMinor));
  const name = typed.trim();
  const ready = Boolean(name) && signerReady(signer);

  if (value) {
    return (
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, flexWrap: 'wrap' }}>
        <Box>
          <Typography sx={{ fontSize: 20, fontStyle: 'italic', color: palette.text.primary }}>{value.name}</Typography>
          <Typography sx={helperSx}>{signedByLabel(value.signer.type, value.signer.relationship)}</Typography>
        </Box>
        <CustomButton variant="outline" size="sm" disabled={disabled} onClick={() => { setTyped(''); onChange(null); }}>
          Clear Signature
        </CustomButton>
      </Box>
    );
  }

  return (
    // Signature-sized, not card-sized: level with the provider's name-and-Sign row below it.
    <Box sx={{ maxWidth: 640, display: 'flex', flexDirection: 'column', gap: 1.25 }}>
      {patientIsMinor && <ConsentSigner value={signer} onChange={setSigner} disabled={disabled} />}
      <Box sx={{ maxWidth: 520 }}>
        <CustomInput name="patient_signed_name" placeholder="Type full name or initials" value={typed} bgWhite maxLength={150}
          ariaLabel="Signer's typed name or initials" disableField={disabled || !signerReady(signer)}
          onChange={(e) => setTyped(e.target.value)} />
      </Box>
      <Typography sx={helperSx}>{ESIGN_NOTICE}</Typography>
      <CustomCheckbox
        checked={false} disabled={disabled || !ready} label="I agree to use electronic signatures"
        onChange={(checked) => { if (checked && ready) onChange({ kind: 'typed', name, signer }); }}
      />
      <Typography sx={helperSx}>
        {!signerReady(signer) ? 'Not signed yet — select the relationship to the patient.'
          : name ? 'Not signed yet — tick the box to sign.' : 'Not signed yet — type the full name or initials.'}
      </Typography>
    </Box>
  );
}
