import { useQueryClient } from '@tanstack/react-query';
import {
  getPatientsListQueryKey,
  getPatientsRetrieveQueryKey,
  usePatientsPartialUpdate,
} from '../../../sdk/patients';
import { getApiErrorMessage } from '../../../api/error-message';
import { useSnackbar } from '../../../hooks/use-snackbar';
import type { PatientStatus } from '../types';

/**
 * Archived is not one end of the Active / Inactive switch: an archived chart
 * shows its chip and is brought back with "Restore" (`profile-module.tsx`).
 */
export const isTogglableStatus = (status: PatientStatus) => status !== 'Archived';

/**
 * The directory's Active / Inactive switch.
 *
 * `PATCH /api/patients/<uuid>/` moves the chart AND the patient's portal login
 * together — an inactive patient signing in is told to contact the practice.
 * That is worth a confirmation toast rather than a silent row change: the
 * consequence lands in somebody else's inbox, not on this screen.
 *
 * No optimistic update. The row is re-read from the server after the write, so
 * what the table shows is what the chart says — a status that has to agree with
 * a login flag is not one to paint before it has been accepted.
 */
const STATUS_TOAST: Record<PatientStatus, string> = {
  Active: 'Patient reactivated. They can sign in to the portal again.',
  Inactive: 'Patient marked inactive. They can no longer sign in to the portal.',
  Archived: 'Patient archived. They can no longer sign in to the portal.',
};

export function usePatientStatusToggle() {
  const queryClient = useQueryClient();
  const { showSuccess, showError, snackbar } = useSnackbar();

  const mutation = usePatientsPartialUpdate({
    mutation: {
      onSuccess: (response, variables) => {
        if (response.status !== 200) {
          showError('Could not change this patient’s status. Please try again.');
          return;
        }
        void queryClient.invalidateQueries({ queryKey: getPatientsListQueryKey() });
        // The chart reads the same row through the retrieve key.
        void queryClient.invalidateQueries({ queryKey: getPatientsRetrieveQueryKey(variables.uuid) });
        showSuccess(STATUS_TOAST[variables.data.status as PatientStatus] ?? 'Patient status updated.');
      },
      onError: (error) =>
        showError(
          getApiErrorMessage(error, 'Could not change this patient’s status. Please try again.'),
        ),
    },
  });

  /**
   * Moves the chart to `status`. The label the table already renders, which the
   * serializer accepts alongside the stored value — no second vocabulary to keep in step.
   */
  const setStatus = (uuid: string, status: PatientStatus) => mutation.mutate({ uuid, data: { status } });

  /** Flips Active <-> Inactive — the directory row and the chart both call this. */
  const toggle = (uuid: string, status: PatientStatus) => setStatus(uuid, status === 'Active' ? 'Inactive' : 'Active');

  return {
    toggle,
    setStatus,
    /**
     * The row with a write in flight, so only that switch is disabled. Read off
     * the mutation's own variables rather than tracked in state — TanStack
     * already holds it, and a second copy is a second thing to reset.
     */
    pendingId: mutation.isPending ? mutation.variables?.uuid : undefined,
    snackbar,
  };
}
