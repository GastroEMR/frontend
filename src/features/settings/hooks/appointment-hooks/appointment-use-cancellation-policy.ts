import { useQueryClient } from '@tanstack/react-query';
import {
  getSettingsAvailabilityCancellationPolicyRetrieveQueryKey,
  useSettingsAvailabilityCancellationPolicyPartialUpdate,
  useSettingsAvailabilityCancellationPolicyRetrieve,
} from '../../../../sdk/settings-cancellation-policy';
import type { CancellationPolicy as ApiCancellationPolicy } from '../../../../sdk/schemas';
import { useSnackbar } from '../../../../hooks/use-snackbar';
import { describeApiError } from '../../../../lib/api-error';
import type { CancellationFeeKind, CancellationPolicy, CancellationWindowUnit } from '../../types';

const fromApi = (row: ApiCancellationPolicy): CancellationPolicy => ({
  window: row.window,
  windowUnit: row.window_unit as CancellationWindowUnit,
  fee: row.fee,
  feeKind: row.fee_kind as CancellationFeeKind,
});

const toApiBody = (policy: CancellationPolicy) => ({
  window: policy.window,
  window_unit: policy.windowUnit,
  fee: policy.fee,
  fee_kind: 'amount' as const, // dollars only
});

/** The practice's one cancellation policy, backed by the singleton endpoint. */
export function useCancellationPolicy() {
  const queryClient = useQueryClient();
  const { showSuccess, showError, snackbar } = useSnackbar();

  const query = useSettingsAvailabilityCancellationPolicyRetrieve();
  const patch = useSettingsAvailabilityCancellationPolicyPartialUpdate();

  /** Toasts either way; resolves `true` only when the server took the change. */
  const save = async (policy: CancellationPolicy) => {
    try {
      await patch.mutateAsync({ data: toApiBody(policy) });
    } catch (error) {
      showError(describeApiError(error, 'The cancellation policy could not be saved.'));
      return false;
    }
    await queryClient.invalidateQueries({
      queryKey: getSettingsAvailabilityCancellationPolicyRetrieveQueryKey(),
    });
    showSuccess('Cancellation policy saved.');
    return true;
  };

  return {
    policy: query.data && fromApi(query.data.data),
    isLoading: query.isLoading,
    loadError:
      query.error && describeApiError(query.error, 'The cancellation policy could not be loaded.'),
    isSaving: patch.isPending,
    save,
    snackbar,
  };
}
