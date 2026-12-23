import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Box, Typography } from '@mui/material';
import { ConsentSigner, CustomButton, CustomCheckbox, CustomInput, initialSigner, signerReady, type Signer } from '../../../../components/common';
import { setKioskLock } from '../../../../lib/kiosk-lock';
import type { CheckInDocument } from '../../../../sdk/schemas';
import { palette } from '../../../../theme/palette';
import type { SignableDocument } from '../../constants/check-in';
import KioskExitButton from './kiosk-exit-button';
import KioskThankYou from './kiosk-thank-you';
import ConsentText from './consent-text';

interface KioskConsentFlowProps {
  /** Who is signing — "Jane" on the greeting line. */
  firstName: string;
  documents: readonly CheckInDocument[];
  esignNotice: string;
  busy: boolean;
  /** Under 18: "Signed by" starts on Guardian. */
  patientIsMinor?: boolean;
  /** The signer's typed name or initials — the signature — and who they are, sent once the ESIGN box is ticked. */
  onSign: (document: SignableDocument, signedName: string, signer: Signer) => Promise<unknown>;
  /** Every document is signed. */
  onFinished: () => void;
  /** The discreet way out for staff, behind their kiosk PIN; the label says which mode it leaves. */
  exitLabel: string;
  onExit: () => void;
  /**
   * Staff's own device: after the last signature, hold on a thank-you screen
   * until the kiosk PIN is entered, then `onFinished`. Off for the lobby
   * tablet, which goes straight back to Idle for the next patient.
   */
  lockOnFinish?: boolean;
}

/**
 * The patient's side of signing, full screen and nothing else: one document at
 * a time, its text, the typed name or initials, the e-signature agreement, one button. Shared
 * by the desk's Kiosk mode (same device, turned to the patient) and the lobby
 * tablet, so the two never drift apart.
 */
export default function KioskConsentFlow({
  firstName, documents, esignNotice, busy, patientIsMinor = false, onSign, onFinished, exitLabel, onExit, lockOnFinish = false,
}: KioskConsentFlowProps) {
  const [index, setIndex] = useState(0);
  const [signedAll, setSignedAll] = useState(false);
  // Hold the device on this page until the PIN is entered — see `KioskLockGuard`.
  const { pathname } = useLocation();
  useEffect(() => setKioskLock(pathname), [pathname]);
  const [typed, setTyped] = useState('');
  // Kept across documents: the same guardian signs each one.
  const [signer, setSigner] = useState<Signer>(() => initialSigner(patientIsMinor));
  const [agreed, setAgreed] = useState(false);
  const [error, setError] = useState('');
  const document = documents[index];
  const last = index === documents.length - 1;
  const name = typed.trim();
  const ready = Boolean(name) && signerReady(signer);

  const submit = async () => {
    if (!ready || !agreed || !document) return;
    setError('');
    try {
      await onSign(document.code as SignableDocument, name, signer);
      if (last && lockOnFinish) setSignedAll(true);
      else if (last) onFinished();
      else { setIndex(index + 1); setTyped(''); setAgreed(false); }
    } catch {
      setError('Your signature could not be saved. Please try again or ask the front desk.');
    }
  };

  return (
    <Box
      sx={{
        position: 'fixed', inset: 0, zIndex: (t) => t.zIndex.modal + 10, overflowY: 'auto',
        backgroundColor: palette.neutral['05'], display: 'flex', flexDirection: 'column', alignItems: 'center',
        px: { xs: 2, sm: 4 }, py: { xs: 2, sm: 4 },
      }}
    >
      <Box sx={{ width: '100%', maxWidth: 820, display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 3 }}>
        <Box component="img" src={`${import.meta.env.BASE_URL}gastroemr-logo.svg`} alt="GastroEMR" sx={{ height: 32 }} />
        <KioskExitButton label={exitLabel} onExit={signedAll ? onFinished : onExit} />
      </Box>

      {signedAll && <KioskThankYou onUnlock={onFinished} />}

      {document && !signedAll && (
        <Box sx={{ width: '100%', maxWidth: 820, display: 'flex', flexDirection: 'column', gap: 2.5 }}>
          <Box>
            <Typography sx={{ fontSize: { xs: 22, sm: 28 }, fontWeight: 700, color: palette.text.primary }}>
              Hi {firstName}, please review and sign
            </Typography>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mt: 1 }}>
              {documents.map((d, i) => (
                <Box
                  key={d.code}
                  sx={{
                    height: 6, flex: 1, borderRadius: 3,
                    backgroundColor: i <= index ? palette.primary.main : palette.neutral['20'],
                  }}
                />
              ))}
              <Typography sx={{ fontSize: 13, color: palette.text.secondary, whiteSpace: 'nowrap', pl: 1 }}>
                {index + 1} of {documents.length}
              </Typography>
            </Box>
          </Box>

          <Box
            sx={{
              backgroundColor: palette.solid.white, borderRadius: '16px', border: `1px solid ${palette.neutral['10']}`,
              p: { xs: 2.5, sm: 4 }, display: 'flex', flexDirection: 'column', gap: 3,
            }}
          >
            <Typography component="h1" sx={{ fontSize: { xs: 20, sm: 24 }, fontWeight: 700, color: palette.text.primary }}>
              {document.title}
            </Typography>
            <ConsentText
              paragraphs={document.paragraphs}
              sx={{ maxHeight: '34vh', overflowY: 'auto', pr: 1, fontSize: { xs: 15, sm: 17 }, lineHeight: 1.65, color: palette.text.primary }}
            />

            <Box sx={{ borderTop: `1px solid ${palette.neutral['10']}`, pt: 3 }}>
              <Typography sx={{ fontSize: 15, fontWeight: 600, color: palette.text.primary, mb: 1.5 }}>{patientIsMinor ? 'Signature' : 'Patient signature'}</Typography>
              {/* As at the desk: under 18 only, who signs (a relationship is picked first for a guardian / representative), then the typed name or initials. */}
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                {patientIsMinor && <ConsentSigner value={signer} onChange={setSigner} disabled={busy} size="lg" />}
                <Box sx={{ maxWidth: 520 }}>
                  <CustomInput
                    name="signed_name" placeholder="Type full name or initials" value={typed} bgWhite maxLength={150}
                    ariaLabel="Signer's typed name or initials" disableField={busy || !signerReady(signer)}
                    onChange={(e) => setTyped(e.target.value)}
                  />
                </Box>
              </Box>
            </Box>

            <Typography sx={{ fontSize: 13, color: palette.text.secondary }}>{esignNotice}</Typography>
            <CustomCheckbox size="md" checked={agreed} onChange={setAgreed} disabled={busy || !ready} label="I agree to use electronic signatures" />
            {error && <Typography role="alert" sx={{ fontSize: 14, color: palette.negative.main }}>{error}</Typography>}

            <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
              <CustomButton loading={busy} disabled={!ready || !agreed} onClick={() => void submit()}>
                {last ? 'Sign and finish' : 'Sign and continue'}
              </CustomButton>
            </Box>
          </Box>
        </Box>
      )}
    </Box>
  );
}
