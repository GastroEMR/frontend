import { Box, Typography } from '@mui/material';
import { signedByLabel } from '../../../../components/common';
import { getSchedulingAppointmentsCheckInConsentsSignatureRetrieveUrl } from '../../../../sdk/scheduling-check-in';
import type { EncounterDetail } from '../../../../sdk/schemas';
import { palette } from '../../../../theme/palette';
import { MSG } from '../../constants/messages';
import { isConsentSigned, isFiled } from '../../data/spec-values';
import { SignedStamp } from '../signature-card';
import { helperSx, sectionCardSx, sectionTitleSx } from '../styles';

/**
 * The procedure consent, quoted, and the patient's check-in mark when the desk (or Kiosk mode) filed one.
 * Without one, the step's own patient card takes the mark — pad or Kiosk mode.
 */
export default function ConsentQuote({ encounter }: { encounter: EncounterDetail }) {
  const doc = encounter.consent_document;
  const filed = encounter.checkin_consent;
  // KAN-1826: the checklist sends the provider here until the patient has consented.
  const checklistWaits = !isConsentSigned(encounter) && !isFiled(encounter, 'checklist');
  return (
    // Its own block: `sectionCardSx` drops the margin on the last <section>, which would butt the form's cards against it.
    <Box sx={{ mb: 1.5 }}>
      {checklistWaits && (
        <Box
          role="alert"
          sx={{
            mb: 1.5, p: '10px 14px', borderRadius: '8px', fontSize: 14, fontWeight: 500,
            color: palette.warning['70'], backgroundColor: palette.warning['01'], border: `1px solid ${palette.warning['02']}`,
          }}
        >
          {MSG.consentFirst} Once it is signed, the pre-procedure checklist opens.
        </Box>
      )}
      <Box component="section" sx={sectionCardSx}>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1, flexWrap: 'wrap', mb: 0.5 }}>
          <Typography component="h3" sx={sectionTitleSx}>{doc.title ?? 'Procedure Consent Form'}</Typography>
          <Typography sx={{ ...helperSx, fontWeight: 600 }}>Version {filed?.document_version ?? doc.version}</Typography>
        </Box>
        <Typography sx={{ ...helperSx, mb: 1.25 }}>
          {filed ? 'Signed by the patient at check-in — shown as filed.' : 'Read this with the patient before they sign below.'}
        </Typography>
        <Box sx={{ p: '12px 14px', borderRadius: '8px', backgroundColor: palette.neutral['05'], display: 'flex', flexDirection: 'column', gap: 1 }}>
          {doc.paragraphs.map((p) => <Typography key={p} sx={{ fontSize: 14, lineHeight: 1.65, color: palette.text.primary }}>{p}</Typography>)}
        </Box>
      </Box>
      {filed && (
        <Box component="section" sx={sectionCardSx}>
          <Typography component="h3" sx={{ ...sectionTitleSx, mb: 0.5 }}>Patient signature</Typography>
          <Typography sx={{ ...helperSx, mb: 1.25 }}>
            Signed {filed.signed_via === 'kiosk' ? 'on the kiosk' : 'at the front desk'} during check-in — the patient does not sign again here.
          </Typography>
          <SignedStamp
            name={filed.signed_name} at={filed.signed_at} imageAlt="Patient signature"
            signedBy={signedByLabel(filed.signer_type, filed.signer_relationship)}
            imagePath={filed.method === 'typed' ? null : getSchedulingAppointmentsCheckInConsentsSignatureRetrieveUrl(encounter.appointment, 'procedure')}
          />
        </Box>
      )}
    </Box>
  );
}
