import { useEffect, useState } from 'react';
import { Box, Typography } from '@mui/material';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm, type Resolver } from 'react-hook-form';
import { CustomButton, CustomDrawer, DrawerFormFooter } from '../../../../components/common';
import { describeApiError } from '../../../../lib/api-error';
import { readPendingImage } from '../../../../lib/pending-image';
import { formatDate, formatDateTime } from '../../../../lib/formatters';
import {
  InterviewForm,
  InterviewProgress,
  interviewSubmitSchema,
  parseAnswers,
  type InterviewAnswers,
  type InterviewSubject,
} from '../../../../lib/patient-interview';
import { SignatureFields, SignaturePreview } from '../../../../lib/patient-interview/signature-fields';
import { getPatientsInterviewSignatureRetrieveUrl } from '../../../../sdk/patients';
import type { PatientInterview } from '../../../../sdk/schemas';
import { palette } from '../../../../theme/palette';
import { INTERVIEW_TONE } from '../../hooks/use-patient-interview';
import PatientToneChip from '../patient-add-components/patient-tone-chip';

/**
 * The Patient Interview Form in a drawer, opened from the Forms list.
 *
 * ONE DRAWER, TWO MOODS. A form the patient has signed (or the desk has
 * reviewed) opens read-only: the same sections, every control disabled, the
 * signature under them. A form still with the patient opens editable — the
 * desk transcribing a paper copy, or filling it with the patient on the
 * phone — and Save lands it reviewed, once the three starred answers are in
 * and the patient has signed the pad (KAN-2023).
 * "Save as draft" parks a half-typed form with the patient instead, no
 * validation. Which mood is the row's status, not a second component.
 */
export default function PatientInterviewFormDrawer({
  interview,
  patientUuid,
  subject,
  isSaving,
  onClose,
  onSave,
  onSaveDraft,
}: {
  interview: PatientInterview;
  patientUuid: string;
  subject: InterviewSubject;
  isSaving: boolean;
  onClose: () => void;
  /** `signature` (data URL) and `signedName`; `''` when the one already on the form stands. */
  onSave: (answers: InterviewAnswers, signature: string, signedName: string) => Promise<void>;
  onSaveDraft: (answers: InterviewAnswers, signature: string, signedName: string) => Promise<void>;
}) {
  const readOnly = interview.status === 'SUBMITTED' || interview.status === 'REVIEWED';
  const [error, setError] = useState<string | null>(null);
  const [signedName, setSignedName] = useState(interview.signed_name || `${subject.firstName} ${subject.lastName}`.trim());
  // A draft signed before it was parked reopens signed (KAN-2109); 'saved' = keep that one.
  const [signature, setSignature] = useState(interview.has_signature ? 'saved' : '');
  /** The bytes to send: a new drawing, or nothing when the stored one stands. */
  const drawn = () => (signature === 'saved' ? Promise.resolve('') : readPendingImage(signature));
  const [signingErrors, setSigningErrors] = useState<Partial<Record<'signedName' | 'signature', string>>>({});
  /** The signature's own two checks; the answers are the schema's. */
  const checkSigning = () => {
    const next = {
      ...(!signedName.trim() && { signedName: 'Full Name is required.' }),
      ...(!signature && { signature: 'Please sign the form before submitting.' }),
    };
    setSigningErrors(next);
    return Object.keys(next).length === 0;
  };
  const { control, handleSubmit, getValues, formState } = useForm<InterviewAnswers>({
    resolver: zodResolver(interviewSubmitSchema) as unknown as Resolver<InterviewAnswers>,
    defaultValues: parseAnswers(interview.answers),
  });

  const submit = handleSubmit(
    async (values) => {
      setError(null);
      if (!checkSigning()) return;
      // The panel holds a `blob:` preview; the API takes the bytes.
      return onSave(values, await drawn(), signedName.trim()).catch((failure) =>
        setError(describeApiError(failure, 'Could not save the form.')),
      );
    },
    () => {
      setError(null);
      checkSigning();
    },
  );
  // The footer banner follows the live field errors, so it clears as soon as
  // the last marked answer and the signature are in (KAN-2023); `error` is
  // only what the API said.
  const banner =
    error ??
    (Object.keys(formState.errors).length
      ? 'A few required answers are still missing — they are marked below.'
      : signingErrors.signature ?? null);
  // Scroll the first marked answer into view once a failed save has painted
  // its messages — onInvalid fires before they exist, and the required
  // answers are radio groups, which RHF cannot focus on its own.
  useEffect(() => {
    if (!formState.submitCount || !Object.keys(formState.errors).length) return;
    document.querySelector('section [role="alert"]')?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }, [formState.errors, formState.submitCount]);

  // Straight from the fields, not through `handleSubmit`: a draft is allowed to be incomplete.
  const saveDraft = async () => {
    setError(null);
    return onSaveDraft(getValues(), await drawn(), signedName.trim()).catch((failure) =>
      setError(describeApiError(failure, 'Could not save the draft.')),
    );
  };

  /** Label, value, and an optional second line under the value (who reviewed). */
  const facts: [string, string, string?][] = [
    ['Sent', formatDateTime(interview.created_at)],
    ['Submitted', interview.submitted_at ? formatDateTime(interview.submitted_at) : '—'],
    ['Signed by', interview.entered_from_paper ? 'On paper' : interview.signed_name || '—'],
    // The name on its own line: sharing the stamp's line, it was the part the ellipsis cut (KAN-1729).
    ['Reviewed', interview.reviewed_at ? formatDateTime(interview.reviewed_at) : '—',
      interview.reviewed_at ? interview.reviewed_by_name : undefined],
  ];

  return (
    <CustomDrawer
      open
      title="Patient Interview Form"
      onClose={onClose}
      // Wide enough for the section rail beside the form, as in the portal.
      drawerWidth={{ xs: '100vw', sm: '90vw', md: '960px', lg: '1140px' }}
    >
      {/* No custom contentSx: the drawer's own content box is the one scroll
          surface, so the footer scrolls away with the rest of the form
          instead of staying pinned to the drawer floor. */}
      <Box component="form" onSubmit={submit} noValidate>
          {/* The status band: what state the form is in and who touched it,
              in the chart's banded-head tint so it reads as a header, not a card. */}
          <Box
            sx={{
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              gap: 2,
              mb: 2.5,
              px: 2,
              py: 1.5,
              borderRadius: '8px',
              backgroundColor: palette.secondary['10'],
              border: `1px solid ${palette.divider}`,
            }}
          >
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flex: { xs: '1 1 100%', md: '0 0 auto' } }}>
              <PatientToneChip label={interview.status_display} tone={INTERVIEW_TONE[interview.status]} />
              {interview.entered_from_paper && <PatientToneChip label="From paper" tone="neutral" />}
            </Box>
            <Box
              sx={{
                flex: '1 1 16rem',
                minWidth: 0,
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(min(9rem, 100%), 1fr))',
                gap: 1,
              }}
            >
              {facts.map(([label, value, sub]) => (
                <Box key={label} sx={{ minWidth: 0 }}>
                  <Typography sx={{ fontSize: 11, color: palette.text.secondary, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                    {label}
                  </Typography>
                  <Typography sx={{ fontSize: 13, color: palette.text.primary, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {value}
                  </Typography>
                  {sub && (
                    <Typography title={sub} sx={{ fontSize: 13, color: palette.text.secondary, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {sub}
                    </Typography>
                  )}
                </Box>
              ))}
            </Box>
          </Box>

          {!readOnly && (
            <Box sx={{ mb: 2, display: 'grid', gap: 1 }}>
              <InterviewProgress control={control} />
              <Typography sx={{ fontSize: 13, color: palette.text.secondary }}>
                Fill this in as the patient answers, or transcribe their paper copy. The patient signs
                under Consents. Save as draft keeps the form in progress; Save &amp; mark reviewed
                needs the answers marked * and the signature, and updates the record’s demographics
                from the answers.
              </Typography>
            </Box>
          )}

          <InterviewForm
            control={control}
            subject={subject}
            mode={readOnly ? 'view' : 'staff'}
            footer={
              readOnly ? (
                <Box sx={{ pt: 2, borderTop: `2px solid ${palette.text.primary}` }}>
                  <Typography sx={{ fontSize: 17, fontWeight: 700, color: palette.text.primary, mb: 1 }}>Signature</Typography>
                  <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 3, alignItems: 'flex-end' }}>
                    {interview.has_signature ? (
                      <Box>
                        <SignaturePreview path={getPatientsInterviewSignatureRetrieveUrl(patientUuid)} version={interview.signed_at} alt={`Signature of ${interview.signed_name}`} />
                        <Typography sx={{ fontSize: 13, color: palette.text.secondary }}>{interview.signed_name}</Typography>
                      </Box>
                    ) : (
                      <Typography sx={{ fontSize: 13, color: palette.text.secondary }}>
                        Signed on the paper copy.
                      </Typography>
                    )}
                    <Box>
                      <Typography sx={{ fontSize: 13, color: palette.text.secondary }}>Date</Typography>
                      <Typography sx={{ fontSize: 14, color: palette.text.primary }}>
                        {formatDate(interview.signed_at ?? interview.submitted_at)}
                      </Typography>
                    </Box>
                  </Box>
                </Box>
              ) : (
                // Inside the Consents card, headed like the portal's signature block.
                <Box id="interview-signature" sx={{ display: 'grid', gap: 2, maxWidth: 520 }}>
                  <Box>
                    <Typography component="h3" sx={{ fontSize: 16, fontWeight: 600, color: palette.text.primary }}>Signature</Typography>
                    <Typography sx={{ mt: 0.5, fontSize: 12.5, color: palette.text.secondary, lineHeight: 1.5 }}>
                      Hand the device to the patient to sign before you save the form.
                    </Typography>
                  </Box>
                  <SignatureFields
                    signedName={signedName}
                    signature={signature}
                    onNameChange={(name) => { setSignedName(name); setSigningErrors((e) => ({ ...e, signedName: undefined })); }}
                    onSignatureChange={(url) => { setSignature(url); setSigningErrors((e) => ({ ...e, signature: undefined })); }}
                    errors={signingErrors}
                  >
                    {signature === 'saved' && (
                      <Box sx={{ display: 'flex', alignItems: 'flex-end', gap: 1.5, flexWrap: 'wrap' }}>
                        <SignaturePreview path={getPatientsInterviewSignatureRetrieveUrl(patientUuid)} version={interview.signed_at} alt={`Signature of ${interview.signed_name}`} />
                        <CustomButton variant="text" size="sm" onClick={() => setSignature('')}>
                          Sign again
                        </CustomButton>
                      </Box>
                    )}
                  </SignatureFields>
                </Box>
              )
            }
          />
        {readOnly ? (
          // In flow after the form, not pinned to the drawer floor — it scrolls away like the rest of the content.
          <Box sx={{ display: 'flex', justifyContent: 'flex-end', pt: 1.5, mt: 2, borderTop: `1px solid ${palette.divider}` }}>
            <CustomButton variant="outline" onClick={onClose}>
              Close
            </CustomButton>
          </Box>
        ) : (
          <Box sx={{ mt: 2 }}>
            <DrawerFormFooter
              error={banner}
              isSaving={isSaving}
              saveLabel="Save & mark reviewed"
              onCancel={onClose}
              secondaryAction={{ label: 'Save as draft', onClick: () => void saveDraft() }}
            />
          </Box>
        )}
      </Box>
    </CustomDrawer>
  );
}
