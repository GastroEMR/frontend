import { useState } from 'react';
import { Box, Skeleton, Typography } from '@mui/material';
import { CustomButton } from '../../../../components/common';
import { formatDate } from '../../../../lib/formatters';
import type { EligibilityCheckResponse } from '../../../../sdk/schemas';
import { useCan } from '../../../auth/hooks/use-permissions';
import {
  EligibilityResultDialog, EligibilityStatusLine, useEligibilityCheck, useEligibilityWithProvider, useLatestPolicyEligibility,
} from '../../../patients';
import { mutedTextSx } from '../claims/claim-editor-styles';

/** Who may run the check: the API's `ELIGIBILITY_CHECK_CODES` (a biller creating the secondary claim included). */
const CHECK_CODES = ['billing.generate_claim', 'patients.check_eligibility', 'schedule.run_eligibility_check'];

/**
 * Process with Secondary: the secondary policy asked of the payer for the claim's date of service before the balance
 * goes to it — "Check secondary eligibility (again)", the answer's chip and when it was checked, and its report.
 */
export default function SecondaryEligibility({ patientUuid, insuranceUuid, serviceDate, appointmentUuid, onError }: {
  patientUuid: string;
  /** The secondary policy in force on the DOS (its last check shows); blank when unknown. */
  insuranceUuid: string;
  serviceDate: string;
  /** The claim's visit: the check runs with its provider. */
  appointmentUuid?: string;
  onError: (message: string) => void;
}) {
  const canCheck = useCan(CHECK_CODES);
  const { latest, isLoading } = useLatestPolicyEligibility(patientUuid, insuranceUuid, canCheck);
  const [checked, setChecked] = useState<EligibilityCheckResponse | null>(null);
  const [report, setReport] = useState<EligibilityCheckResponse | null>(null);
  const shown = checked ?? latest;
  // The claim's visit's provider; refused (or no visit), the biller picks one.
  const run = useEligibilityWithProvider({
    run: useEligibilityCheck(),
    onResult: (data) => { setChecked(data); setReport(data); },
    onError,
  });
  const check = () => run.check({ patient: patientUuid, coverage_order: 'SECONDARY', date: serviceDate, appointment: appointmentUuid });

  // A role that may not check sees nothing here; Process with Secondary still works.
  if (!canCheck) return null;
  return (
    <>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, flexWrap: 'wrap', mb: 1.5 }}>
        <CustomButton variant="outline" size="sm" loading={run.isPending} onClick={() => void check()}>
          {shown ? 'Check secondary eligibility again' : 'Check secondary eligibility'}
        </CustomButton>
        {shown ? (
          <>
            <EligibilityStatusLine check={shown} />
            <CustomButton variant="text" size="sm" onClick={() => setReport(shown)}>View Report</CustomButton>
          </>
        ) : isLoading ? (
          <Skeleton variant="text" width={180} />
        ) : (
          <Typography sx={mutedTextSx}>Not checked yet for {formatDate(serviceDate)}.</Typography>
        )}
      </Box>
      <EligibilityResultDialog open={run.isPending || report !== null} check={report} onClose={() => setReport(null)} />
      {run.providerDialog}
    </>
  );
}
