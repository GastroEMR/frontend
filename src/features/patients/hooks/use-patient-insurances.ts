import {
  getPatientsRetrieveQueryKey,
  usePatientsInsurancesCreate,
  usePatientsInsurancesDestroy,
  usePatientsInsurancesPartialUpdate,
} from '../../../sdk/patients';
import { useQueryClient } from '@tanstack/react-query';
import type { PatchedPatientInsurance, PatientInsurance } from '../../../sdk/schemas';
import { useInvalidatingMutation } from '../../../hooks/use-invalidating-mutation';

/**
 * Writes to `/api/patients/<uuid>/insurances/`. The chart reads its policies
 * off the patient detail, so every write refreshes that key — and billing's,
 * whose claims, unbilled visits and invoices show the patient's coverage too.
 */
export function usePatientInsurances(patientUuid: string) {
  const queryClient = useQueryClient();
  const detailKey = getPatientsRetrieveQueryKey(patientUuid);
  // A claim is cached per uuid, so billing is refreshed by prefix, not by key.
  const refreshBilling = <T,>(result: T) => {
    void queryClient.invalidateQueries({ predicate: (query) => String(query.queryKey[0]).startsWith('/api/billing/') });
    return result;
  };
  const createMutation = useInvalidatingMutation(usePatientsInsurancesCreate, detailKey);
  const updateMutation = useInvalidatingMutation(usePatientsInsurancesPartialUpdate, detailKey);
  const removeMutation = useInvalidatingMutation(usePatientsInsurancesDestroy, detailKey);

  const update = (policyUuid: string, body: PatchedPatientInsurance) =>
    updateMutation.mutateAsync({ uuid: patientUuid, policyUuid, data: body }).then(refreshBilling);

  return {
    create: (body: PatientInsurance) => createMutation.mutateAsync({ uuid: patientUuid, data: body }).then(refreshBilling),
    update,
    // The label, as everywhere else on the form; the server swaps ranks.
    setPrimary: (policyUuid: string) => update(policyUuid, { coverage_order: 'Primary' }),
    remove: (policyUuid: string) => removeMutation.mutateAsync({ uuid: patientUuid, policyUuid }).then(refreshBilling),
    isSaving: createMutation.isPending || updateMutation.isPending || removeMutation.isPending,
  };
}
