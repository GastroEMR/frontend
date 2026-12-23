import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Box, Typography } from '@mui/material';
import { ThemeProvider, type Theme } from '@mui/material/styles';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm, type Resolver } from 'react-hook-form';
import { CustomButton } from '../../../../components/common';
import { describeApiError } from '../../../../lib/api-error';
import { setKioskLock } from '../../../../lib/kiosk-lock';
import {
  InterviewForm,
  InterviewProgress,
  interviewSubmitSchema,
  parseAnswers,
  type InterviewAnswers,
  type InterviewSubject,
} from '../../../../lib/patient-interview';
import PatientInterviewSignatureBlock from '../../../../lib/patient-interview/signature-block';
import {
  emptySignatureDraft,
  signatureProblems,
  typedSignatureImage,
  type SignatureDraft,
} from '../../../../lib/patient-interview/signature-draft';
import type { PatientInterview } from '../../../../sdk/schemas';
import { palette } from '../../../../theme/palette';
import { KioskExitButton, KioskThankYou } from '../../../schedule';

/**
 * The Patient Interview Form on a staff device turned to the patient — for a
 * patient with no email, who therefore has no portal. Same shell as the
 * procedure consent's kiosk (`KioskConsentFlow`): full screen, the device held
 * on this page until the staff PIN, a thank-you screen at the end. Submitting
 * lands the form SUBMITTED, exactly like a portal submission; the desk then
 * reviews it from the Forms tab as usual.
 */
/**
 * The popup layer, lifted above this full-screen flow. Unlike the consent kiosk, this form has
 * dropdowns and date pickers; their menus open at `theme.zIndex.modal` (portalled to <body>,
 * but still reading the theme from here), which is below the flow's `modal + 10` — so they
 * opened behind it. Everything rendered inside gets the raised layer, the PIN dialog included.
 */
const raisePopups = (outer: Theme): Theme => ({ ...outer, zIndex: { ...outer.zIndex, modal: outer.zIndex.modal + 20 } });

/** Quiet time after the last answer before it is saved as a draft. */
const AUTOSAVE_MS = 3000;

export default function InterviewKioskFlow({
  interview, subject, onSubmit, onSaveDraft, onFinished, onExit,
}: {
  interview: PatientInterview;
  subject: InterviewSubject;
  /** `signature` is the typed signature as an image `data:` URL, as the portal sends it. */
  onSubmit: (answers: InterviewAnswers, signature: string, signedName: string) => Promise<unknown>;
  /** Park the answers `IN_PROGRESS`: autosaved as the patient goes, and on exit. `signature` '' keeps the one on file. */
  onSaveDraft: (answers: InterviewAnswers, signature: string, signedName: string) => Promise<unknown>;
  /** Unlocked after a submission. */
  onFinished: () => void;
  /** Left by staff before submitting — the answers so far are saved as a draft first (`saved`). */
  onExit: (saved: boolean) => void;
}) {
  const { pathname } = useLocation();
  useEffect(() => setKioskLock(pathname), [pathname]);
  // Already submitted (a reload after the patient finished): straight to the thank-you, PIN to leave.
  const [done, setDone] = useState(interview.status === 'SUBMITTED' || interview.status === 'REVIEWED');
  const [error, setError] = useState<string | null>(null);
  // The portal's own signature block and checks — the patient signs the same way in either place.
  const [signing, setSigning] = useState<SignatureDraft>(() => emptySignatureDraft(`${subject.firstName} ${subject.lastName}`.trim()));
  const [signingErrors, setSigningErrors] = useState<Partial<Record<'signedName' | 'signature', string>>>({});
  const signature = signing.signature.trim();
  const checkSigning = () => {
    const next = signatureProblems(signing);
    setSigningErrors(next);
    if (Object.keys(next).length) document.getElementById('interview-signature')?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    return Object.keys(next).length === 0;
  };
  const { control, handleSubmit, formState, getValues, watch } = useForm<InterviewAnswers>({
    resolver: zodResolver(interviewSubmitSchema) as unknown as Resolver<InterviewAnswers>,
    defaultValues: parseAnswers(interview.answers),
  });

  // Nothing typed here is lost: answers autosave as a draft once the patient pauses
  // (a reload reopens on them), and leaving kiosk mode saves whatever is left.
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const touched = useRef(false);
  // The parent's function is new every render; the timer must not restart with it.
  const saveDraft = useRef(onSaveDraft);
  useEffect(() => { saveDraft.current = onSaveDraft; }, [onSaveDraft]);
  const [exitError, setExitError] = useState<string | null>(null);
  useEffect(() => {
    // Same pattern as the portal's own form page (`patient-interview-form-page.tsx`).
    const sub = watch((_values, { type }) => {
      // Only a real edit: RHF also fires on mount / registration.
      if (type !== 'change') return;
      touched.current = true;
      clearTimeout(timer.current);
      timer.current = setTimeout(() => { void saveDraft.current(getValues(), '', '').catch(() => undefined); }, AUTOSAVE_MS);
    });
    return () => { sub.unsubscribe(); clearTimeout(timer.current); };
  }, [watch, getValues]);

  const exit = async () => {
    clearTimeout(timer.current);
    if (!touched.current && !signature) { onExit(false); return; }
    setExitError(null);
    try {
      await saveDraft.current(getValues(), signature ? typedSignatureImage(signature) : '', signature ? signing.signedName.trim() : '');
      onExit(true);
    } catch (failure) {
      setExitError(describeApiError(failure, 'The answers could not be saved. Exit again to retry.'));
    }
  };

  const submit = handleSubmit(
    async (values) => {
      setError(null);
      if (!checkSigning()) return;
      clearTimeout(timer.current);
      try {
        await onSubmit(values, typedSignatureImage(signature), signing.signedName.trim());
        setDone(true);
      } catch (failure) {
        setError(describeApiError(failure, 'Your form could not be submitted. Please ask the front desk.'));
      }
    },
    () => { setError('A few required answers are still missing — they are marked below.'); checkSigning(); },
  );
  // Bring the first marked answer into view after a failed submit (as the staff drawer does).
  useEffect(() => {
    if (!formState.submitCount || !Object.keys(formState.errors).length) return;
    document.querySelector('section [role="alert"]')?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }, [formState.errors, formState.submitCount]);

  return (
    <Box
      sx={{
        // Above the kiosk lock guard's cover (`modal + 5`), as `KioskConsentFlow` is.
        position: 'fixed', inset: 0, zIndex: (t) => t.zIndex.modal + 10, overflowY: 'auto',
        backgroundColor: palette.neutral['05'], display: 'flex', flexDirection: 'column', alignItems: 'center',
        px: { xs: 2, sm: 4 }, py: { xs: 2, sm: 4 },
      }}
    >
    <ThemeProvider theme={raisePopups}>
      <Box sx={{ width: '100%', maxWidth: 1140, display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 3 }}>
        <Box component="img" src={`${import.meta.env.BASE_URL}gastroemr-logo.svg`} alt="GastroEMR" sx={{ height: 32 }} />
        <KioskExitButton label="Exit kiosk mode" onExit={done ? onFinished : () => void exit()} />
      </Box>

      {done ? (
        <KioskThankYou onUnlock={onFinished} />
      ) : (
        <Box component="form" onSubmit={submit} noValidate sx={{ width: '100%', maxWidth: 1140, display: 'grid', gap: 2 }}>
          <Box>
            <Typography sx={{ fontSize: { xs: 22, sm: 28 }, fontWeight: 700, color: palette.text.primary }}>
              Hi {subject.firstName}, please complete your interview form
            </Typography>
            <Typography sx={{ mt: 0.5, fontSize: 15, color: palette.text.secondary }}>
              Answers marked * are required. Sign at the end, then hand the device back to the staff.
            </Typography>
            {exitError && <Typography role="alert" sx={{ mt: 1, fontSize: 14, color: palette.negative.main }}>{exitError}</Typography>}
          </Box>
          <InterviewProgress control={control} />
          <InterviewForm
            control={control}
            subject={subject}
            mode="portal"
            footer={
              <PatientInterviewSignatureBlock
                draft={signing}
                onChange={(next) => { setSigning(next); setSigningErrors({}); }}
                errors={signingErrors}
              />
            }
          />
          {error && <Typography role="alert" sx={{ fontSize: 14, color: palette.negative.main }}>{error}</Typography>}
          <Box sx={{ display: 'flex', justifyContent: 'flex-end', pb: 2 }}>
            <CustomButton type="submit" loading={formState.isSubmitting}>Submit form</CustomButton>
          </Box>
        </Box>
      )}
    </ThemeProvider>
    </Box>
  );
}
