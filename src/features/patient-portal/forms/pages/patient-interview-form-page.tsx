import { useEffect, useRef, useState } from 'react';
import { Box, Typography } from '@mui/material';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm, type Resolver } from 'react-hook-form';
import { useNavigate } from 'react-router-dom';
import { CardSkeleton, CustomButton, MaterialSymbol } from '../../../../components/common';
import { SignaturePreview } from '../../../../lib/patient-interview/signature-fields';
import { useSnackbar } from '../../../../hooks/use-snackbar';
import { describeApiError } from '../../../../lib/api-error';
import { formatDate, formatTime } from '../../../../lib/formatters';
import {
  InterviewForm,
  InterviewProgress,
  interviewSubmitSchema,
  type InterviewAnswers,
  type InterviewSubject,
} from '../../../../lib/patient-interview';
import { getPatientPortalFormsInterviewSignatureRetrieveUrl, getPatientPortalFormsSignatureRetrieveUrl } from '../../../../sdk/patient-portal';
import type { PortalInterview } from '../../../../sdk/schemas';
import { palette } from '../../../../theme/palette';
import { usePatientProfile } from '../../profile/hooks/use-patient-profile';
import PatientInterviewSignatureBlock from '../../../../lib/patient-interview/signature-block';
import type { SignatureDraft } from '../../../../lib/patient-interview/signature-draft';
import {
  answersOf,
  subjectFrom,
  usePortalInterview,
  usePortalInterviewMutations,
} from '../hooks/use-portal-interview';

/** How long the form is left alone before an edit is saved. */
const AUTOSAVE_MS = 2000;

/**
 * `/patient/forms/interview` — the Patient Interview Form, a page of its own.
 *
 * A page rather than a drawer: this is the longest thing a patient does in
 * the portal, and on a phone a drawer is a page with a worse close button.
 *
 * AUTOSAVE, THEN SIGN. Every change is saved two seconds after the last
 * keystroke (PATCH, no validation — a half-answered section is "not there
 * yet"), so leaving the page loses nothing. The signature sits under
 * Consents, the last section — draw one, or reuse the one saved on the
 * profile; "Submit form" validates the answers and the signature together,
 * and the signed form goes up whole in one request.
 *
 * A submitted form opens read-only with the signature under it. An untouched
 * one arrives pre-filled from what the desk recorded at registration — the
 * API answers those questions on the way out — so the patient corrects
 * rather than re-enters.
 */
export default function PatientInterviewFormPage() {
  const { interview, isLoading, isError } = usePortalInterview();
  const { profile } = usePatientProfile();

  if (isLoading) return <CardSkeleton fields={6} />;
  if (!interview) {
    return (
      <Typography sx={{ fontSize: 14, color: isError ? palette.negative.main : palette.text.secondary }}>
        {isError ? "We couldn't load your form. Please try again." : 'There is no form to complete right now.'}
      </Typography>
    );
  }
  // Keyed on the row so a reset by the practice remounts a blank form.
  return (
    <InterviewEditor
      key={interview.uuid}
      interview={interview}
      subject={subjectFrom(profile)}
      hasSavedSignature={profile?.has_saved_signature ?? false}
    />
  );
}

function InterviewEditor({
  interview,
  subject,
  hasSavedSignature,
}: {
  interview: PortalInterview;
  subject: InterviewSubject;
  hasSavedSignature: boolean;
}) {
  const navigate = useNavigate();
  const { showError, showSuccess, snackbar } = useSnackbar();
  const { save, submit, isSaving, isSubmitting } = usePortalInterviewMutations();
  const locked = interview.is_locked;
  const [signing, setSigning] = useState<SignatureDraft>({
    signedName: `${subject.firstName} ${subject.lastName}`.trim(),
    signature: '',
    useSaved: false,
    saveForFuture: false,
  });
  const [signingErrors, setSigningErrors] = useState<Partial<Record<'signedName' | 'signature', string>>>({});
  const [savedAt, setSavedAt] = useState<Date | null>(null);
  // Where the pinned header ends, in the same frame sticky `top` uses (main's
  // content edge, inside its padding): the header's height plus its own
  // negative `top`. Re-measured on resize — the title wraps and the note
  // comes and goes with the breakpoint.
  const [railTop, setRailTop] = useState(0);
  const headerRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const node = headerRef.current;
    if (!node) return;
    const measure = () => setRailTop(Math.round(node.offsetHeight + parseFloat(getComputedStyle(node).top)));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  // The schema's INPUT type has every field optional (they default); the form
  // always holds the OUTPUT shape, which `answersOf` produces.
  const { control, handleSubmit, watch, getValues, formState } = useForm<InterviewAnswers>({
    resolver: zodResolver(interviewSubmitSchema) as unknown as Resolver<InterviewAnswers>,
    defaultValues: answersOf(interview),
    mode: 'onSubmit',
  });

  const timer = useRef<number | null>(null);
  useEffect(() => {
    if (locked) return;
    const subscription = watch((_values, { type }) => {
      // Only a real edit. RHF also fires on mount / field registration, and
      // saving then would mark a form "in progress" nobody has touched.
      if (type !== 'change') return;
      if (timer.current) window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => {
        save(getValues())
          .then(() => setSavedAt(new Date()))
          .catch((error) => showError(describeApiError(error, 'Could not save your answers.')));
      }, AUTOSAVE_MS);
    });
    return () => {
      subscription.unsubscribe();
      if (timer.current) window.clearTimeout(timer.current);
    };
  }, [watch, getValues, save, locked, showError]);

  /** The signature's own two checks; the answers are the schema's. */
  const signingProblems = () => ({
    ...(!signing.signedName.trim() && { signedName: 'Full Name is required.' }),
    ...(!signing.signature.trim() && !signing.useSaved && { signature: 'Please type your signature.' }),
  });

  const finish = handleSubmit(
    async () => {
      const problems = signingProblems();
      setSigningErrors(problems);
      if (Object.keys(problems).length) {
        const missing = [problems.signedName && 'name', problems.signature && 'signature'].filter(Boolean).join(' and ');
        showError(`Please add your ${missing} under Consents.`);
        document.getElementById('interview-signature')?.scrollIntoView({ block: 'center', behavior: 'smooth' });
        return;
      }
      if (timer.current) window.clearTimeout(timer.current);
      try {
        await submit(getValues(), signing);
        showSuccess('Thank you — your form has been submitted.');
      } catch (error) {
        showError(describeApiError(error, 'Could not submit your form. Please try again.'));
      }
    },
    () => showError('A few required answers are still missing — they are marked below.'),
  );
  // Scroll the first marked answer into view once a failed submit has
  // painted its messages — onInvalid fires before they exist. The required
  // answers are radio groups and dropdowns, which RHF cannot focus on its own.
  useEffect(() => {
    if (!formState.submitCount || !Object.keys(formState.errors).length) return;
    document.querySelector('section [role="alert"], section .Mui-error')?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }, [formState.errors, formState.submitCount]);

  return (
    // `minmax(0, 1fr)`: an `auto` track grows to the chip strip's nowrap width
    // and pushes the whole page past the right edge on a phone.
    <Box sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 2 }}>
      {/* Pinned to the top of the scrolling `main`: the title and the note
          stay put while the form scrolls under them. Negative margins bleed
          the white band into main's padding so cards vanish behind it. */}
      <Box
        ref={headerRef}
        sx={{
          position: 'sticky',
          top: { xs: -16, md: -20 },
          zIndex: 3,
          mx: { xs: -2, md: -2.5 },
          mt: { xs: -2, md: -2.5 },
          px: { xs: 2, md: 2.5 },
          pt: { xs: 2, md: 2.5 },
          pb: 1.5,
          display: 'grid',
          gap: 1,
          backgroundColor: palette.background.page,
          borderBottom: `1px solid ${palette.neutral['10']}`,
        }}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, flexWrap: 'wrap' }}>
          <CustomButton variant="text" size="sm" icon={<MaterialSymbol name="arrow_back" size={18} />} onClick={() => navigate('/patient/forms')}>
            Forms
          </CustomButton>
          {/* The title takes its own line on a phone; the submitted mark wraps under it. */}
          <Typography
            component="h1"
            sx={{ fontSize: { xs: 20, md: 23 }, fontWeight: 700, letterSpacing: '-0.015em', color: palette.text.primary, flex: { xs: '1 1 100%', sm: '1 1 0' }, minWidth: 0 }}
          >
            Patient Interview Form
          </Typography>
          {locked && (
            <Typography sx={{ fontSize: 13, color: palette.positive['70'], display: 'flex', alignItems: 'center', gap: 0.5 }}>
              <MaterialSymbol name="check_circle" size={16} />
              Submitted {formatDate(interview.submitted_at)}
            </Typography>
          )}
        </Box>
        {!locked && (
          <>
            <InterviewProgress control={control} />
            <Typography sx={{ display: { xs: 'none', md: 'block' }, maxWidth: 760, fontSize: 13, color: palette.text.secondary, lineHeight: 1.5 }}>
              Some answers are filled in from what you gave us at registration — please check them
              and correct anything that has changed. Fields marked{' '}
              <Box component="span" sx={{ color: palette.negative.main }}>*</Box> are required.
            </Typography>
          </>
        )}
      </Box>

      <InterviewForm
        control={control}
        subject={subject}
        mode={locked ? 'view' : 'portal'}
        stickyOffset={{ xs: railTop, md: railTop }}
        footer={
          locked ? (
            <SignedBlock name={interview.signed_name ?? ''} at={interview.signed_at} />
          ) : (
            <PatientInterviewSignatureBlock
              draft={signing}
              onChange={(next) => {
                setSigning(next);
                setSigningErrors({});
              }}
              profile={{ hasSavedSignature, savedSignaturePath: getPatientPortalFormsSignatureRetrieveUrl() }}
              errors={signingErrors}
            />
          )
        }
      />

      {!locked && (
        // Pinned to the bottom of the scrolling `main`, bled into its padding
        // like the header, so Submit is always one tap away.
        <Box
          sx={{
            position: 'sticky',
            bottom: { xs: -16, md: -20 },
            zIndex: 3,
            mx: { xs: -2, md: -2.5 },
            mb: { xs: -2, md: -2.5 },
            px: { xs: 2, md: 2.5 },
            py: 1.5,
            display: 'flex',
            alignItems: 'center',
            gap: 2,
            backgroundColor: palette.solid.white,
            borderTop: `1px solid ${palette.neutral['10']}`,
            boxShadow: palette.shadow.up,
          }}
        >
          <Typography sx={{ flex: 1, minWidth: 0, fontSize: 13, color: palette.text.secondary, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {isSaving
              ? 'Saving…'
              : savedAt
                ? `Saved ${formatTime(savedAt.toISOString())}`
                : 'Answer what applies to you, then sign under Consents.'}
          </Typography>
          <CustomButton icon={<MaterialSymbol name="send" size={18} />} onClick={() => void finish()} disabled={isSaving} loading={isSubmitting}>
            Submit form
          </CustomButton>
        </Box>
      )}
      {snackbar}
    </Box>
  );
}

/** The signed-and-dated line a submitted form shows where the pad was. */
function SignedBlock({ name, at }: { name: string; at: string | null }) {
  return (
    <Box sx={{ mt: 1, pt: 2, borderTop: `2px solid ${palette.text.primary}` }}>
      <Typography sx={{ fontSize: 17, fontWeight: 700, color: palette.text.primary, mb: 1 }}>Signature</Typography>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 3 }}>
        <Box sx={{ minWidth: 0 }}>
          <SignaturePreview path={getPatientPortalFormsInterviewSignatureRetrieveUrl()} version={at} alt={`Signature of ${name}`} />
          <Typography sx={{ fontSize: 13, color: palette.text.secondary }}>{name}</Typography>
        </Box>
        <Box>
          <Typography sx={{ fontSize: 13, color: palette.text.secondary }}>Date</Typography>
          <Typography sx={{ fontSize: 14, color: palette.text.primary }}>{formatDate(at)}</Typography>
        </Box>
      </Box>
    </Box>
  );
}
