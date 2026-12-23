import { useQueryClient } from '@tanstack/react-query';
import { signerRelationship, type Signer } from '../../../components/common';
import { useInvalidatingMutation } from '../../../hooks/use-invalidating-mutation';
import { getPatientsDocumentsListQueryKey, usePatientsDocumentsCreate } from '../../../sdk/patients';
import { useSchedulingAppointmentsRetrieve } from '../../../sdk/scheduling-appointments';
import {
  getSchedulingAppointmentsCheckInRetrieveQueryKey,
  useSchedulingAppointmentsCheckInConsentsCreate,
  useSchedulingAppointmentsCheckInConsentsDestroy,
  useSchedulingAppointmentsCheckInRetrieve,
  useSchedulingAppointmentsCheckInUpdate,
} from '../../../sdk/scheduling-check-in';
import type { AppointmentCheckIn } from '../../../sdk/schemas';
import { invalidateScheduling } from '../data/scheduling-cache';
import type { SignableDocument } from '../constants/check-in';
import type { CheckInValues } from '../validation/check-in-schema';

// ponytail: 5 s polling while a kiosk request is open, not sockets — move to the
// chat socket transport if the lag becomes a complaint.
const KIOSK_POLL_MS = 5000;

/**
 * One procedure appointment's check-in: the booking, the saved answers and
 * signatures, and every write the desk makes to them. The check-in re-reads
 * itself every 5 s only while a kiosk request is open, so signatures made in
 * the lobby appear here without a reload.
 */
export function useCheckIn(uuid: string) {
  const queryClient = useQueryClient();
  const appointment = useSchedulingAppointmentsRetrieve(uuid);
  const checkIn = useSchedulingAppointmentsCheckInRetrieve(uuid, {
    query: {
      refetchInterval: (query) => (query.state.data?.data.kiosk_requested_documents.length ? KIOSK_POLL_MS : false),
    },
  });
  const checkInKey = getSchedulingAppointmentsCheckInRetrieveQueryKey(uuid);

  const save = useSchedulingAppointmentsCheckInUpdate();
  const sign = useInvalidatingMutation(useSchedulingAppointmentsCheckInConsentsCreate, checkInKey);
  const unsign = useInvalidatingMutation(useSchedulingAppointmentsCheckInConsentsDestroy, checkInKey);
  const fileDocument = usePatientsDocumentsCreate();

  return {
    appointment: appointment.data?.data ?? null,
    checkIn: checkIn.data?.data ?? null,
    isLoading: appointment.isPending || checkIn.isPending,
    error: appointment.error ?? checkIn.error,

    /** Autosave (`complete` false — the visit is Checked In) or Confirm (`complete` true — Ready for encounter). */
    save: async (values: CheckInValues, complete = false) => {
      // The form holds '' for "not recorded"; the SDK's unions list the enum values only.
      const answers = values as Pick<AppointmentCheckIn, keyof CheckInValues>;
      const response = await save.mutateAsync({ uuid, data: { ...answers, complete } });
      queryClient.setQueryData(checkInKey, response);
      await invalidateScheduling(queryClient);
      return response.data;
    },
    isSaving: save.isPending,

    // Only reached once the ESIGN box is ticked — the API refuses a signature without it.
    sign: async (document: SignableDocument, signedName: string, signer: Signer) => {
      const response = await sign.mutateAsync({
        uuid, document,
        data: { signed_name: signedName, signer_type: signer.type, signer_relationship: signerRelationship(signer), esign_agreed: true, signed_via: 'desk' },
      });
      // File the consent into the cache now: the pane clears its typed name as this resolves, and
      // waiting for the refetch showed the empty field again before the signed card.
      queryClient.setQueryData(checkInKey, (old: typeof checkIn.data) => old && {
        ...old, data: { ...old.data, consents: [...old.data.consents.filter((c) => c.document !== document), response.data] },
      });
      return response;
    },
    unsign: (document: SignableDocument) => unsign.mutateAsync({ uuid, document }),
    isSigning: sign.isPending || unsign.isPending,

    /** Files a signed consent's PDF in the patient's chart as a Consent Form (W4). */
    fileConsent: async (patientUuid: string, name: string, pdf: Blob) => {
      const file = new File([pdf], `${name}.pdf`, { type: 'application/pdf' });
      await fileDocument.mutateAsync({
        uuid: patientUuid,
        // Multipart upload; the generated type says string (same cast as use-patient-documents).
        data: { name, document_type: 'CONSENT_FORM', file: file as unknown as string },
      });
      await queryClient.invalidateQueries({ queryKey: getPatientsDocumentsListQueryKey(patientUuid) });
    },
  };
}
