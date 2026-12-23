import { useState } from 'react';
import { CustomButton } from '../../../../components/common';
import { useSnackbar } from '../../../../hooks/use-snackbar';
import type { EligibilityCheckResponse } from '../../../../sdk/schemas';
import PermissionGate from '../../../auth/components/permission-gate';
import { useCan } from '../../../auth/hooks/use-permissions';
import { useEligibilityCheck, useLatestPolicyEligibility } from '../../hooks/use-eligibility-checks';
import { useEligibilityWithProvider } from '../../hooks/use-eligibility-with-provider';
import EligibilityResultDialog from './eligibility-result-dialog';

/** Mirrors the API: running a check is ESTIMATE_CODES; reading checks also lets a biller in. */
const CHECK_CODES = ['schedule.run_eligibility_check', 'patients.check_eligibility'];
const VIEW_CODES = [...CHECK_CODES, 'billing.generate_claim'];

interface PolicyEligibilityActionsProps {
  patientUuid: string;
  insuranceUuid: string;
  /** A locked (not Active) chart may still read its report but not run a new check. */
  locked?: boolean;
}

/** Check Eligibility and View Report (the newest answer) for one saved policy in the chart. */
export default function PolicyEligibilityActions({ patientUuid, insuranceUuid, locked }: PolicyEligibilityActionsProps) {
  const { latest } = useLatestPolicyEligibility(patientUuid, insuranceUuid, useCan(VIEW_CODES));
  const { showError, snackbar } = useSnackbar();
  const [report, setReport] = useState<EligibilityCheckResponse | null>(null);
  // For the patient's upcoming appointment with its provider; refused, or no appointment: Change Provider.
  const run = useEligibilityWithProvider({ run: useEligibilityCheck(), onResult: setReport, onError: showError });

  const checkEligibility = () => run.check({ patient: patientUuid, insurance: insuranceUuid });

  return (
    <>
      <PermissionGate permission={CHECK_CODES}>
        <CustomButton
          variant="outline"
          size="sm"
          disabled={locked || !insuranceUuid}
          loading={run.isPending}
          onClick={() => void checkEligibility()}
        >
          Check Eligibility
        </CustomButton>
      </PermissionGate>
      <PermissionGate permission={VIEW_CODES}>
        <CustomButton
          variant="outline"
          size="sm"
          disabled={!latest}
          onClick={() => setReport(latest)}
        >
          View Report
        </CustomButton>
      </PermissionGate>
      <EligibilityResultDialog open={run.isPending || report !== null} check={report} onClose={() => setReport(null)} />
      {run.providerDialog}
      {snackbar}
    </>
  );
}
