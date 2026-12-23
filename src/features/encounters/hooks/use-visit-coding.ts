import { useQueryClient } from '@tanstack/react-query';
import { apiErrorCode } from '../../../lib/api-error';
import {
  getEncountersAppointmentsCodingRetrieveQueryKey,
  useEncountersAppointmentsCodingRetrieve,
  useEncountersAppointmentsCodingUpdate,
} from '../../../sdk/encounters';
import type { VisitCodingWrite } from '../../../sdk/schemas';

/**
 * The visit's billing codes (diagnoses + charge lines). They belong to the appointment, whichever note the
 * visit is written in, so they are read and replaced by the appointment's uuid. `hidden` when the server
 * answers `no_appointment` (a procedure day — its report carries the codes).
 */
export function useVisitCoding(appointmentUuid: string) {
  const queryClient = useQueryClient();
  const key = getEncountersAppointmentsCodingRetrieveQueryKey(appointmentUuid);
  const query = useEncountersAppointmentsCodingRetrieve(appointmentUuid, { query: { enabled: Boolean(appointmentUuid) } });
  const update = useEncountersAppointmentsCodingUpdate();

  return {
    coding: query.data?.data ?? null,
    hidden: !appointmentUuid || apiErrorCode(query.error) === 'no_appointment',
    isLoading: Boolean(appointmentUuid) && query.isPending,
    error: query.error,
    save: async (data: VisitCodingWrite) => {
      const response = await update.mutateAsync({ uuid: appointmentUuid, data });
      queryClient.setQueryData(key, response);
    },
  };
}
