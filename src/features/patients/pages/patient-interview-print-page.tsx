import { Box } from '@mui/material';
import { useNavigate, useParams } from 'react-router-dom';
import { CustomButton } from '../../../components/common';
import { useSnackbar } from '../../../hooks/use-snackbar';
import { palette } from '../../../theme/palette';
import InterviewPrintSheet from '../components/patient-chart-components/interview-print-sheet';
import { chartSectionPath } from '../hooks/use-chart-section';

/**
 * `/patients/:uuid/interview/print` — a direct link to the same PDF the
 * Forms table's Print action builds, for anyone who lands on the URL
 * itself rather than clicking that action (which prints without ever
 * opening this page — see `InterviewPrintSheet`).
 */
export default function PatientInterviewPrintPage() {
  const navigate = useNavigate();
  const { showError, snackbar } = useSnackbar();
  const { uuid = '' } = useParams<{ uuid: string }>();

  return (
    <Box sx={{ maxWidth: '8.5in', mx: 'auto', p: { xs: 2, md: 4 }, backgroundColor: palette.background.default }}>
      <Box sx={{ display: 'flex', gap: 1.5, mb: 3 }}>
        <CustomButton variant="outline" onClick={() => navigate(chartSectionPath(uuid, 'forms'))}>
          Back to chart
        </CustomButton>
      </Box>
      <InterviewPrintSheet
        uuid={uuid}
        onDone={(ok) => {
          if (!ok) showError('Could not generate the PDF. Please try again.');
        }}
      />
      {snackbar}
    </Box>
  );
}
