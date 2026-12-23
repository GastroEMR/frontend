import { Box, Typography } from '@mui/material';
import { useNavigate } from 'react-router-dom';
import { CardSkeleton, CustomButton, MaterialSymbol } from '../../../../components/common';
import { formatDate } from '../../../../lib/formatters';
import { palette } from '../../../../theme/palette';
import PortalTag from '../../components/portal-tag';
import { INTERVIEW_STATUS_LABEL, usePortalInterview } from '../hooks/use-portal-interview';

/**
 * Forms — what the practice is waiting on from the patient.
 *
 * One form today, the Patient Interview Form, so this is a list of one card.
 * It is still a list: the row shape is what the next form (a consent, a
 * release) will reuse, and an empty state is worth having now for the patient
 * whose chart predates forms.
 */
export default function PatientFormsPage() {
  const navigate = useNavigate();
  const { interview, isLoading, isError } = usePortalInterview();

  return (
    <Box sx={{ display: 'grid', gap: 2 }}>
      <Typography
        component="h1"
        sx={{ fontSize: { xs: 20, md: 23 }, fontWeight: 700, letterSpacing: '-0.015em', color: palette.text.primary }}
      >
        Forms
      </Typography>

      {isLoading ? (
        <CardSkeleton fields={3} />
      ) : isError ? (
        <Typography sx={{ fontSize: 14, color: palette.negative.main }}>
          We couldn't load your forms. Please try again.
        </Typography>
      ) : !interview ? (
        <Box
          sx={{
            display: 'grid',
            justifyItems: 'center',
            gap: 1,
            textAlign: 'center',
            px: 3,
            py: { xs: 5, md: 8 },
            backgroundColor: palette.solid.white,
            border: `1px dashed ${palette.neutral['20']}`,
            borderRadius: 2,
          }}
        >
          <Box sx={{ color: palette.primary['40'], display: 'flex' }}>
            <MaterialSymbol name="assignment" size={40} />
          </Box>
          <Typography sx={{ maxWidth: 460, fontSize: 14, color: palette.text.secondary }}>
            Nothing to complete right now. When the practice sends you a form it will appear here.
          </Typography>
        </Box>
      ) : (
        <Box
          sx={{
            display: 'grid',
            gap: 2,
            gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(2, minmax(0, 1fr))' },
          }}
        >
          <Box
            sx={{
              display: 'grid',
              gap: 1.5,
              p: 2.5,
              backgroundColor: palette.solid.white,
              border: `1px solid ${palette.neutral['10']}`,
              borderRadius: 2,
            }}
          >
            <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1.5 }}>
              <Box sx={{ color: palette.primary['50'], display: 'flex', flexShrink: 0, mt: 0.25 }}>
                <MaterialSymbol name="assignment" size={24} />
              </Box>
              <Box sx={{ minWidth: 0, flex: 1 }}>
                <Typography sx={{ fontSize: 16, fontWeight: 600, color: palette.text.primary }}>
                  Patient Interview Form
                </Typography>
                <Typography sx={{ mt: 0.25, fontSize: 13, color: palette.text.secondary }}>
                  <Box component="span" sx={{ fontWeight: 600, color: palette.text.primary }}>Intake Form</Box> ·{' '}
                  {interview.submitted_at
                    ? `Submitted ${formatDate(interview.submitted_at)}`
                    : `Sent ${formatDate(interview.created_at)}`}
                </Typography>
              </Box>
              <Box sx={{ flexShrink: 0 }}>
                <PortalTag
                  label={INTERVIEW_STATUS_LABEL[interview.status]}
                  tone={interview.is_locked ? 'positive' : interview.status === 'SENT' ? 'accent' : 'info'}
                />
              </Box>
            </Box>
            <Typography sx={{ fontSize: 13, color: palette.text.secondary, lineHeight: 1.5 }}>
              Allergies, past conditions and procedures, social history and two short consents.
              About ten minutes — you can save part-way and come back.
            </Typography>
            <Box>
              <CustomButton
                variant={interview.is_locked ? 'outline' : 'primary'}
                onClick={() => navigate('/patient/forms/interview')}
              >
                {interview.is_locked
                  ? 'View form'
                  : interview.status === 'IN_PROGRESS'
                    ? 'Continue form'
                    : 'Start form'}
              </CustomButton>
            </Box>
          </Box>
        </Box>
      )}
    </Box>
  );
}
