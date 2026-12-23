import { Box, Typography } from '@mui/material';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import { CustomButton, InsuranceCardSlot } from '../../../../components/common';
import { getPatientsInsurancesCardRetrieveUrl } from '../../../../sdk/patients';
import type { ChartInsurance, ChartPatient } from '../../types';
import { ChartSection, FieldGrid } from './chart-primitives';
import { cardFacesSx, itemEmptySx } from './patient-chart-styles';
import PermissionGate from '../../../auth/components/permission-gate';
import PolicyEligibilityActions from '../eligibility/policy-eligibility-actions';

/** Insurance Info: one banded card per policy, in coverage order, each with its drawn card faces. */
export default function ProfileInsuranceTab({
  patient,
  onEdit,
  onSetPrimary,
}: {
  patient: ChartPatient;
  onEdit: (policy: ChartInsurance) => void;
  onSetPrimary: (policy: ChartInsurance) => void;
}) {
  if (patient.insurances.length === 0) {
    return (
      <ChartSection title="Insurance">
        <Typography sx={itemEmptySx}>No insurance on file — self-pay.</Typography>
      </ChartSection>
    );
  }
  return (
    <>
      {patient.insurances.map((policy, index) => (
        <ChartSection
          key={policy.uuid || index}
          banded
          fillActions
          title={`${policy.coverageOrder} Insurance`}
          action={
            <>
              <PolicyEligibilityActions patientUuid={patient.uuid} insuranceUuid={policy.uuid} locked={patient.locked} />
              {patient.insurances.length > 1 && policy.coverageOrder !== 'Primary' && (
                <PermissionGate permission="chart.edit_profile">
                  <CustomButton variant="outline" size="sm" disabled={patient.locked} onClick={() => onSetPrimary(policy)}>
                    Set as Primary
                  </CustomButton>
                </PermissionGate>
              )}
              <PermissionGate permission="chart.edit_profile">
                <CustomButton
                  variant="outline"
                  size="sm"
                  icon={<EditOutlinedIcon sx={{ fontSize: 14 }} />}
                  disabled={patient.locked}
                  onClick={() => onEdit(policy)}
                >
                  Edit
                </CustomButton>
              </PermissionGate>
            </>
          }
        >
          <FieldGrid
            fields={[
              { label: 'Insurance name', value: policy.payerName },
              // An "Other" insurer is not in the payer master: its ID is on the policy.
              ...(policy.otherPayerId ? [{ label: 'Payer ID', value: policy.otherPayerId }] : []),
              { label: 'Insurance plan', value: policy.payerType },
              { label: 'Member ID', value: policy.memberId },
              { label: 'Group number', value: policy.groupNumber },
              { label: 'Start & end date', value: policy.dateRange },
              { label: 'Relationship to insured', value: policy.relationship },
              { label: 'Subscriber name', value: policy.subscriberName },
              { label: 'Subscriber date of birth', value: policy.subscriberDob },
              { label: 'Subscriber sex', value: policy.subscriberSex },
              { label: 'Subscriber address', value: policy.subscriberAddress, wide: true },
              { label: 'Office / specialist copay' },
            ]}
          />
          <Box sx={cardFacesSx}>
            <InsuranceCardSlot side="front" url={policy.cardFrontUrl} path={getPatientsInsurancesCardRetrieveUrl(patient.uuid, policy.uuid, 'front')} />
            <InsuranceCardSlot side="back" url={policy.cardBackUrl} path={getPatientsInsurancesCardRetrieveUrl(patient.uuid, policy.uuid, 'back')} />
          </Box>
        </ChartSection>
      ))}
    </>
  );
}
