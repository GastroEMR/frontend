import dayjs from '../../../lib/dayjs';
import {
  getPatientsPaymentCardsListQueryKey,
  usePatientsPaymentCardsCreate,
  usePatientsPaymentCardsDestroy,
  usePatientsPaymentCardsList,
  usePatientsPaymentCardsPartialUpdate,
  usePatientsPaymentCardsStripeCreate,
  usePatientsPaymentCardsStripeSetupCreate,
} from '../../../sdk/patients';
import type { PatientPaymentCard, SaveCard } from '../../../sdk/schemas';
import { useInvalidatingMutation } from '../../../hooks/use-invalidating-mutation';
import { formatDate } from '../../../lib/formatters';
import { BLANK } from '../constants/patient-chart-constants';
import type { PaymentCardRow } from '../types';
import type { PageParams } from './use-chart-page';

/** API row -> what the Card Info table shows. */
export function toPaymentCardRow(api: PatientPaymentCard, today = dayjs()): PaymentCardRow {
  const month = String(api.expiry_month).padStart(2, '0');
  return {
    uuid: api.uuid,
    brand: api.brand || BLANK,
    last4: api.last_four,
    // Drawn full length so it reads as a card number, but only the last four
    // exist: the rest of the digits were never sent to the server.
    maskedNumber: `•••• •••• •••• ${api.last_four}`,
    expiry: `${month}-${api.expiry_year}`,
    cardholderName: api.cardholder_name,
    status: api.status || BLANK,
    billingZip: api.billing_zip || BLANK,
    nickname: api.nickname || '',
    isDefault: api.is_default ?? false,
    isActive: api.status === 'Active',
    // A card expires at the END of its month, so the month itself is still good.
    isExpired:
      api.expiry_year < today.year() ||
      (api.expiry_year === today.year() && api.expiry_month < today.month() + 1),
    addedOn: formatDate(api.created_at),
    addedBy: api.created_by_name || BLANK,
  };
}

/**
 * What the form sends. Never a full number, never a CVV — `brand` and
 * `last_four` are read off the number in the browser, and the number itself
 * stays there. `status` is never set by the form: the row menu flips it.
 */
export interface PaymentCardBody {
  brand: string;
  last_four: string;
  expiry_month: number;
  expiry_year: number;
  cardholder_name: string;
  status?: string;
  is_default?: boolean;
}

export function usePatientPaymentCards(patientUuid: string, page: PageParams = { page_size: 200 }) {
  const query = usePatientsPaymentCardsList(patientUuid, page, { query: { enabled: !!patientUuid } });
  const listKey = getPatientsPaymentCardsListQueryKey(patientUuid);
  const createMutation = useInvalidatingMutation(usePatientsPaymentCardsCreate, listKey);
  const updateMutation = useInvalidatingMutation(usePatientsPaymentCardsPartialUpdate, listKey);
  const removeMutation = useInvalidatingMutation(usePatientsPaymentCardsDestroy, listKey);
  // A card typed into Stripe's own field: the setup key first, then the card Stripe confirmed.
  const setupMutation = usePatientsPaymentCardsStripeSetupCreate();
  const saveStripeMutation = useInvalidatingMutation(usePatientsPaymentCardsStripeCreate, listKey);

  return {
    cards: (query.data?.data.results ?? []).map((row) => toPaymentCardRow(row)),
    count: query.data?.data.count ?? 0,
    isLoading: query.isLoading,
    create: (body: PaymentCardBody) =>
      createMutation.mutateAsync({ uuid: patientUuid, data: body }),
    update: (cardUuid: string, body: Partial<PaymentCardBody>) =>
      updateMutation.mutateAsync({ uuid: patientUuid, cardUuid, data: body }),
    remove: (cardUuid: string) => removeMutation.mutateAsync({ uuid: patientUuid, cardUuid }),
    /** `{client_secret, publishable_key}` for Stripe's card field. */
    startStripeCard: () => setupMutation.mutateAsync({ uuid: patientUuid }).then((r) => r.data),
    /** Records the card a confirmed SetupIntent saved (brand, last four, expiry read from Stripe). */
    saveStripeCard: (body: SaveCard) =>
      saveStripeMutation.mutateAsync({ uuid: patientUuid, data: body }),
    isSaving: createMutation.isPending || updateMutation.isPending || removeMutation.isPending,
  };
}
