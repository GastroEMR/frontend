import { useState } from 'react';
import { Box } from '@mui/material';
import CreditCardOutlinedIcon from '@mui/icons-material/CreditCardOutlined';
import HistoryOutlinedIcon from '@mui/icons-material/HistoryOutlined';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm, type Path } from 'react-hook-form';
import { CustomDrawer, DrawerFormFooter } from '../../../../components/common';
import { describeApiError } from '../../../../lib/api-error';
import { applyServerFieldErrors } from '../../../../lib/form-errors';
import type { PatientDetail } from '../../../../sdk/schemas';
import { COVERAGE_ORDER_OPTIONS } from '../../constants/patient-add-constants';
import type { ApiPolicy, PatientDetailRelations } from '../../types';
import { emptyPolicy, patientPolicySchema, type PatientAddValues } from '../patient-add-components/patient-add-schema';
import { draftToFormValues, fromApiPolicy, toApiPolicy, withCardImages } from '../patient-add-components/patient-form-mappers';
import { getPatientsInsurancesCardRetrieveUrl } from '../../../../sdk/patients';
import AddSectionCard from '../patient-add-components/add-section-card';
import PolicyFields from '../patient-add-components/policy-fields';
import EligibilityHistory from '../eligibility/eligibility-history';
import { drawerFormSx, drawerScrollerSx, drawerStackSx } from './patient-chart-styles';

/** API field → form path, for the rejections the server names. */
const FIELD_PATHS: Record<string, Path<PatientAddValues>> = {
  payer_uuid: 'policies.0.payerUuid', coverage_order: 'policies.0.coverageOrder',
  member_id: 'policies.0.memberId', group_number: 'policies.0.groupNumber',
  effective_start: 'policies.0.effectiveStart', effective_end: 'policies.0.effectiveEnd',
  relationship_to_insured: 'policies.0.relationshipToInsured', relationship_other: 'policies.0.relationshipOther',
  subscriber_first_name: 'policies.0.subscriberFirst', subscriber_last_name: 'policies.0.subscriberLast',
  subscriber_dob: 'policies.0.subscriberDob', subscriber_sex: 'policies.0.subscriberSex',
  subscriber_line1: 'policies.0.subscriberAddress1', subscriber_line2: 'policies.0.subscriberAddress2',
  subscriber_city: 'policies.0.subscriberCity', subscriber_state: 'policies.0.subscriberState',
  subscriber_zip: 'policies.0.subscriberZip',
};

interface InsuranceFormDrawerProps {
  detail: PatientDetail;
  /** The policy being edited; absent for Add Insurance. */
  policy?: ApiPolicy;
  onClose: () => void;
  onSave: (body: ReturnType<typeof toApiPolicy>) => Promise<unknown>;
  isSaving: boolean;
}

/**
 * Add / edit one policy from the chart, with the Add Patient form's own
 * `PolicyFields`. That block reads the patient's name, DOB and sex off the
 * form for a "Self" subscriber, so the form holds the whole record
 * (`draftToFormValues`) and this drawer edits `policies[0]` of it.
 */
export default function InsuranceFormDrawer({ detail, policy, onClose, onSave, isSaving }: InsuranceFormDrawerProps) {
  const [submitError, setSubmitError] = useState<string | null>(null);
  const existing = (detail as unknown as PatientDetailRelations).insurances ?? [];
  const { control, handleSubmit, setValue, setError } = useForm<PatientAddValues>({
    resolver: zodResolver(patientPolicySchema),
    defaultValues: {
      ...draftToFormValues(detail),
      hasInsurance: 'Yes',
      policies: [
        policy
          ? fromApiPolicy(policy)
          : emptyPolicy({ coverageOrder: COVERAGE_ORDER_OPTIONS[existing.length] ?? '' }),
      ],
    },
    mode: 'onTouched',
  });

  const submit = handleSubmit(async (values) => {
    setSubmitError(null);
    try {
      await onSave(toApiPolicy((await withCardImages(values)).policies[0]));
    } catch (error) {
      const allPlaced = applyServerFieldErrors(error, setError, (field) => FIELD_PATHS[field] ?? null);
      setSubmitError(allPlaced ? null : describeApiError(error, 'The insurance could not be saved. Please try again.'));
    }
  });

  return (
    <CustomDrawer
      open
      title={policy ? 'Edit Insurance' : 'Add Insurance'}
      onClose={onClose}
      drawerWidth={{ xs: '100vw', sm: '92vw', md: '52rem' }}
    >
      <Box component="form" onSubmit={submit} noValidate sx={drawerFormSx}>
        <Box sx={drawerScrollerSx}>
          <Box sx={drawerStackSx}>
            {/* Framed like the Edit Patient drawer's sections and the Add
                Patient page's Insurance card, so the three read as one form. */}
            <AddSectionCard title="Insurance Details" icon={<CreditCardOutlinedIcon />} tone="info">
              <PolicyFields
                control={control}
                index={0}
                setValue={setValue}
                hideHead
                cardPath={policy ? (side) => getPatientsInsurancesCardRetrieveUrl(detail.uuid, policy.uuid, side) : undefined}
              />
            </AddSectionCard>
            {policy && (
              <AddSectionCard title="Eligibility History" icon={<HistoryOutlinedIcon />} tone="info">
                <EligibilityHistory patientUuid={detail.uuid} insuranceUuid={policy.uuid} />
              </AddSectionCard>
            )}
          </Box>
        </Box>
        <DrawerFormFooter
          error={submitError}
          isSaving={isSaving}
          saveLabel={policy ? 'Save changes' : 'Add Insurance'}
          onCancel={onClose}
        />
      </Box>
    </CustomDrawer>
  );
}
