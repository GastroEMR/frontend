import { useState } from 'react';
import { Box, IconButton, Skeleton, Typography } from '@mui/material';
import ArrowBackIosNewIcon from '@mui/icons-material/ArrowBackIosNew';
import PersonAddAlt1Icon from '@mui/icons-material/PersonAddAlt1';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm, useWatch } from 'react-hook-form';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { CardSkeleton, ConfirmationPopUp, CustomButton } from '../../../components/common';
import { useInvalidatingMutation } from '../../../hooks/use-invalidating-mutation';
import { useSnackbar } from '../../../hooks/use-snackbar';
import { apiErrorCode, describeApiError } from '../../../lib/api-error';
import { palette } from '../../../theme/palette';
import {
  getLeadsListQueryKey,
  getLeadsOpenCountRetrieveQueryKey,
  useLeadsRetrieve,
} from '../../../sdk/leads';
import {
  getPatientsListQueryKey,
  usePatientsCreate,
  usePatientsRetrieve,
} from '../../../sdk/patients';
import type { Lead as ApiLead, PatientDetail } from '../../../sdk/schemas';
import AdditionalDetailsSection from '../components/patient-add-components/additional-details-section';
import GuarantorSection from '../components/patient-add-components/guarantor-section';
import InformationSharingSection from '../components/patient-add-components/information-sharing-section';
import InsuranceSection from '../components/patient-add-components/insurance-section';
import {
  emptyPatientAddValues,
  isMinor,
  patientAddSchema,
  type PatientAddValues,
} from '../components/patient-add-components/patient-add-schema';
import {
  buildDraftPayload,
  buildPayload,
  withCardImages,
  draftToFormValues,
  relationsToRows,
} from '../components/patient-add-components/patient-form-mappers';
import { leadStripSx } from '../components/patient-add-components/patient-add-styles';
import PatientBasicsSection from '../components/patient-add-components/patient-basics-section';
import PatientCreatedDialog from '../components/patient-add-components/patient-created-dialog';
import PharmaciesSection from '../components/patient-add-components/pharmacies-section';
import ProvidersSection from '../components/patient-add-components/providers-section';
import SupportPersonsSection from '../components/patient-add-components/support-persons-section';
import { refusedSupportPhones } from '../components/patient-add-components/support-person-schema';
import { footNoteSx, footSx, headSx, loadErrorSx, pageSx, scrollRegionSx, titleSx } from './patient-add-page-styles';
import { formatDate } from '../../../lib/formatters';

/**
 * Gate: with `?lead=` the form must not mount until the lead — and, when the
 * lead points at a saved draft, that draft — has loaded. react-hook-form
 * reads `defaultValues` exactly once, so a late prefill would be lost.
 * Without the parameter the form mounts immediately. A failed load says so
 * and offers a retry — never a blank page.
 */
export default function PatientAddPage() {
  const [searchParams] = useSearchParams();
  const leadUuid = searchParams.get('lead');
  const leadQuery = useLeadsRetrieve(leadUuid ?? '', { query: { enabled: !!leadUuid } });

  // Typed loosely in the schema, like the other lifecycle blocks.
  const draftUuid =
    ((leadQuery.data?.data.draft ?? null) as { patient_uuid?: string } | null)?.patient_uuid ??
    null;
  const draftQuery = usePatientsRetrieve(draftUuid ?? '', { query: { enabled: !!draftUuid } });

  const failed = (leadUuid && leadQuery.isError) || (draftUuid && draftQuery.isError);
  if (failed) {
    return (
      <Box sx={loadErrorSx}>
        <Typography>Couldn't load this lead.</Typography>
        <CustomButton
          variant="outline"
          onClick={() => (leadQuery.isError ? leadQuery.refetch() : draftQuery.refetch())}
        >
          Try again
        </CustomButton>
      </Box>
    );
  }
  if ((leadUuid && !leadQuery.data) || (draftUuid && !draftQuery.data)) {
    return (
      <Box sx={pageSx}>
        <Box sx={headSx}>
          <Skeleton variant="text" width={140} height={28} />
        </Box>
        <Box sx={scrollRegionSx}>
          <CardSkeleton fields={5} />
          <CardSkeleton fields={3} />
          <CardSkeleton fields={3} />
        </Box>
      </Box>
    );
  }
  return (
    <PatientAddForm
      lead={leadQuery.data?.data ?? null}
      draft={draftUuid ? (draftQuery.data?.data ?? null) : null}
    />
  );
}

/**
 * Add Patient — one form, top to bottom, in the order the questions are asked
 * at the desk. Each subject is a section card; conditional sections appear off
 * the answers that reveal them (insurance "Yes", a date of birth under 18).
 *
 * With a lead this is also the conversion's landing: the website submission
 * prefills the basics, and a successful create marks the lead converted —
 * server-side, in the same transaction that writes the chart.
 */
/** The five fields a `DUPLICATE_PATIENT` refusal matched on, flagged inline. */
const DUPLICATE_ERRORS = {
  firstName: 'Name matches an existing patient.',
  lastName: 'Name matches an existing patient.',
  dob: 'Date of Birth matches an existing patient.',
  mobilePhone: 'Phone matches an existing patient.',
  birthSex: 'Sex at Birth matches an existing patient.',
} satisfies Partial<Record<keyof PatientAddValues, string>>;
const DUPLICATE_FIELDS = Object.keys(DUPLICATE_ERRORS) as (keyof typeof DUPLICATE_ERRORS)[];

function PatientAddForm({ lead, draft }: { lead: ApiLead | null; draft: PatientDetail | null }) {
  const navigate = useNavigate();
  const { showError, snackbar } = useSnackbar();

  const [pharmacies, setPharmacies] = useState(() => relationsToRows(draft).pharmacies);
  const [providers, setProviders] = useState(() => relationsToRows(draft).providers);
  const [supportPersons, setSupportPersons] = useState(() => relationsToRows(draft).supportPersons);
  const [refusedPhones, setRefusedPhones] = useState<string[]>([]);
  /** Set on a successful lead conversion; opens the confirmation dialog. */
  const [created, setCreated] = useState<{ uuid: string; name: string; mrn: string } | null>(null);

  // A save lands on the directory, and a converted lead leaves the inbox.
  const createMutation = useInvalidatingMutation(usePatientsCreate, [
    getPatientsListQueryKey(),
    getLeadsListQueryKey(),
    getLeadsOpenCountRetrieveQueryKey(),
  ]);

  const { control, handleSubmit, setValue, getValues, setError, clearErrors } = useForm<PatientAddValues>({
    resolver: zodResolver(patientAddSchema),
    // A saved draft beats the lead's five fields — it holds everything the
    // registrar had typed, the lead's answers included.
    defaultValues: draft
      ? draftToFormValues(draft)
      : {
          ...emptyPatientAddValues(),
          ...(lead && {
            firstName: lead.first_name,
            lastName: lead.last_name,
            dob: lead.dob,
            mobilePhone: lead.phone ?? '',
            email: lead.email,
          }),
        },
  });

  const dob = useWatch({ control, name: 'dob' });
  const showGuarantor = isMinor(dob);

  /* The API refuses a second chart for a name, date of birth, sex at birth and
   * mobile number it already holds (409 `DUPLICATE_PATIENT`). It is a question,
   * not a wall — two real people do occasionally answer all five the same — so
   * the sentence it sends goes in front of the registrar and `confirm_duplicate`
   * is them saying they looked. Held as the form values rather than a boolean:
   * confirming re-submits the same save, and reading the form again could pick
   * up a keystroke made while the dialog was open. */
  const [duplicate, setDuplicate] = useState<{ values: PatientAddValues; message: string } | null>(
    null,
  );

  const submit = (values: PatientAddValues, confirmDuplicate = false) => {
    clearErrors(DUPLICATE_FIELDS);
    return withCardImages(values)
      .then((ready) =>
        createMutation.mutateAsync({
          data: {
            ...buildPayload(ready, { pharmacies, providers, supportPersons }, lead?.uuid ?? null),
            ...(confirmDuplicate && { confirm_duplicate: true }),
          },
        }),
      )
      .then((response) => {
        setDuplicate(null);
        if (lead && response.status === 201) {
          setCreated({
            uuid: response.data.uuid,
            name: `${values.firstName} ${values.lastName}`.trim(),
            mrn: response.data.mrn,
          });
        } else {
          navigate(lead ? '/leads/active' : '/patients');
        }
      })
      .catch((error) => {
        if (apiErrorCode(error) === 'DUPLICATE_PATIENT') {
          DUPLICATE_FIELDS.forEach((field) =>
            setError(field, { type: 'duplicate', message: DUPLICATE_ERRORS[field] }),
          );
          setDuplicate({ values, message: describeApiError(error, '') });
          return;
        }
        setDuplicate(null);
        setRefusedPhones(refusedSupportPhones(error, supportPersons));
        showError(describeApiError(error, 'Could not create the patient. Try again.'));
      });
  };

  const save = handleSubmit(
    (values) => {
      void submit(values);
    },
    (errors) => {
      const count = Object.keys(errors).length;
      showError(`${count} required ${count === 1 ? 'field' : 'fields'} still to complete.`);
    },
  );

  /**
   * Saved as-is, no zod: required fields are what a COMPLETE record needs.
   * The floor mirrors the API's — a nameless draft can't be found again.
   *
   * An email is no longer part of that floor. The API fills the column with a
   * placeholder for a patient who has none, which is the whole point of the
   * minor case, and demanding one here would make a half-taken call about a
   * twelve-year-old impossible to park.
   */
  const saveDraft = () => {
    const values = getValues();
    if (!values.firstName.trim() || !values.lastName.trim()) {
      showError('A draft needs at least a first name and last name.');
      return;
    }
    withCardImages(values)
      .then((ready) =>
        createMutation.mutateAsync({
          data: buildDraftPayload(ready, { pharmacies, providers, supportPersons }, lead?.uuid ?? null),
        }),
      )
      .then(() =>
        navigate(lead ? '/leads/active' : '/patients', { state: { notice: 'Draft saved.' } }),
      )
      .catch((error) => {
        setRefusedPhones(refusedSupportPhones(error, supportPersons));
        showError(describeApiError(error, 'Could not save the draft. Try again.'));
      });
  };

  return (
    <Box sx={pageSx}>
      <Box sx={headSx}>
        <IconButton
          aria-label="Back"
          onClick={() => navigate(lead ? '/leads/active' : '/patients')}
          sx={{ color: palette.text.primary, p: 0.75 }}
        >
          <ArrowBackIosNewIcon sx={{ fontSize: 14 }} />
        </IconButton>
        <Typography component="h1" sx={titleSx}>
          Add Patient
        </Typography>
      </Box>

      <Box component="form" sx={scrollRegionSx} onSubmit={save} noValidate>
        <PatientBasicsSection
          control={control}
          headSlot={
            lead ? (
              <Box sx={leadStripSx}>
                <PersonAddAlt1Icon />
                Converting lead · Website Lead ·{' '}
                {formatDate(lead.created_at)}
              </Box>
            ) : undefined
          }
        />

        <AdditionalDetailsSection control={control} setValue={setValue} />
        <InformationSharingSection control={control} />
        <InsuranceSection control={control} setValue={setValue} />
        {showGuarantor && <GuarantorSection control={control} />}
        <SupportPersonsSection rows={supportPersons} onChange={setSupportPersons} refusedPhones={refusedPhones} />
        <ProvidersSection rows={providers} onChange={setProviders} />
        <PharmaciesSection rows={pharmacies} onChange={setPharmacies} />
      </Box>

      <Box sx={footSx}>
        <Typography sx={footNoteSx}>Fields marked * are required</Typography>
        <CustomButton variant="outline" onClick={() => navigate(lead ? '/leads/active' : '/patients')}>
          Cancel
        </CustomButton>
        {/* Only a lead can hold a draft: the inbox is where it is found again.
            Without one the chart would be invisible everywhere. */}
        {lead && (
          <CustomButton variant="outline" onClick={saveDraft} disabled={createMutation.isPending}>
            Save draft
          </CustomButton>
        )}
        <CustomButton onClick={() => save()} disabled={createMutation.isPending}>
          Create Patient
        </CustomButton>
      </Box>

      <ConfirmationPopUp
        open={duplicate !== null}
        title="Patient already exists"
        message={duplicate?.message ?? ''}
        confirmLabel="Create anyway"
        cancelLabel="Go back"
        loading={createMutation.isPending}
        onClose={() => setDuplicate(null)}
        onConfirm={() => {
          if (duplicate) void submit(duplicate.values, true);
        }}
      />

      {created && (
        <PatientCreatedDialog
          name={created.name}
          mrn={created.mrn}
          onBackToLeads={() => navigate('/leads/active')}
          onViewChart={() => navigate(`/patients/${created.uuid}`)}
        />
      )}

      {snackbar}
    </Box>
  );
}
