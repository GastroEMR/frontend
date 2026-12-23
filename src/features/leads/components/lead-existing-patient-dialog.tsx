import { Box, Typography } from '@mui/material';
import { CustomButton, CustomDialog } from '../../../components/common';
import { formatPhone } from '../../../lib/formatters';
import { fullName } from '../data/leads-mock-data';
import type { DirectoryPatient, Lead } from '../types';
import { formatDob } from './lead-format';
import {
  existingActionsSx,
  existingBodySx,
  existingLeadLineSx,
  matchCardSx,
  matchGridSx,
  matchLabelSx,
  matchValueSx,
} from './lead-existing-patient-dialog-styles';

interface LeadExistingPatientDialogProps {
  lead: Lead;
  matches: DirectoryPatient[];
  onCancel: () => void;
  /** "View Chart" — open the matched patient's chart. */
  onViewChart: (patient: DirectoryPatient) => void;
  /** "This is them" — link the lead to this existing chart. Omitted while no
   * link-existing endpoint exists; the button hides rather than lie. */
  onLink?: (patient: DirectoryPatient) => void;
  /** "Not them" — onboard as a brand-new patient. */
  onNew: () => void;
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <Box>
      <Typography sx={matchLabelSx}>{label}</Typography>
      <Typography sx={matchValueSx}>{value}</Typography>
    </Box>
  );
}

/**
 * The duplicate check, offered BEFORE onboarding rather than as a warning
 * after: a returning patient filling in the website form is the ordinary case,
 * and a second chart for them is the one outcome that must not happen.
 */
export default function LeadExistingPatientDialog({
  lead,
  matches,
  onCancel,
  onViewChart,
  onLink,
  onNew,
}: LeadExistingPatientDialogProps) {
  return (
    <CustomDialog title="This may already be a patient" open onClose={onCancel} width="38rem">
      <Box sx={existingBodySx}>
        <Typography sx={existingLeadLineSx}>
          {fullName(lead)} looks like somebody already on file. Link the enquiry to their chart,
          or onboard them as a new patient.
        </Typography>

        {matches.map((patient) => (
          <Box key={patient.mrn} sx={matchCardSx}>
            <Box sx={matchGridSx}>
              <Field label="Patient" value={patient.name} />
              <Field label="DOB" value={formatDob(patient.dob)} />
              <Field label="MRN" value={patient.mrn} />
              <Field label="Phone" value={formatPhone(patient.phone)} />
            </Box>
            <Box sx={{ display: 'flex', gap: 1, flexShrink: 0 }}>
              <CustomButton variant="outline" size="sm" onClick={() => onViewChart(patient)}>
                View Chart
              </CustomButton>
              {onLink && (
                <CustomButton variant="primary" size="sm" onClick={() => onLink(patient)}>
                  This is them
                </CustomButton>
              )}
            </Box>
          </Box>
        ))}

        <Box sx={existingActionsSx}>
          <CustomButton variant="outline" size="md" onClick={onCancel}>
            Cancel
          </CustomButton>
          <CustomButton variant="outline" size="md" onClick={onNew}>
            Not them — onboard as new
          </CustomButton>
        </Box>
      </Box>
    </CustomDialog>
  );
}
