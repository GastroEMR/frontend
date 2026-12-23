import { signerRelationship, type Signer } from '../../../components/common';
import { detectTimezone } from '../../../lib/timezones';
import { useSchedulingAppointmentsCheckInConsentsCreate } from '../../../sdk/scheduling-check-in';
import { useSchedulingKioskRetrieve, useSchedulingKioskVerifyCreate } from '../../../sdk/scheduling-kiosk';
import type { KioskQueue } from '../../../sdk/schemas';
import type { SignableDocument } from '../../schedule/constants/check-in';

const POLL_MS = 5000;

/**
 * The lobby tablet's side of W2: who to greet (polled every 5 s),
 * the server-side DOB check, and signing with `signed_via: 'kiosk'`.
 */
export function useKiosk() {
  const queue = useSchedulingKioskRetrieve(
    { timezone: detectTimezone() },
    { query: { refetchInterval: POLL_MS } },
  );
  const verify = useSchedulingKioskVerifyCreate();
  const sign = useSchedulingAppointmentsCheckInConsentsCreate();

  return {
    // The endpoint answers `null` when nobody is waiting; the schema cannot say so.
    request: (queue.data?.data ?? null) as KioskQueue | null,
    isLoading: queue.isLoading,
    verify: (appointmentUuid: string, dateOfBirth: string) =>
      verify.mutateAsync({ data: { appointment_uuid: appointmentUuid, date_of_birth: dateOfBirth } }).then((r) => r.data),
    isVerifying: verify.isPending,
    sign: (appointmentUuid: string, document: SignableDocument, signedName: string, signer: Signer) =>
      sign.mutateAsync({
        uuid: appointmentUuid, document,
        data: { signed_name: signedName, signer_type: signer.type, signer_relationship: signerRelationship(signer), esign_agreed: true, signed_via: 'kiosk' },
      }),
    isSigning: sign.isPending,
  };
}
