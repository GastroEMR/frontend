import { useQueryClient, type QueryKey } from '@tanstack/react-query';
import {
  getSettingsPracticeUsersListQueryKey,
  useSettingsPracticeUsersDestroy,
  useSettingsPracticeUsersInviteCreate,
  useSettingsPracticeUsersPartialUpdate,
  useSettingsPracticeUsersMeRetrieve,
  useSettingsPracticeUsersRetrieve,
} from '../../../../sdk/settings-practice-users';
import {
  useSettingsPracticeStaffCreate,
  useSettingsPracticeStaffPartialUpdate,
} from '../../../../sdk/settings-practice-staff';
import {
  useSettingsPracticeProvidersCreate,
  useSettingsPracticeProvidersPartialUpdate,
} from '../../../../sdk/settings-practice-providers';
import { getAuthMeRetrieveQueryKey } from '../../../../sdk/auth';
import type {
  PracticeUser as ApiPracticeUser,
  Provider,
  ProviderAddress,
  SettableStatusEnum,
} from '../../../../sdk/schemas';
import type {
  AddProviderFormValues,
  AddUserFormValues,
} from '../../components/practice-components/user-form-schemas';
import { CLINICAL_ROLES } from '../../constants/practice-constants/user-constants';
import type {
  CredentialingStatus,
  LabelledEntry,
  PracticeUser,
  PracticeUserStatus,
  PracticeUserType,
  ProviderLicense,
  ProviderPayerEnrolment,
} from '../../types';
import { fromApiAddress, toApiAddress } from '../../address-api';

/** The login address: the first email row with anything in it. */
export const loginEmailFrom = (values: AddProviderFormValues): string =>
  values.emails.find((row) => row.value.trim())?.value.trim() ?? '';

/**
 * The first identification row of a given type, e.g. the NPI.
 *
 * The form dropped its dedicated NPI and DEA fields — both are rows in
 * Identifications now — but the API keeps a column for each, because the NPI is
 * what claims are filed under and what the uniqueness check runs on.
 */
export const identifierNamed = (values: AddProviderFormValues, label: string): string =>
  values.identifications.find((row) => row.label === label)?.value.trim() ?? '';

/**
 * Drawer values -> the API body. The drawer stays API-ignorant.
 *
 * Half-filled rows are dropped rather than sent: a payer with no provider
 * number, or a licence with no number, is a row somebody started and left, and
 * storing the fragment is worse than not storing it.
 *
 * Dates go over as-is. The API reads `''` as "no date" (see `BlankableDateField`
 * on the backend), so an untouched picker needs no translation here.
 */
export const toApiProvider = (
  values: AddProviderFormValues,
): Omit<Provider, 'uuid' | 'full_name' | 'last_login' | 'password_set_at' | 'created_at' | 'updated_at'> => ({
  email: loginEmailFrom(values),
  first_name: values.firstName.trim(),
  last_name: values.lastName.trim(),

  /*
    The API now types these three as enums. The form's options are built from
    the same vocabularies, so the cast is safe — and asserting against
    `Provider[...]` rather than importing three generated enum types means a
    value added on the backend needs no import change here.
  */
  prefix: values.prefix as Provider['prefix'],
  middle_name: values.middleName.trim(),
  suffix: values.suffix as Provider['suffix'],
  title: values.title.trim() as Provider['title'],
  date_of_birth: values.dateOfBirth,
  gender: values.gender,
  specialty: values.specialty,
  status: values.status as SettableStatusEnum,
  // Null, not '': the API takes a uuid or nothing, and an empty string is
  // neither — it would be a 400 for the ordinary case of no role.
  access_role: values.accessRole || null,
  kiosk_access: values.kioskAccess,
  kiosk_pin: values.kioskAccess ? values.kioskPin : '',

  // Both are rows in `identifications` now rather than fields of their own, so
  // the dedicated columns are read off there — the NPI is what every claim is
  // filed under, and the backend's uniqueness check needs it in its own column.
  npi: identifierNamed(values, 'NPI'),
  dea: identifierNamed(values, 'DEA'),

  notes: values.notes.trim(),
  is_certified: values.isCertified,
  // Both are bucket URLs by the time they reach here — the pickers upload
  // on pick and hand the form the address, not the bytes.
  avatar_url: values.avatarUrl,
  signature_url: values.signatureUrl,
  locations: values.locations,

  addresses: values.addresses
    .filter((row) => row.addressLine1.trim())
    .map((row) => ({ address_type: row.label, ...toApiAddress(row) }) as ProviderAddress),
  contact_numbers: values.contactNumbers.filter((row) => row.value.trim()),
  emails: values.emails.filter((row) => row.value.trim()),
  identifications: values.identifications.filter((row) => row.value.trim()),
  licenses: values.licenses.filter((row) => row.licenseNumber.trim()),
});

/** Every read under `users/`: the list, your own row, one record, its kiosk PIN. */
const isDirectoryQuery = ({ queryKey }: { queryKey: QueryKey }) =>
  String(queryKey[0]).startsWith(getSettingsPracticeUsersListQueryKey()[0]);

/**
 * Every directory write invalidates every directory read — the list, the
 * signed-in user's own row (editing yourself is one of these writes), the
 * record the edit drawer fills from, and the kiosk PIN it reveals. The drawer
 * stays mounted, so a read left cached shows the old PIN until a reload
 * (KAN-2653). Keyed by URL string, so a predicate rather than a key prefix.
 */
const useDirectoryMutation = <T,>(
  useGenerated: (options: { mutation: { onSuccess: () => void } }) => T,
) => {
  const queryClient = useQueryClient();
  return useGenerated({
    mutation: {
      onSuccess: () => {
        void queryClient.invalidateQueries({ predicate: isDirectoryQuery });
        // A role change on your own row changes what you may open.
        void queryClient.invalidateQueries({ queryKey: getAuthMeRetrieveQueryKey() });
      },
    },
  });
};

/**
 * Onboard a provider: creates the account and the record, and emails them a
 * single-use link to set their password.
 */
export const useCreateProvider = () =>
  useDirectoryMutation(useSettingsPracticeProvidersCreate);

/**
 * A directory row -> the feature's own shape.
 *
 * `id` carries the API's `uuid`, which is what every update and archive is
 * addressed by. The clinical detail hangs off `provider` and is null for a
 * staff account, so everything below it is optional by construction.
 *
 * The JSON list columns arrive as `unknown` — drf-spectacular has no item
 * schema for a `JSONField` — so each is asserted back to the row type the
 * drawer wrote. The shapes are pinned by the backend's own tests.
 */
export const fromApiUser = (row: ApiPracticeUser): PracticeUser => {
  const detail = row.provider as Provider | null;
  const contactNumbers = (detail?.contact_numbers ?? []) as LabelledEntry[];

  return {
    // The account's id — the person's stable identity, and what the invite is
    // addressed by.
    id: row.uuid,
    /*
     * The *profile* id, which is a different row and what `PATCH` and `DELETE`
     * take. Published by the API rather than guessed, because a directory row
     * carries two ids and using the wrong one silently edits nothing.
     */
    profileId: row.profile_uuid ?? '',
    firstName: row.first_name,
    lastName: row.last_name,
    email: row.email,
    phone: row.phone,
    // Derived on the server from whether the account carries clinical detail.
    type: row.type as PracticeUserType,
    role: row.role || CLINICAL_ROLES[0],
    // Also the server's: `pending` means invited and not yet accepted, which
    // only `password_set_at` knows, and both kinds of row go through the same
    // derivation there rather than each client repeating it.
    status: row.status as PracticeUserStatus,
    lastLoginAt: row.last_login ?? '',
    // Who onboarded them, as a name. Blank for accounts nobody created through
    // the UI — the superuser, anything seeded — which prints as an empty cell.
    createdBy: row.created_by ?? '',
    // Off the row, not the detail: both kinds of profile carry these, and the
    // API already resolves whichever one the account has.
    avatarUrl: row.avatar_url,
    signatureUrl: row.signature_url,
    locations: [...(row.locations ?? [])],
    // The permission set the account holds, beside the job title in `role`.
    accessRole: row.access_role ?? '',
    accessRoleName: row.access_role_name ?? '',
    kioskAccess: row.kiosk_access ?? false,
    // Absent for staff — the shape `PracticeUser` already allows.
    provider: detail
      ? {
          prefix: detail.prefix ?? '',
          suffix: detail.suffix ?? '',
          middleName: detail.middle_name ?? '',
          title: detail.title ?? '',
          providerType: detail.provider_type ?? 'Provider',
          dateOfBirth: detail.date_of_birth ?? '',
          gender: detail.gender ?? '',
          specialty: detail.specialty ?? '',
          npi: detail.npi ?? '',
          dea: detail.dea ?? '',
          notes: detail.notes ?? '',
          isCertified: detail.is_certified ?? false,
          signatureUrl: detail.signature_url ?? '',
          employmentStartDate: detail.employment_start_date ?? '',
          employmentEndDate: detail.employment_end_date ?? '',
          credentialingStatus: (detail.credentialing_status ??
            'not-started') as CredentialingStatus,
          recredentialingDueDate: detail.recredentialing_due_date ?? '',
          caqhId: detail.caqh_id ?? '',
          boardCertifications: (detail.board_certifications ?? []) as string[],
          supervisingProviderId: detail.supervising_provider ?? '',
          languages: (detail.languages ?? []) as string[],
          appointmentTypeIds: (detail.appointment_type_ids ?? []) as string[],
          payerEnrolments: (detail.payer_enrolments ?? []) as ProviderPayerEnrolment[],
          addresses: (detail.addresses ?? []).map((row) => ({
            id: row.uuid,
            label: row.address_type,
            ...fromApiAddress(row),
          })),
          contactNumbers,
          emails: (detail.emails ?? []) as LabelledEntry[],
          identifications: (detail.identifications ?? []) as LabelledEntry[],
          licenses: (detail.licenses ?? []) as ProviderLicense[],
        }
      : undefined,
  };
};

/**
 * Edit an existing provider.
 *
 * PATCH rather than PUT: the drawer only collects what onboarding asks for, so
 * a full replace would blank the credentialing and payer-enrolment columns it
 * never showed. Answers with a sentence, same as create.
 */
export const useUpdateProvider = () =>
  useDirectoryMutation(useSettingsPracticeProvidersPartialUpdate);

/**
 * Activate or deactivate any directory row, provider or staff.
 *
 * Addressed by the *account* id, not a profile's — which is what makes it work
 * for every row. An account carrying neither a provider nor a staff record (the
 * superuser, anything seeded before the directory existed) has no profile id
 * for `providers/` or `staff/` to be addressed by, but still has a login to
 * switch off. The server writes the status through to the profile when there is
 * one, so the list cannot disagree with the account.
 */
export const useSetUserStatus = () =>
  useDirectoryMutation(useSettingsPracticeUsersPartialUpdate);

/**
 * Archive any directory row — a soft delete. The person leaves the directory
 * and the login is switched off, but nothing is destroyed. Archives the profile
 * when there is one (releasing a provider's NPI), else the account itself.
 */
export const useArchiveUser = () => useDirectoryMutation(useSettingsPracticeUsersDestroy);

/**
 * Send the set-your-password link again.
 *
 * Issues a fresh token, which spends the previous one — a forwarded copy of the
 * old mail stops working the moment this is called. Refused for an inactive
 * provider and for one who has already set a password; the API says which.
 */
export const useResendProviderInvite = () =>
  useDirectoryMutation(useSettingsPracticeUsersInviteCreate);

/** Drawer values -> the staff API body. */
export const toApiStaff = (values: AddUserFormValues) => ({
  email: values.email.trim(),
  first_name: values.firstName.trim(),
  last_name: values.lastName.trim(),
  phone: values.phone.trim(),
  role: values.role,
  // Null, not '': the API takes a uuid or nothing, and an empty string is
  // neither — it would be a 400 saying "not a valid uuid" for the ordinary
  // case of an account with no role.
  access_role: values.accessRole || null,
  kiosk_access: values.kioskAccess,
  kiosk_pin: values.kioskAccess ? values.kioskPin : '',
  avatar_url: values.avatarUrl,
  locations: values.locations,
  status: values.status as SettableStatusEnum,
});

/**
 * Onboard a staff member: the account and the profile, then the same invite a
 * provider gets. Far fewer fields — a practice records five things about a
 * receptionist and forty about a clinician.
 */
export const useCreateStaff = () => useDirectoryMutation(useSettingsPracticeStaffCreate);

/** Edit a staff member. PATCH, for the same reason providers use it. */
export const useUpdateStaff = () =>
  useDirectoryMutation(useSettingsPracticeStaffPartialUpdate);

/**
 * One directory record, by account id — what the edit drawer fills from.
 *
 * The list row already nests the whole record, so this is not the only way to
 * populate the form; it is the *current* way. A row can have been sitting on
 * screen for a while, and opening Edit on a stale copy is how two people
 * overwrite each other with fields neither of them touched.
 *
 * Returns the row shape the table uses, so the drawer takes the same
 * `PracticeUser` whether it came from the list or from here.
 */
export function useDirectoryRecord(id: string | undefined) {
  const query = useSettingsPracticeUsersRetrieve(id ?? '', {
    // No id means nothing is being edited — do not ask for `users//`.
    query: { enabled: Boolean(id) },
  });

  return {
    record: query.data ? fromApiUser(query.data.data) : undefined,
    isLoading: query.isLoading,
  };
}

/**
 * The signed-in user's own directory row — what Settings → Provider shows.
 *
 * Addressed by the bearer token, not by an id: "my profile" is a question the
 * token already answers, and a client that had to look its own id up first
 * would be one round trip and one wrong guess away from showing somebody else.
 *
 * Comes back in the same `PracticeUser` shape the list uses, so the profile
 * tab and the edit drawer take the record they already took.
 */
export function useMyDirectoryRecord() {
  const query = useSettingsPracticeUsersMeRetrieve();
  const response = query.data;

  return {
    /* Narrowed on status because the 404 arm's body is typed `void`: an
     * archived account can still hold a token until it expires, but it is out
     * of the directory and there is no row to show. */
    record: response?.status === 200 ? fromApiUser(response.data) : undefined,
    isLoading: query.isLoading,
    notFound: query.isError,
  };
}
