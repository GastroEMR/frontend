import { useState } from 'react';
import { Box, Stack, Typography } from '@mui/material';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm, useWatch, type Path } from 'react-hook-form';
import { ConfirmationPopUp, CustomCheckbox, CustomDrawer, DrawerFormFooter } from '../../../../components/common';
import { mutator } from '../../../../api/sdk-mutator';
import { useInvalidatingMutation } from '../../../../hooks/use-invalidating-mutation';
import { describeApiError } from '../../../../lib/api-error';
import { applyServerFieldErrors } from '../../../../lib/form-errors';
import {
  getPatientsListQueryKey,
  getPatientsRetrieveQueryKey,
  usePatientsPartialUpdate,
} from '../../../../sdk/patients';
import type { PatientDetail } from '../../../../sdk/schemas';
import AdditionalDetailsSection from '../patient-add-components/additional-details-section';
import GuarantorSection from '../patient-add-components/guarantor-section';
import InformationSharingSection from '../patient-add-components/information-sharing-section';
import PatientBasicsSection from '../patient-add-components/patient-basics-section';
import { isMinor, patientProfileSchema, type PatientAddValues } from '../patient-add-components/patient-add-schema';
import {
  emailReplaced,
  draftToFormValues,
  relationsToRows,
  toGuarantorPayload,
  toProfilePayload,
  toRelationsPayload,
} from '../patient-add-components/patient-form-mappers';
import PharmaciesSection from '../patient-add-components/pharmacies-section';
import ProvidersSection from '../patient-add-components/providers-section';
import SupportPersonsSection from '../patient-add-components/support-persons-section';
import { refusedSupportPhones } from '../patient-add-components/support-person-schema';
import { drawerFormSx, drawerScrollerSx, drawerStackSx } from './patient-chart-styles';

/** API field → form path, for the rejections the server names. */
const FIELD_PATHS: Record<string, Path<PatientAddValues>> = {
  first_name: 'firstName', last_name: 'lastName', email: 'email', dob: 'dob',
  birth_sex: 'birthSex', ssn: 'ssn', mobile_phone: 'mobilePhone', home_phone: 'homePhone',
  work_phone: 'workPhone', preferred_language: 'language', patient_type: 'patientType',
  nationality: 'nationality', status: 'patientStatus',
};

interface EditPatientDrawerProps {
  detail: PatientDetail;
  onClose: () => void;
  onSaved: () => void;
}

/**
 * Edit Info: the Profile Info block of the chart — support persons,
 * providers and pharmacies included — in the Add Patient form's own
 * sections. Mounted only while open, so `defaultValues` is read fresh from
 * the record each time — no prefill hook needed.
 */
export default function EditPatientDrawer({ detail, onClose, onSaved }: EditPatientDrawerProps) {
  const [submitError, setSubmitError] = useState<string | null>(null);
  // The list sections edit outside the form, as on Add Patient; each is sent
  // whole and replaces what the chart holds.
  const [pharmacies, setPharmacies] = useState(() => relationsToRows(detail).pharmacies);
  const [providers, setProviders] = useState(() => relationsToRows(detail).providers);
  const [supportPersons, setSupportPersons] = useState(() => relationsToRows(detail).supportPersons);
  const [refusedPhones, setRefusedPhones] = useState<string[]>([]);
  /** Values held while the desk answers "Inform the patient?" about a replaced email. */
  const [emailPrompt, setEmailPrompt] = useState<PatientAddValues | null>(null);
  /** Inside that prompt, for a portal already Active: also mail a password reset. */
  const [sendReset, setSendReset] = useState(false);
  const portalActive = detail.portal_status === 'active';
  // The Add Patient value type, so its sections mount as-is — the profile and
  // guarantor rules; policies have their own drawer.
  const { control, handleSubmit, setValue, setError } = useForm<PatientAddValues>({
    resolver: zodResolver(patientProfileSchema),
    defaultValues: draftToFormValues(detail),
    mode: 'onTouched',
  });
  // Same test as Add Patient: the Guarantor section follows the DOB (KAN-703).
  const showGuarantor = isMinor(useWatch({ control, name: 'dob' }));
  const mutation = useInvalidatingMutation(usePatientsPartialUpdate, [
    getPatientsRetrieveQueryKey(detail.uuid),
    getPatientsListQueryKey(),
  ]);

  type EmailMails = { notify: boolean; reset: boolean };
  const payloadOf = (values: PatientAddValues, mails: EmailMails = { notify: false, reset: false }) => ({
    ...toProfilePayload(values),
    // An adult is their own guarantor: null clears one saved while the DOB said minor.
    ...(isMinor(values.dob) ? toGuarantorPayload(values) : { guarantor: null }),
    ...toRelationsPayload({ pharmacies, providers, supportPersons }),
    // No mail about a replaced email unless the desk said Yes.
    ...(mails.notify ? { notify_email_change: true } : {}),
    ...(mails.notify && mails.reset ? { send_password_reset: true } : {}),
  });

  const showRefusal = (error: unknown) => {
    setRefusedPhones(refusedSupportPhones(error, supportPersons));
    const allPlaced = applyServerFieldErrors(error, setError, (field) => FIELD_PATHS[field] ?? null);
    setSubmitError(allPlaced ? null : describeApiError(error, 'The patient could not be saved. Please try again.'));
  };

  const save = async (values: PatientAddValues, mails?: EmailMails) => {
    setSubmitError(null);
    try {
      await mutation.mutateAsync({ uuid: detail.uuid, data: payloadOf(values, mails) });
      setEmailPrompt(null);
      onSaved();
    } catch (error) {
      setEmailPrompt(null);
      showRefusal(error);
    }
  };

  // A replaced email asks "Inform the patient?" first — but only once the API would take the edit: the same PATCH
  // with `validate_only` (nothing saved, mailed or logged), so "Email already exists." is on the field before any popup.
  const [checking, setChecking] = useState(false);
  const submit = handleSubmit(async (values) => {
    if (!emailReplaced(detail, values.email)) return save(values);
    setSubmitError(null);
    setChecking(true);
    try {
      // TODO(sdk:gen): the generated PATCH takes no `validate_only` yet; swap in its params once regenerated.
      await mutator(`/api/patients/${detail.uuid}/?validate_only=1`, {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payloadOf(values)),
      });
    } catch (error) {
      showRefusal(error);
      return;
    } finally {
      setChecking(false);
    }
    setSendReset(false);
    setEmailPrompt(values);
  });

  return (
    <CustomDrawer open title="Edit Patient Info" onClose={onClose} drawerWidth={{ xs: '100vw', sm: '92vw', md: '52rem' }}>
      <Box component="form" onSubmit={submit} noValidate sx={drawerFormSx}>
        <Box sx={drawerScrollerSx}>
          <Box sx={drawerStackSx}>
            <PatientBasicsSection control={control} />
            <AdditionalDetailsSection control={control} setValue={setValue} />
            <InformationSharingSection control={control} />
            {showGuarantor && <GuarantorSection control={control} />}
            <SupportPersonsSection rows={supportPersons} onChange={setSupportPersons} refusedPhones={refusedPhones} />
            <ProvidersSection rows={providers} onChange={setProviders} />
            <PharmaciesSection rows={pharmacies} onChange={setPharmacies} />
          </Box>
        </Box>
        <DrawerFormFooter error={submitError} isSaving={mutation.isPending || checking} saveLabel="Save changes" onCancel={onClose} />
      </Box>
      <ConfirmationPopUp
        open={emailPrompt !== null}
        title="Inform Patient About Email Update?"
        message={
          <Stack spacing={1.5}>
            <Typography variant="body2">
              {`The email changed to ${emailPrompt?.email ?? ''}. Do you want to email the patient that their email address was updated?`}
              {portalActive
                ? ' Their portal password keeps working with the new email.'
                : ' Their portal invite will be sent again to the new email.'}
            </Typography>
            {portalActive && (
              <CustomCheckbox
                checked={sendReset}
                onChange={setSendReset}
                disabled={mutation.isPending}
                label="Also send a password reset link"
              />
            )}
          </Stack>
        }
        confirmLabel="Yes, inform patient"
        cancelLabel="No, just save"
        loading={mutation.isPending}
        onConfirm={() => emailPrompt && void save(emailPrompt, { notify: true, reset: sendReset })}
        onCancel={() => emailPrompt && void save(emailPrompt)}
        onClose={() => setEmailPrompt(null)}
      />
    </CustomDrawer>
  );
}
