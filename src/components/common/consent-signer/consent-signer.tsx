import { Box, Typography } from '@mui/material';
import { palette } from '../../../theme/palette';
import CustomSelect from '../custom-select/custom-select';
import { SIGNER_RELATIONSHIPS, type Signer, type SignerRelationship } from './signer';

/**
 * "Signed by: <choice>": one dropdown — the relationship of whoever signs for the minor patient.
 * Only rendered for minors, so the patient themself is not offered. The signature stays shut until one is chosen (`signerReady`).
 */
export default function ConsentSigner({ value, onChange, disabled, size = 'md' }: {
  value: Signer; onChange: (next: Signer) => void; disabled?: boolean; size?: 'md' | 'lg';
}) {
  const fontSize = size === 'lg' ? 15 : 13;
  const current = value.relationship;
  const label = SIGNER_RELATIONSHIPS.find((i) => i.value === current)?.label;
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.25, maxWidth: 520 }}>
      <Typography sx={{ fontSize, fontWeight: 600, color: palette.text.primary }}>
        Signed by{label ? `: ${label}` : ''}
      </Typography>
      <CustomSelect
        name="signer_relationship" placeholder="Select" ariaLabel="Relationship to the patient"
        value={current} items={SIGNER_RELATIONSHIPS} enableDeselect={false} bgWhite isDisabled={disabled}
        onChange={(e) => onChange({ type: 'guardian', relationship: e.target.value as SignerRelationship })}
      />
    </Box>
  );
}
