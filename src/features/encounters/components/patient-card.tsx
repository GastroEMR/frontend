import { Box, IconButton, Tooltip, Typography, useMediaQuery, useTheme } from '@mui/material';
import dayjs from '../../../lib/dayjs';
import { MaterialSymbol, UserAvatar } from '../../../components/common';
import { formatDate, formatPhone } from '../../../lib/formatters';
import type { PatientCard as PatientCardData } from '../../../sdk/schemas';
import { palette } from '../../../theme/palette';
import { badgeToneSx } from './styles';

const SEX: Record<string, string> = { FEMALE: 'Female', MALE: 'Male', INTERSEX: 'Intersex', UNKNOWN: '' };

function Row({ label, value }: { label: string; value: string }) {
  return (
    <Box sx={{ display: 'grid', gridTemplateColumns: '72px minmax(0, 1fr)', gap: 1.5, fontSize: 13, lineHeight: 1.6 }}>
      <Typography component="span" sx={{ fontSize: 'inherit', color: palette.text.secondary }}>{label}</Typography>
      <Typography component="span" sx={{ fontSize: 'inherit', color: palette.text.primary, overflowWrap: 'anywhere' }}>{value || '—'}</Typography>
    </Box>
  );
}

/**
 * Who is in front of the clinician (design `enc__patient`): avatar, name,
 * allergy chip, MRN, DOB, then the three contact facts.
 *
 * Takes the patient rather than the encounter, because the clinic visit has
 * no encounter to hand yet and one card is better than two of them.
 */
export default function PatientCard({ patient, providerName }: { patient: PatientCardData; providerName: string }) {
  const [first, ...rest] = patient.name.split(' ');
  const age = patient.date_of_birth ? dayjs().diff(dayjs(patient.date_of_birth), 'year') : null;
  const dob = patient.date_of_birth
    ? `${formatDate(patient.date_of_birth)}${age !== null ? ` (${age} yrs)` : ''}${SEX[patient.birth_sex] ? ` (${SEX[patient.birth_sex]})` : ''}`
    : '—';
  const allergies = patient.allergies.length;
  // Below md the contact facts tuck under an info icon, so the card does not eat the screen.
  const compact = useMediaQuery(useTheme().breakpoints.down('md'));
  const facts = (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
      <Row label="Mobile" value={formatPhone(patient.phone)} />
      <Row label="Insurance" value={patient.insurance || 'Self pay — no coverage on file'} />
      <Row label="Provider" value={providerName} />
    </Box>
  );

  return (
    <Box sx={{ border: `1px solid ${palette.neutral['10']}`, borderRadius: '8px', overflow: 'hidden', mb: 1.5 }}>
      <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1.5, p: 2 }}>
        <UserAvatar firstName={first} lastName={rest.join(' ')} size={30} />
        <Box sx={{ minWidth: 0, flex: 1 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}>
            <Typography sx={{ fontSize: 15, fontWeight: 600, color: palette.text.primary, lineHeight: 1.25, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{patient.name}</Typography>
            {/* Only what the interview recorded prints; nothing asked yet shows no chip. */}
            {allergies > 0 ? (
              <Typography component="span" title={patient.allergies.join(', ')} sx={{ ...badgeToneSx('negative'), flexShrink: 0 }}>
                {`${allergies} ${allergies === 1 ? 'allergy' : 'allergies'}`}
              </Typography>
            ) : patient.no_known_allergies && (
              <Typography component="span" sx={{ ...badgeToneSx('neutral'), flexShrink: 0 }}>No known allergies</Typography>
            )}
            {compact && (
              <Tooltip title={facts} enterTouchDelay={0} leaveTouchDelay={5000} placement="bottom-end">
                <IconButton size="small" aria-label="Patient contact details" sx={{ flexShrink: 0, color: palette.text.secondary }}>
                  <MaterialSymbol name="info" size={18} />
                </IconButton>
              </Tooltip>
            )}
          </Box>
          <Typography sx={{ fontSize: 12.5, color: palette.text.secondary, lineHeight: 1.5, mt: 0.5 }}>MRN {patient.mrn}</Typography>
          <Typography sx={{ fontSize: 12.5, color: palette.text.secondary, lineHeight: 1.5, mt: 0.5 }}>DOB: {dob}</Typography>
        </Box>
      </Box>
      {!compact && (
        <Box sx={{ px: 2, py: 1.5, borderTop: `1px solid ${palette.neutral['10']}`, backgroundColor: palette.neutral['05'], display: 'flex', flexDirection: 'column', gap: 1 }}>
          {facts}
        </Box>
      )}
    </Box>
  );
}
