import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useLocation } from 'react-router-dom';
import { CustomButton, MaterialSymbol, signerRelationship } from '../../../../components/common';
import { getEncountersProcedureRetrieveQueryKey } from '../../../../sdk/encounters';
import { useSchedulingAppointmentsCheckInConsentsCreate, useSchedulingAppointmentsCheckInRetrieve } from '../../../../sdk/scheduling-check-in';
import type { EncounterDetail } from '../../../../sdk/schemas';
import { getKioskLock } from '../../../../lib/kiosk-lock';
import { useKioskAccess } from '../../../auth/hooks/use-permissions';
import { KioskConsentFlow } from '../../../schedule';
import { MSG } from '../../constants/messages';

/**
 * The check-in screen's Kiosk mode, for the procedure consent: this browser turns to the patient,
 * who signs full screen. It files the check-in consent (signed via the kiosk), so the encounter is re-read and
 * the quote shows the mark. The check-in is read only once Kiosk mode is pressed.
 */
export default function KioskModeButton({ encounter, onSuccess }: { encounter: EncounterDetail; onSuccess: (message: string) => void }) {
  const queryClient = useQueryClient();
  const kioskAccess = useKioskAccess();
  // KAN-1906: a reload while the patient had the device reopens their signing screen, not the staff's.
  const { pathname } = useLocation();
  const [open, setOpen] = useState(() => getKioskLock() === pathname);
  const checkIn = useSchedulingAppointmentsCheckInRetrieve(encounter.appointment, { query: { enabled: open } });
  const sign = useSchedulingAppointmentsCheckInConsentsCreate();
  const row = checkIn.data?.data;
  const consent = row?.documents.find((d) => d.code === 'procedure');

  if (!kioskAccess) return null;
  return (
    <>
      <CustomButton variant="outline" size="sm" icon={<MaterialSymbol name="assignment" size={16} />} loading={open && checkIn.isPending} onClick={() => setOpen(true)}>
        Kiosk mode
      </CustomButton>
      {open && row && consent && (
        <KioskConsentFlow
          firstName={encounter.patient.name.split(' ')[0]}
          documents={[consent]}
          esignNotice={row.esign_notice}
          busy={sign.isPending}
          patientIsMinor={row.patient_is_minor}
          onSign={(document, signedName, signer) => sign.mutateAsync({
            uuid: encounter.appointment, document,
            data: { signed_name: signedName, signer_type: signer.type, signer_relationship: signerRelationship(signer), esign_agreed: true, signed_via: 'kiosk' },
          })}
          onFinished={() => {
            setOpen(false);
            void queryClient.invalidateQueries({ queryKey: getEncountersProcedureRetrieveQueryKey(encounter.uuid) });
            onSuccess(MSG.consentSigned);
          }}
          lockOnFinish
          exitLabel="Exit kiosk mode"
          onExit={() => setOpen(false)}
        />
      )}
    </>
  );
}
