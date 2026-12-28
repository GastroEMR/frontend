import { useEffect, useState } from 'react';
import { Box, Skeleton, Typography } from '@mui/material';
import type { Dayjs } from '../../../lib/dayjs';
import { CustomButton, DatePickerField } from '../../../components/common';
import type { AppointmentCheckIn, KioskQueue } from '../../../sdk/schemas';
import { setKioskLock } from '../../../lib/kiosk-lock';
import { palette } from '../../../theme/palette';
import { Navigate, useNavigate } from 'react-router-dom';
import { useKioskAccess } from '../../auth/hooks/use-permissions';
import { KioskConsentFlow, KioskExitButton } from '../../schedule';
import { useKiosk } from '../hooks/use-kiosk';

type Step =
  | { kind: 'idle'; message?: string }
  | { kind: 'verify'; request: KioskQueue; attempts: number }
  | { kind: 'sign'; request: KioskQueue; checkIn: AppointmentCheckIn }
  | { kind: 'done' };

const MAX_ATTEMPTS = 3;
const DONE_MS = 10_000;
const API_DATE = 'YYYY-MM-DD';

/**
 * The lobby tablet (`/kiosk`): Idle → confirm date of birth → sign each
 * document the desk sent → thank you → Idle. Exit takes staff straight back
 * to the check-in screen of the patient this was handling — not to the login
 * page: ten patients a morning is ten sign-ins otherwise.
 */
export default function KioskPage() {
  // No kiosk access, no lobby tablet: back to the scheduler.
  const kioskAccess = useKioskAccess();
  return kioskAccess ? <KioskLobby /> : <Navigate to="/schedule" replace />;
}

function KioskLobby() {
  // The tablet stays on the lobby until the PIN is entered — see `KioskLockGuard`.
  useEffect(() => setKioskLock('/kiosk'), []);
  const [step, setStep] = useState<Step>({ kind: 'idle' });
  // The appointment the tablet has just finished with (or turned away): its
  // request may still be in the last poll, and must not wake the tablet again.
  const [dismissed, setDismissed] = useState<string | null>(null);
  const kiosk = useKiosk();
  const navigate = useNavigate();
  // The patient this tablet last greeted — where Exit goes back to.
  const [lastAppointment, setLastAppointment] = useState<string | null>(null);
  const exit = () => navigate(lastAppointment ? `/schedule/check-in/${lastAppointment}` : '/schedule');

  // A request arriving wakes the tablet; a recall (or another patient first in
  // line) sends a half-finished DOB check back to Idle.
  const { request } = kiosk;
  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect -- the poll result drives the kiosk's state machine */
    if (!request) setDismissed(null);
    else setLastAppointment(request.appointment_uuid);
    if (step.kind === 'idle' && request && request.appointment_uuid !== dismissed) {
      setStep({ kind: 'verify', request, attempts: 0 });
    } else if (step.kind === 'verify' && request?.appointment_uuid !== step.request.appointment_uuid) {
      setStep({ kind: 'idle' });
    }
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [request, step, dismissed]);

  const finish = (appointmentUuid: string, next: Step) => {
    setDismissed(appointmentUuid);
    setStep(next);
  };

  useEffect(() => {
    if (step.kind !== 'done') return;
    const timer = window.setTimeout(() => setStep({ kind: 'idle' }), DONE_MS);
    return () => window.clearTimeout(timer);
  }, [step.kind]);

  if (step.kind === 'sign') {
    const pending = step.checkIn.kiosk_requested_documents;
    return (
      <KioskConsentFlow
        firstName={step.request.first_name}
        documents={step.checkIn.documents.filter((d) => pending.includes(d.code as (typeof pending)[number]))}
        esignNotice={step.checkIn.esign_notice}
        busy={kiosk.isSigning}
        patientIsMinor={step.checkIn.patient_is_minor}
        onSign={(code, signedName, signer) => kiosk.sign(step.request.appointment_uuid, code, signedName, signer)}
        onFinished={() => finish(step.request.appointment_uuid, { kind: 'done' })}
        exitLabel="Exit kiosk"
        onExit={exit}
      />
    );
  }

  return (
    <Box
      sx={{
        // Its own scroll box, since the window never scrolls (index.css). On paper it is as tall as its content.
        height: '100dvh', overflowY: 'auto', display: 'flex', flexDirection: 'column', alignItems: 'center',
        backgroundColor: palette.neutral['05'], px: 3, py: 3, '@media print': { height: 'auto', overflow: 'visible' },
      }}
    >
      <Box sx={{ width: '100%', maxWidth: 820, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <Box component="img" src={`${import.meta.env.BASE_URL}gastroemr-logo.svg`} alt="GastroEMR" sx={{ height: 32 }} />
        <KioskExitButton label="Exit kiosk" onExit={exit} />
      </Box>

      <Box sx={{ width: '100%', maxWidth: 560, flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', py: 6 }}>
        {step.kind === 'idle' && (kiosk.isLoading ? (
          // The first poll: who is waiting is not known yet.
          <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
            <Skeleton variant="text" width={200} height={52} sx={{ mb: 1 }} />
            <Skeleton variant="text" width={320} height={30} />
          </Box>
        ) : <Centered title="Welcome" body={step.message ?? 'Please see the front desk to begin.'} />)}
        {step.kind === 'done' && <Centered title="Thank you" body="Please return the tablet to the front desk." />}
        {step.kind === 'verify' && (
          <Verify
            request={step.request}
            busy={kiosk.isVerifying}
            wrong={step.attempts > 0}
            onSubmit={async (dob) => {
              try {
                const checkIn = await kiosk.verify(step.request.appointment_uuid, dob);
                if (!checkIn.kiosk_requested_documents.length) finish(step.request.appointment_uuid, { kind: 'done' });
                else setStep({ kind: 'sign', request: step.request, checkIn });
              } catch {
                const attempts = step.attempts + 1;
                if (attempts >= MAX_ATTEMPTS) finish(step.request.appointment_uuid, { kind: 'idle', message: 'Please see the front desk.' });
                else setStep({ ...step, attempts });
              }
            }}
          />
        )}
      </Box>
    </Box>
  );
}

function Centered({ title, body }: { title: string; body: string }) {
  return (
    <Box sx={{ textAlign: 'center' }}>
      <Typography sx={{ fontSize: 34, fontWeight: 700, color: palette.text.primary, mb: 1 }}>{title}</Typography>
      <Typography sx={{ fontSize: 20, color: palette.text.secondary }}>{body}</Typography>
    </Box>
  );
}

function Verify({ request, busy, wrong, onSubmit }: {
  request: KioskQueue;
  busy: boolean;
  wrong: boolean;
  onSubmit: (dob: string) => void;
}) {
  const [dob, setDob] = useState<Dayjs | null>(null);
  return (
    <Box
      sx={{
        backgroundColor: palette.solid.white, borderRadius: '16px', border: `1px solid ${palette.neutral['10']}`,
        p: { xs: 3, sm: 5 }, textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3,
      }}
    >
      <Box>
        <Typography sx={{ fontSize: 30, fontWeight: 700, color: palette.text.primary }}>Hi {request.first_name} {request.last_initial}.</Typography>
        <Typography sx={{ fontSize: 18, color: palette.text.secondary, mt: 0.5 }}>Confirm your date of birth to continue</Typography>
      </Box>
      <Box sx={{ width: '100%', maxWidth: 320 }}>
        <DatePickerField
          value={dob}
          onChange={setDob}
          disableFuture
          bgWhite
          hasError={wrong}
          errorMessage={wrong ? 'That date does not match. Please try again.' : undefined}
        />
      </Box>
      <CustomButton loading={busy} disabled={!dob?.isValid()} onClick={() => dob && onSubmit(dob.format(API_DATE))}>
        Continue
      </CustomButton>
    </Box>
  );
}
