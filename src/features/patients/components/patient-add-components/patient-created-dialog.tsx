import { Box, Typography } from '@mui/material';
import CheckIcon from '@mui/icons-material/Check';
import { CustomButton, CustomDialog } from '../../../../components/common';
import {
  createdActionsSx,
  createdBodySx,
  createdCheckSx,
  createdLineSx,
  createdMrnSx,
} from './patient-add-styles';

interface PatientCreatedDialogProps {
  name: string;
  mrn: string;
  onBackToLeads: () => void;
  onViewChart: () => void;
}

/** Lead-conversion landing: confirms the chart exists and shows the issued MRN. */
export default function PatientCreatedDialog({
  name,
  mrn,
  onBackToLeads,
  onViewChart,
}: PatientCreatedDialogProps) {
  return (
    <CustomDialog title="Patient Created Successfully" open onClose={onBackToLeads} width="26rem">
      <Box sx={createdBodySx}>
        <CheckIcon sx={createdCheckSx} />
        <Typography sx={createdLineSx}>
          <strong>{name}</strong> has been added to the patient system.
        </Typography>
        <Box sx={createdMrnSx}>MRN: {mrn}</Box>
        <Box sx={createdActionsSx}>
          <CustomButton variant="outline" size="md" onClick={onBackToLeads}>
            Back to Leads
          </CustomButton>
          <CustomButton size="md" onClick={onViewChart}>
            View Patient Chart
          </CustomButton>
        </Box>
      </Box>
    </CustomDialog>
  );
}
