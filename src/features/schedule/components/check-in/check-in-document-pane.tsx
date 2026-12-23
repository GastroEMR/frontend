import { useState } from 'react';
import { Box, Typography } from '@mui/material';
import {
  ConsentSigner, CustomButton, CustomCheckbox, CustomInput, initialSigner, MaterialSymbol, signedByLabel, signerReady, type Signer,
} from '../../../../components/common';
import PermissionGate from '../../../auth/components/permission-gate';
import { SignaturePreview } from '../../../../lib/patient-interview/signature-fields';
import { getSchedulingAppointmentsCheckInConsentsSignatureRetrieveUrl } from '../../../../sdk/scheduling-check-in';
import type { AppointmentConsent, CheckInDocument } from '../../../../sdk/schemas';
import { palette } from '../../../../theme/palette';
import type { SignableDocument } from '../../constants/check-in';
import { signedAtLabel } from '../../data/check-in-record';
import { thinScrollbarSx } from '../../../../theme/scrollbar';
import ConsentText from './consent-text';

/** Print / Download — the document pane's head (design `cin__pane-head`). */
export function DocumentActions({ onPrint, onDownload, busy }: {
  onPrint: () => void;
  onDownload: () => void;
  busy: boolean;
}) {
  return (
    <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
      <CustomButton variant="outline" size="sm" icon={<MaterialSymbol name="print" size={16} />} onClick={onPrint} disabled={busy}>
        Print
      </CustomButton>
      <CustomButton variant="outline" size="sm" icon={<MaterialSymbol name="download" size={16} />} onClick={onDownload} disabled={busy}>
        Download
      </CustomButton>
    </Box>
  );
}

interface DocumentPaneProps {
  appointmentUuid: string;
  document: CheckInDocument;
  consent?: AppointmentConsent;
  /** Whose mark this is — the patient named on the booking. */
  signerName: string;
  esignNotice: string;
  readOnly: boolean;
  signing: boolean;
  /** Next was pressed on this document unsigned: the status line turns into the refusal. */
  required?: boolean;
  /** Under 18: "Signed by" starts on Guardian. */
  patientIsMinor?: boolean;
  /** The signer's typed name or initials — the signature — and who they are (patient, guardian, representative). */
  onSign: (signedName: string, signer: Signer) => Promise<unknown>;
  onSignAgain: () => void;
}

const cardSx = { border: `1px solid ${palette.neutral['10']}`, borderRadius: '12px', backgroundColor: palette.solid.white } as const;

/**
 * A document the patient agrees to, in two parts: the document, then a
 * signature card where the patient types their name or initials (the only
 * signature method — CMS accepts it with the e-signature agreement). Ticking
 * the ESIGN box files it — no extra Confirm — and a status line under the box
 * says what is still missing. Signed, the card shows the filed signature with Sign again.
 */
export default function CheckInDocumentPane({
  appointmentUuid, document, consent, signerName, esignNotice, readOnly, signing, required = false, patientIsMinor = false, onSign, onSignAgain,
}: DocumentPaneProps) {
  const [typed, setTyped] = useState('');
  const [signer, setSigner] = useState<Signer>(() => initialSigner(patientIsMinor));
  const [agreed, setAgreed] = useState(false);
  const name = typed.trim();
  const ready = Boolean(name) && signerReady(signer);

  const agree = async (checked: boolean) => {
    setAgreed(checked);
    if (!checked || !ready) return;
    try {
      await onSign(name, signer);
      setTyped('');
    } catch {
      // The page toasts the failure; the typed name stays so it can be retried.
    }
    setAgreed(false);
  };

  const status = signing
    ? 'Saving the signature…'
    : signer.type !== 'patient' && !signer.relationship
      ? 'Select the relationship to the patient to sign.'
      : !name
        ? required ? `${document.title} must be signed before moving to the next step.` : 'Type the full name or initials above, then tick the box to sign.'
        : 'Tick the box to sign.';
  const refused = required && !signing;

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      {/* The document. Full ink and a readable size: it is what is being agreed to. */}
      <Box component="article" aria-label={`${document.title} text`} sx={{ ...cardSx, p: { xs: 2, md: 3 } }}>
        <Box sx={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 2, mb: 1.5 }}>
          <Typography component="h3" sx={{ fontSize: 16, fontWeight: 700, color: palette.text.primary }}>{document.title}</Typography>
          <Typography sx={{ fontSize: 12, color: palette.text.secondary, whiteSpace: 'nowrap' }}>Version {document.version}</Typography>
        </Box>
        {/* A long notice scrolls inside its card, so the signature below stays in reach. */}
        <ConsentText
          paragraphs={document.paragraphs}
          sx={{ fontSize: 14, lineHeight: 1.7, color: palette.text.primary, maxHeight: 520, overflowY: 'auto', pr: 1, ...thinScrollbarSx }}
        />
      </Box>

      {/* The signature. */}
      <Box component="section" aria-label="Signature" sx={{ ...cardSx, p: { xs: 2, md: 3 }, display: 'flex', flexDirection: 'column', gap: 2 }}>
        <Box sx={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 2, flexWrap: 'wrap' }}>
          <Typography component="h3" sx={{ fontSize: 16, fontWeight: 700, color: palette.text.primary }}>
            {consent ? 'Signed' : patientIsMinor ? 'Signature' : 'Patient signature'}
          </Typography>
          <Typography sx={{ fontSize: 13, color: palette.text.secondary }}>
            {consent ? `${consent.signed_name} · ${signedAtLabel(consent.signed_at)}` : `Patient: ${signerName}`}
          </Typography>
        </Box>

        {consent ? (
          <>
            <Box
              sx={{
                display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2, flexWrap: 'wrap',
                p: 2, borderRadius: '10px', border: `1px solid ${palette.neutral['10']}`, backgroundColor: palette.neutral['05'],
              }}
            >
              {consent.method === 'typed' ? (
                <Typography sx={{ fontSize: 20, fontStyle: 'italic', color: palette.text.primary }}>{consent.signed_name}</Typography>
              ) : (
                // Signed before typed became the only method: the drawn/uploaded mark.
                <SignaturePreview
                  alt={`${consent.signed_name}'s signature`}
                  path={getSchedulingAppointmentsCheckInConsentsSignatureRetrieveUrl(appointmentUuid, document.code as SignableDocument)}
                  version={consent.signed_at}
                />
              )}
              {!readOnly && (
                <PermissionGate permission="schedule.complete_checkin">
                  <CustomButton variant="outline" size="sm" onClick={onSignAgain} disabled={signing}>Sign again</CustomButton>
                </PermissionGate>
              )}
            </Box>
            <Typography sx={{ fontSize: 13, color: palette.positive.main, display: 'flex', alignItems: 'center', gap: 0.75 }}>
              <MaterialSymbol name="check_circle" size={16} />
              {signedByLabel(consent.signer_type, consent.signer_relationship)} · Signed electronically{consent.signed_via === 'kiosk' ? ' at the lobby kiosk' : ' at the front desk'} · {document.title} {consent.document_version}
            </Typography>
          </>
        ) : readOnly ? (
          <Typography sx={{ fontSize: 14, color: palette.text.secondary }}>Not signed.</Typography>
        ) : (
          <>
            {/* Under 18 only: who signs (relationship first for a guardian / representative). Adults sign as the patient. Then the one signature method: a typed name or initials. */}
            {patientIsMinor && <ConsentSigner value={signer} onChange={setSigner} disabled={signing} />}
            <Box sx={{ maxWidth: 520 }}>
              <CustomInput
                name="signed_name" placeholder="Type full name or initials" value={typed} bgWhite maxLength={150}
                ariaLabel="Signer's typed name or initials" disableField={signing || !signerReady(signer)}
                onChange={(e) => setTyped(e.target.value)}
              />
            </Box>

            <Box sx={{ pt: 2, borderTop: `1px solid ${palette.neutral['10']}` }}>
              <Typography sx={{ fontSize: 12, color: palette.text.secondary, mb: 1 }}>{esignNotice}</Typography>
              <PermissionGate permission="schedule.complete_checkin">
                <CustomCheckbox checked={agreed} onChange={(checked) => void agree(checked)} disabled={signing || !ready} label="I agree to use electronic signatures" />
              </PermissionGate>
              {status && (
                <Typography
                  role={refused ? 'alert' : undefined}
                  sx={{ mt: 0.75, fontSize: 12, color: signing ? palette.primary.main : refused ? palette.negative.main : palette.text.secondary }}
                >
                  {status}
                </Typography>
              )}
            </Box>
          </>
        )}
      </Box>
    </Box>
  );
}
