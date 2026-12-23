import { useQueryClient, type UseMutationOptions } from '@tanstack/react-query';
import {
  getPatientPortalProfileCardsListQueryKey,
  getPatientPortalProfileInsurancesListQueryKey,
  getPatientPortalProfileRetrieveQueryKey,
  usePatientPortalProfileCardsDestroy,
  usePatientPortalProfileCardsList,
  usePatientPortalProfileCardsPartialUpdate,
  usePatientPortalProfileCardsStripeCreate,
  usePatientPortalProfileCardsStripeSetupCreate,
  usePatientPortalProfileInsurancesCreate,
  usePatientPortalProfileInsurancesDestroy,
  usePatientPortalProfileInsurancesList,
  usePatientPortalProfileInsurancesPartialUpdate,
  usePatientPortalProfilePartialUpdate,
  usePatientPortalProfilePayersList,
  usePatientPortalProfileRetrieve,
} from '../../../../sdk/patient-portal-profile';
import { useAuthPasswordChangeCreate } from '../../../../sdk/auth';
import { getApiErrorMessage } from '../../../../api/error-message';
import { useDebouncedValue } from '../../../../hooks/use-debounced-value';
import { useInvalidatingMutation } from '../../../../hooks/use-invalidating-mutation';
import type { SaveCard } from '../../../../sdk/schemas';
import { payerOptions } from '../../../../lib/payer-options';

/**
 * The Profile screen's data.
 *
 * Thin wrappers over the generated hooks, per the `api-integration` skill: the
 * screens never call the SDK directly, so swapping an endpoint or adding a
 * `select` happens here rather than in JSX.
 *
 * None of the reads takes an identifier — every portal endpoint resolves the
 * record from the session. That is the whole security posture: there is no id
 * in the URL to tamper with. See `patient_portal/base.py`.
 */

/*
 * The reads stay four plain functions. A shared `readResult` helper was tried
 * and reverted: it has to infer the row type from both the response and the
 * empty fallback, `[]` collapses that to `never[]`, and every call site then
 * needs an explicit type argument — more characters than it saved, in exchange
 * for a layer between the screen and the hook it is reading.
 */

export function usePatientProfile() {
  const query = usePatientPortalProfileRetrieve();
  return {
    profile: query.data?.status === 200 ? query.data.data : undefined,
    isLoading: query.isLoading,
    isError: query.isError,
  };
}

export function usePatientInsurances() {
  const query = usePatientPortalProfileInsurancesList();
  return {
    // Unpaginated by design — two cards, no envelope to unwrap.
    insurances: query.data?.status === 200 ? query.data.data : [],
    isLoading: query.isLoading,
    isError: query.isError,
  };
}

export function usePatientCards() {
  const query = usePatientPortalProfileCardsList();
  return {
    cards: query.data?.status === 200 ? query.data.data : [],
    isLoading: query.isLoading,
    isError: query.isError,
  };
}

/**
 * The insurers a patient may pick from, searched as typed — the payer master
 * is thousands of rows. The server answers the first 50 name matches of the
 * type (blank = every type), favorites first.
 *
 * Its own portal endpoint rather than the practice's `settings/master/payers`,
 * which `IsPractice` refuses to a patient. uuid, name and type only.
 */
export function usePayerOptions(search: string, payerType: string) {
  const term = useDebouncedValue(search.trim());
  const query = usePatientPortalProfilePayersList({ search: term || undefined, payer_type: payerType || undefined });
  return {
    options: payerOptions(query.data?.status === 200 ? query.data.data : []),
    loading: query.isFetching,
  };
}

/**
 * Every portal write does the same three things on the way out: refresh what
 * the screen is showing, tell the caller it is done, and turn a failure into a
 * sentence. This is that, once.
 *
 * `sdkHook` is passed rather than called here because a hook must be invoked
 * unconditionally at the top of a component — handing it in keeps that true
 * while letting the four call sites below differ by one line each.
 */
type SdkMutationHook<TVars> = (options: {
  mutation: UseMutationOptions<{ data?: unknown }, unknown, TVars>;
}) => unknown;

function usePortalMutation<TVars>(
  sdkHook: SdkMutationHook<TVars>,
  fallbackMessage: string,
  onDone: (response: { data?: unknown }) => void,
  onFail: Fail,
) {
  const queryClient = useQueryClient();

  return sdkHook({
    mutation: {
      onSuccess: (response) => {
        // Every write can move any of the three reads — a policy edit changes
        // the insurance list, a profile edit changes the record. Invalidating
        // all three costs one refetch of what is mounted and removes a class
        // of "why is this row stale" bug.
        for (const queryKey of [
          getPatientPortalProfileRetrieveQueryKey(),
          getPatientPortalProfileInsurancesListQueryKey(),
          getPatientPortalProfileCardsListQueryKey(),
        ]) {
          void queryClient.invalidateQueries({ queryKey });
        }
        onDone(response);
      },
      // The sentence for a toast, and the error itself for a form that
      // would rather put a field's message under its box.
      onError: (error) => onFail(getApiErrorMessage(error, fallbackMessage), error),
    },
  });
}

type Done = (response: { data?: unknown }) => void;
type Fail = (message: string, error?: unknown) => void;

/** Edit Profile — the short whitelist the backend accepts. */
export const useUpdateProfile = (onDone: Done, onFail: Fail) =>
  usePortalMutation(
    usePatientPortalProfilePartialUpdate as never,
    'Could not save your details. Please try again.',
    onDone,
    onFail,
  ) as ReturnType<typeof usePatientPortalProfilePartialUpdate>;

/** Add Insurance. */
export const useAddInsurance = (onDone: Done, onFail: Fail) =>
  usePortalMutation(
    usePatientPortalProfileInsurancesCreate as never,
    'Could not add this policy. Please try again.',
    onDone,
    onFail,
  ) as ReturnType<typeof usePatientPortalProfileInsurancesCreate>;

/** Edit one existing policy. */
export const useEditInsurance = (onDone: Done, onFail: Fail) =>
  usePortalMutation(
    usePatientPortalProfileInsurancesPartialUpdate as never,
    'Could not save this policy. Please try again.',
    onDone,
    onFail,
  ) as ReturnType<typeof usePatientPortalProfileInsurancesPartialUpdate>;

/**
 * Take a policy off the record. Soft delete, like everything else here.
 *
 * Also what "Set as primary" runs through — that is a `coverage_order` edit via
 * `useEditInsurance`, and the server demotes whichever policy held the rank so
 * a chart can never end up with two primaries.
 */
export const useRemoveInsurance = (onDone: Done, onFail: Fail) =>
  usePortalMutation(
    usePatientPortalProfileInsurancesDestroy as never,
    'Could not remove this policy. Please try again.',
    onDone,
    onFail,
  ) as ReturnType<typeof usePatientPortalProfileInsurancesDestroy>;

/**
 * Edit a card: the name, the expiry, whether it is still in use, and which one
 * is the default. Never the number — the serializer refuses brand and last four.
 */
export const useEditCard = (onDone: Done, onFail: Fail) =>
  usePortalMutation(
    usePatientPortalProfileCardsPartialUpdate as never,
    'Could not update this card. Please try again.',
    onDone,
    onFail,
  ) as ReturnType<typeof usePatientPortalProfileCardsPartialUpdate>;

/** Take a card off the record. Soft delete, and the default moves on if it was one. */
export const useRemoveCard = (onDone: Done, onFail: Fail) =>
  usePortalMutation(
    usePatientPortalProfileCardsDestroy as never,
    'Could not remove this card. Please try again.',
    onDone,
    onFail,
  ) as ReturnType<typeof usePatientPortalProfileCardsDestroy>;

/**
 * Change Password.
 *
 * The invalidations are harmless here and the sign-out that follows makes them
 * moot — the server ends every session, so the caller navigates away rather
 * than refetching anything.
 */
export const useChangePassword = (onDone: Done, onFail: Fail) =>
  usePortalMutation(
    useAuthPasswordChangeCreate as never,
    'Could not change your password. Please try again.',
    onDone,
    onFail,
  ) as ReturnType<typeof useAuthPasswordChangeCreate>;

/**
 * Add Card through Stripe's own card field — the number goes to Stripe only, and
 * the card comes back chargeable from Collect Payment. Same flow as the desk's
 * chart; Profile and Collect Payment both open it.
 */
export function useStripeCard() {
  const setup = usePatientPortalProfileCardsStripeSetupCreate();
  const save = useInvalidatingMutation(usePatientPortalProfileCardsStripeCreate, getPatientPortalProfileCardsListQueryKey());
  return {
    startSetup: async () => (await setup.mutateAsync()).data,
    save: (body: SaveCard) => save.mutateAsync({ data: body }),
  };
}
